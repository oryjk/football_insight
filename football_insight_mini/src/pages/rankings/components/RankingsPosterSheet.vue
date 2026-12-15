<template>
  <view class="standings-sheet-mask" @click.self="emit('close')" @touchmove.stop.prevent>
    <view class="standings-sheet" @touchmove.stop>
      <FiSectionHeading kicker="完整积分榜" :title="table.label" align="center">
        <template #meta>
          <view class="standings-sheet__actions">
            <button
              class="standings-sheet__icon-btn standings-sheet__icon-btn--share"
              :class="{ 'standings-sheet__icon-btn--idle': !posterImagePath }"
              :disabled="!posterImagePath"
              aria-label="分享榜单图片"
              open-type="share"
            >
              <image :src="shareIcon" class="standings-sheet__icon" mode="aspectFit" />
            </button>
            <button
              class="standings-sheet__icon-btn standings-sheet__icon-btn--save"
              :class="{ 'standings-sheet__icon-btn--idle': !posterImagePath }"
              :disabled="!posterImagePath"
              aria-label="保存榜单图片"
              @tap="savePosterImage"
            >
              <image :src="downloadIcon" class="standings-sheet__icon" mode="aspectFit" />
            </button>
            <button class="standings-sheet__icon-btn" aria-label="关闭" @tap="emit('close')">
              <image :src="closeIcon" class="standings-sheet__icon" mode="aspectFit" />
            </button>
          </view>
        </template>
      </FiSectionHeading>

      <view v-if="errorMessage" class="state-card state-card--error standings-sheet__error">
        <text>{{ errorMessage }}</text>
      </view>

      <FiCrestProgress v-if="!posterImagePath && !errorMessage" class="standings-sheet__progress" title="正在生成积分榜图片" :stages="['读取积分榜…','加载球队队徽…','绘制榜单…','导出图片…']" />

      <scroll-view v-else scroll-y class="standings-sheet__scroll">
        <view class="standings-sheet__list">
          <view v-for="entry in table.entries" :key="`${table.slug}-${entry.team_id}`" class="standings-sheet__row" :class="resolveAclQualification(entry.rank_no) ? `standings-sheet__row--acl-${resolveAclQualification(entry.rank_no)?.tier}` : ''">
            <text class="standings-sheet__rank">{{ entry.rank_no }}</text>
            <view class="standings-sheet__identity">
              <text class="standings-sheet__name">{{ entry.team_name }}</text>
              <text v-if="resolveAclQualification(entry.rank_no)" class="standings-sheet__acl" :class="`standings-sheet__acl--${resolveAclQualification(entry.rank_no)?.tier}`">{{ resolveAclQualification(entry.rank_no)?.label }}</text>
            </view>
            <view class="standings-sheet__metrics">
              <view
                v-for="metric in buildStandingsFallbackMetrics(table, entry)"
                :key="metric.label"
                class="standings-sheet__metric"
              >
                <text class="standings-sheet__metric-value">{{ metric.value }}</text>
                <text class="standings-sheet__metric-label">{{ metric.label }}</text>
              </view>
            </view>
          </view>
        </view>
      </scroll-view>
    </view>

    <canvas canvas-id="standingsPosterCanvas" class="standings-poster-canvas" />
    <canvas canvas-id="standingsShareCoverCanvas" class="standings-share-cover-canvas" />
    <FiBackIntercept @leave="emit('close')" />
  </view>
</template>

<script setup lang="ts">
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import FiBackIntercept from '../../../components/FiBackIntercept.vue'
import FiCrestProgress from '../../../components/FiCrestProgress.vue'
import { resolveAclQualification } from '../../../utils/aclQualification'
import { getCurrentInstance, ref, watch } from 'vue'
import shareIcon from '../../../static/rankings/share.svg'
import downloadIcon from '../../../static/rankings/download.svg'
import closeIcon from '../../../static/home/sheet-close.svg'
import type { StandingsTable, StandingsTableEntry } from '../../../types/insight'
import { extractApiErrorMessage } from '../../../utils/apiError'
import { exportCanvasToTempFile, flushCanvas, savePosterToAlbum, traceRoundRect } from '../../../utils/canvasPoster'
import {
  buildStandingsFallbackMetrics,
  buildStandingsPosterColumns,
  buildStandingsPosterMetrics,
  buildStandingsPosterTeamLayout,
} from '../poster'
import { buildStandingsPosterSubtitle, truncateStandingsPosterTeamName } from '../helpers'

const props = defineProps<{
  table: StandingsTable
  season: number
  round: number | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'share-cover-ready', path: string): void
}>()

const posterTitleText = '中超积分榜'
const posterBrandText = '足球洞察 · 最灵活的胖纸'
const posterSourceText = '数据来自当前抓取时点的赛季累计值'
const posterQrCaption = '微信扫码查看'
const posterQrModules = [
  '111111101101101011000101101111111',
  '100000100000000011010110101000001',
  '101110100111010000011110101011101',
  '101110101111101101111010001011101',
  '101110101100101000111111001011101',
  '100000101100011011110110101000001',
  '111111101010101010101010101111111',
  '000000001101001111000111000000000',
  '100010111101110011111111111111001',
  '000110010011011110101011000101111',
  '110011110010000101001111100001010',
  '100000000101101011101111001000001',
  '111110110011111100101001001111010',
  '111000001110010011010001010101100',
  '110010100010110010110111110000010',
  '100010001111000001111101011110000',
  '001101100000011101001111101010110',
  '111101011011010111100111010001110',
  '111100100110101100101001010001010',
  '000101010000000100011011010000011',
  '110010110101011010000011001111010',
  '110100010011101001111001100101110',
  '001110111111010101101111010100010',
  '000111000011100111100100010011001',
  '111000101110110011011101111110000',
  '000000001101001100000001100010111',
  '111111101010101101001110101011010',
  '100000100101010001110100100011010',
  '101110101101111100111000111111001',
  '101110100110101010010111101011010',
  '101110100001001011010001101110000',
  '100000100101110001011110101100000',
  '111111101010110101101111111011101',
]

// 模块级缓存：弹层多次开关、切换榜单表时复用已生成的海报与队徽，避免重复绘制。
const posterCache = new Map<string, string>()
const shareCoverCache = new Map<string, string>()
const posterLogoCache = new Map<string, string | null>()

const instance = getCurrentInstance()
const posterImagePath = ref('')
const errorMessage = ref('')

watch(
  () => props.table.slug,
  () => {
    void generate()
  },
  { immediate: true },
)

async function generate(): Promise<void> {
  const cached = posterCache.get(props.table.slug)
  if (cached) {
    posterImagePath.value = cached
    emit('share-cover-ready', shareCoverCache.get(props.table.slug) ?? cached)
    return
  }

  const canvasId = 'standingsPosterCanvas'
  const width = 1080
  const rowHeight = 60
  const headerHeight = 248
  const footerHeight = 196
  const qrSize = 128
  const maxRows = Math.min(props.table.entries.length, 16)
  const height = headerHeight + footerHeight + rowHeight * maxRows
  errorMessage.value = ''

  try {
    const context = uni.createCanvasContext(canvasId, instance)
    const posterEntries = props.table.entries.slice(0, maxRows)
    const posterLogoPaths = await resolvePosterLogoPaths(posterEntries)

    context.setFillStyle('#f3f3f6')
    context.fillRect(0, 0, width, height)

    context.setFillStyle('#ffffff')
    traceRoundRect(context, 36, 36, width - 72, height - 72, 34)
    context.fill()

    context.setFillStyle('#121212')
    context.setFontSize(48)
    context.fillText(`${props.season} ${posterTitleText}`, 88, 120)

    context.setFillStyle('#8f9198')
    context.setFontSize(28)
    context.fillText(
      buildStandingsPosterSubtitle({ season: props.season, round: props.round, table: props.table }),
      88,
      166,
    )
    context.fillText(props.table.note, 88, 204)

    context.setStrokeStyle('#ececf1')
    context.setLineWidth(2)
    context.beginPath()
    context.moveTo(88, 228)
    context.lineTo(width - 88, 228)
    context.stroke()

    context.setFillStyle('#8f9198')
    context.setFontSize(24)
    buildStandingsPosterColumns(props.table).forEach((column) => {
      context.fillText(column.label, column.x, 270)
    })

    context.setFillStyle('#121212')
    context.setFontSize(28)

    posterEntries.forEach((entry, index) => {
      const y = 324 + index * rowHeight
      const teamLayout = buildStandingsPosterTeamLayout(Boolean(posterLogoPaths.get(entry.team_id)))
      context.setFillStyle(index < 3 ? '#dc2626' : '#121212')
      context.fillText(String(entry.rank_no), 88, y)
      drawPosterTeamLogo(context, posterLogoPaths.get(entry.team_id) ?? null, teamLayout.logoX, y - 22, teamLayout.logoSize)
      context.setFillStyle('#121212')
      context.fillText(truncateStandingsPosterTeamName(entry.team_name), teamLayout.nameX, y)
      buildStandingsPosterMetrics(props.table, entry).forEach((metric) => {
        if (metric.highlight) {
          context.setFillStyle(String(entry.points_adjustment > 0 ? '#16a34a' : '#dc2626'))
        } else {
          context.setFillStyle('#121212')
        }

        context.setFontSize(metric.compact ? 20 : 28)
        context.fillText(metric.value, metric.x, y)
      })
      context.setFillStyle('#121212')
      context.setFontSize(28)

      context.setStrokeStyle('#f0f1f5')
      context.setLineWidth(1)
      context.beginPath()
      context.moveTo(88, y + 24)
      context.lineTo(width - 88, y + 24)
      context.stroke()
    })

    context.setFillStyle('#8f9198')
    context.setFontSize(24)
    context.fillText(posterBrandText, 88, height - 70)
    context.fillText(posterSourceText, 88, height - 36)

    drawPosterQrCode(context, width - qrSize - 88, height - footerHeight + 24, qrSize)
    context.setFillStyle('#8f9198')
    context.setFontSize(20)
    context.fillText(posterQrCaption, width - qrSize - 88, height - footerHeight + 176)

    await flushCanvas(context)
    const tempFilePath = await exportCanvasToTempFile({ canvasId, width, height, instance })

    posterCache.set(props.table.slug, tempFilePath)
    // The share thumbnail (a 5:4 ranking card) is ready before the save/share buttons unlock.
    const coverPath = await generateShareCover().catch(() => null)
    if (coverPath) {
      shareCoverCache.set(props.table.slug, coverPath)
    }
    posterImagePath.value = tempFilePath
    emit('share-cover-ready', coverPath ?? tempFilePath)
  } catch (error) {
    errorMessage.value = extractApiErrorMessage(error, '积分榜图片生成失败，请稍后重试。')
  }
}

/** 5:4 card matching WeChat's share thumbnail ratio: title plus the top of the table. */
async function generateShareCover(): Promise<string> {
  const canvasId = 'standingsShareCoverCanvas'
  const width = 500
  const height = 400
  const headerHeight = 88
  const rowHeight = 56
  const rows = props.table.entries.slice(0, 5)
  const logos = await resolvePosterLogoPaths(rows)
  const context = uni.createCanvasContext(canvasId, instance)

  context.setFillStyle('#ffffff')
  context.fillRect(0, 0, width, height)
  context.setFillStyle('#dc2626')
  context.fillRect(0, 0, width, headerHeight)
  context.setTextAlign('left')
  context.setFillStyle('#ffffff')
  context.setFontSize(30)
  context.fillText(`${props.season} 中超${props.table.label}`, 28, 42)
  context.setFillStyle('rgba(255,255,255,0.82)')
  context.setFontSize(20)
  context.fillText(props.round ? `第 ${props.round} 轮` : '本赛季', 28, 72)

  rows.forEach((entry, index) => {
    const centerY = headerHeight + rowHeight * index + rowHeight / 2
    const logo = logos.get(entry.team_id) ?? null
    context.setTextAlign('left')
    context.setFillStyle(index < 3 ? '#dc2626' : '#121212')
    context.setFontSize(26)
    context.fillText(String(entry.rank_no), 28, centerY + 9)
    drawPosterTeamLogo(context, logo, 68, centerY - 18, 36)
    context.setFillStyle('#121212')
    context.fillText(truncateStandingsPosterTeamName(entry.team_name), logo ? 118 : 68, centerY + 9)
    context.setTextAlign('right')
    context.setFillStyle('#dc2626')
    context.fillText(buildStandingsFallbackMetrics(props.table, entry)[0]?.value ?? '', width - 28, centerY + 9)
    context.setStrokeStyle('#f0f1f5')
    context.setLineWidth(1)
    context.beginPath()
    context.moveTo(28, centerY + rowHeight / 2)
    context.lineTo(width - 28, centerY + rowHeight / 2)
    context.stroke()
  })

  context.setTextAlign('left')
  context.setFillStyle('#8f9198')
  context.setFontSize(18)
  context.fillText(posterBrandText, 28, height - 16)

  await flushCanvas(context)
  return exportCanvasToTempFile({ canvasId, width, height, instance })
}

async function resolvePosterLogoPaths(entries: StandingsTableEntry[]): Promise<Map<number, string | null>> {
  const resolved = await Promise.all(entries.map(async (entry) => {
    return [entry.team_id, await resolvePosterLogoPath(entry.avatar_storage_url)] as const
  }))

  return new Map(resolved)
}

async function resolvePosterLogoPath(src: string | null): Promise<string | null> {
  if (!src) {
    return null
  }

  if (posterLogoCache.has(src)) {
    return posterLogoCache.get(src) ?? null
  }

  try {
    const result = await new Promise<UniApp.GetImageInfoSuccessData>((resolve, reject) => {
      uni.getImageInfo({
        src,
        success: resolve,
        fail: reject,
      })
    })

    posterLogoCache.set(src, result.path)
    return result.path
  } catch {
    posterLogoCache.set(src, null)
    return null
  }
}


function drawPosterQrCode(
  context: UniApp.CanvasContext,
  x: number,
  y: number,
  size: number,
): void {
  const quietZone = 4
  const moduleCount = posterQrModules.length
  const totalCount = moduleCount + quietZone * 2
  const cellSize = size / totalCount

  context.setFillStyle('#ffffff')
  context.fillRect(x, y, size, size)
  context.setFillStyle('#121212')

  posterQrModules.forEach((row, rowIndex) => {
    for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
      if (row[columnIndex] !== '1') {
        continue
      }

      context.fillRect(
        x + (columnIndex + quietZone) * cellSize,
        y + (rowIndex + quietZone) * cellSize,
        cellSize,
        cellSize,
      )
    }
  })
}

function drawPosterTeamLogo(
  context: UniApp.CanvasContext,
  logoPath: string | null,
  x: number,
  y: number,
  size: number,
): void {
  if (!logoPath || size <= 0) {
    return
  }

  const radius = size / 2
  context.save()
  context.beginPath()
  context.arc(x + radius, y + radius, radius, 0, Math.PI * 2, false)
  context.clip()
  context.drawImage(logoPath, x, y, size, size)
  context.restore()
}

function savePosterImage(): void {
  savePosterToAlbum(posterImagePath.value)
}
</script>

<style scoped lang="css">
.state-card--error text {
  font-size: var(--fi-font-28);
  color: var(--fi-color-state-card-error-text-color);
}

.standings-sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: var(--fi-space-28);
  background: var(--fi-color-overlay);
  animation: fi-overlay-fade-in 180ms ease both;
}

.standings-sheet {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 76vh;
  box-sizing: border-box;
  padding: var(--fi-space-28);
  border-radius: var(--fi-radius-lg);
  background: var(--fi-color-surface);
  animation: fi-sheet-up 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.standings-sheet__actions {
  display: flex;
  align-items: center;
  gap: var(--fi-space-12);
}

.standings-sheet__icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  margin: 0;
  padding: 0;
  border-radius: var(--fi-radius-round);
  background: var(--fi-component-close-bg);
  line-height: 1;
}

.standings-sheet__icon-btn::after {
  border: 0;
}

.standings-sheet__icon-btn--save {
  background: var(--fi-color-pitch-soft);
}

/* Reserved from the first frame so the header never reflows when the poster finishes. */
.standings-sheet__icon-btn--idle {
  opacity: 0.35;
}

.standings-sheet__icon {
  width: 32rpx;
  height: 32rpx;
}

.standings-sheet__error {
  margin-top: var(--fi-space-18);
}

.standings-sheet__progress { display: block; margin-top: var(--fi-space-18); }

.standings-sheet__scroll {
  flex: 1;
  height: 0;
  min-height: 0;
}

.standings-sheet__list {
  margin-top: var(--fi-space-18);
  display: grid;
  gap: var(--fi-space-12);
}

.standings-sheet__row {
  display: grid;
  grid-template-columns: 52rpx minmax(0, 1fr) auto;
  gap: var(--fi-space-16);
  align-items: center;
  padding: var(--fi-space-18) 0;
  border-bottom: var(--fi-border-width) solid var(--fi-color-border-chip);
}

.standings-sheet__row--acl-elite { padding-left: var(--fi-space-12); padding-right: var(--fi-space-12); background: linear-gradient(90deg, rgba(212, 160, 23, 0.14), rgba(212, 160, 23, 0) 70%); box-shadow: inset 6rpx 0 0 #d4a017; }
.standings-sheet__row--acl-second { padding-left: var(--fi-space-12); padding-right: var(--fi-space-12); background: linear-gradient(90deg, rgba(84, 118, 168, 0.12), rgba(84, 118, 168, 0) 70%); box-shadow: inset 6rpx 0 0 #6b8cc0; }
.standings-sheet__rank {
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-28);
}

.standings-sheet__identity { min-width: 0; display: flex; align-items: center; gap: var(--fi-space-10); }
.standings-sheet__acl { flex-shrink: 0; padding: var(--fi-space-4) var(--fi-space-10); border-radius: var(--fi-radius-round); font-size: var(--fi-font-20); line-height: var(--fi-leading-none); font-weight: var(--fi-weight-bold); white-space: nowrap; }
.standings-sheet__acl--elite { background: #fbeec2; color: #8a6200; }
.standings-sheet__acl--second { background: #dfe8f6; color: #3f5f8f; }
.standings-sheet__name {
  color: var(--fi-color-text-strong);
  font-weight: var(--fi-weight-bold);
  font-size: var(--fi-font-28);
}

.standings-sheet__metrics {
  display: grid;
  grid-template-columns: repeat(3, 64rpx);
  gap: var(--fi-space-10);
  justify-content: end;
}

.standings-sheet__metric {
  display: grid;
  justify-items: end;
  gap: var(--fi-space-4);
  min-width: 0;
}

.standings-sheet__metric-value {
  color: var(--fi-color-text-strong);
  font-weight: var(--fi-weight-extrabold);
  font-size: var(--fi-font-28);
  line-height: var(--fi-leading-none);
}

.standings-sheet__metric:first-child .standings-sheet__metric-value {
  color: var(--fi-color-primary);
}

.standings-sheet__metric-label {
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-20);
  line-height: var(--fi-leading-none);
  white-space: nowrap;
}

.standings-share-cover-canvas {
  position: fixed;
  left: -9999rpx;
  top: -9999rpx;
  width: 500px;
  height: 400px;
  pointer-events: none;
}

.standings-poster-canvas {
  position: fixed;
  left: -9999rpx;
  top: -9999rpx;
  width: 1080px;
  height: 1600px;
  pointer-events: none;
}
</style>
