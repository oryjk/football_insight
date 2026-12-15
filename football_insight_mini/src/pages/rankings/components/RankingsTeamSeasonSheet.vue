<template>
  <view class="standings-sheet-mask" @click.self="emit('close')" @touchmove.stop.prevent>
    <view class="standings-sheet standings-sheet--team-season" @click.stop @touchmove.stop>
      <FiSectionHeading align="center">
        <template #heading>
          <text class="section-kicker">球队赛季战绩</text>
          <view class="team-season-sheet__title">
            <image :src="avatar" mode="aspectFit" class="team-season-sheet__title-avatar" />
            <text class="section-title team-season-sheet__title-name">{{ team.team_name }}</text>
          </view>
        </template>
        <template #meta>
          <button class="standings-sheet__close" @click="emit('close')">关闭</button>
        </template>
      </FiSectionHeading>

      <view class="team-season-sheet__summary">
        <view class="team-season-sheet__summary-main">
          <view class="team-season-sheet__summary-meta-grid">
            <view class="team-season-sheet__summary-metric">
              <text class="team-season-sheet__summary-value">{{ standingRankText }}</text>
              <text class="team-season-sheet__summary-label">积分榜排名</text>
            </view>
            <view class="team-season-sheet__summary-metric">
              <text class="team-season-sheet__summary-value">{{ categoryScoreText }}</text>
              <text class="team-season-sheet__summary-label">{{ categoryLabelText }}</text>
            </view>
            <view class="team-season-sheet__summary-metric">
              <text class="team-season-sheet__summary-value">{{ recordText }}</text>
              <text class="team-season-sheet__summary-label">赛季战绩</text>
            </view>
          </view>
        </view>
      </view>

      <RankingsAbilityPanel :ability-values="abilityValues" caption="按全联盟最大值折算，满分 100" />

      <view v-if="loading" class="team-season-sheet__loading">
        <FiLoading
          title="赛季战绩加载中"
          caption="正在整理这支球队本赛季的每场比赛。"
        />
      </view>

      <view v-else-if="errorMessage" class="state-card state-card--error team-season-sheet__state">
        <text>{{ errorMessage }}</text>
      </view>

      <template v-if="!loading && !errorMessage && matches.length">
        <view v-if="finishedMatches.length" class="team-season-form">
          <view class="team-season-form__caption">
            <text>赛季走势 · 已赛 {{ finishedMatches.length }} 场</text>
            <text>点圆点定位比赛</text>
          </view>
          <FiResultDots :items="formDots" interactive :per-row="15" :selected-id="selectedMatchId" @select="locateMatch" />
        </view>

        <scroll-view
          scroll-y
          class="team-season-sheet__list"
          :scroll-top="scrollTop"
          :scroll-with-animation="scrollAnimated"
        >
        <view
          v-for="(match, index) in matches"
          :key="match.matchId"
          :id="buildTeamSeasonMatchRowId(match.matchId)"
          class="team-season-match-row"
          :class="[
            match.isHomeTeam ? 'team-season-match-row--home' : 'team-season-match-row--away',
            match.focusKind ? `team-season-match-row--${match.focusKind}` : '',
            locatedMatchId === match.matchId ? 'team-season-match-row--located' : '',
          ]"
          :style="{ '--team-match-delay': `${100 + index * 55}ms` }"
        >
          <text
            v-if="match.focusKind"
            class="team-season-match-row__focus"
            :class="`team-season-match-row__focus--${match.focusKind}`"
          >
            {{ match.focusKind === 'latest-finished' ? '刚赛完' : '下一场' }}
          </text>
          <view class="team-season-match-row__meta">
            <view class="team-season-match-row__meta-left">
              <text>第 {{ match.roundNumber }} 轮 · {{ match.matchDate }} {{ match.matchTime }}</text>
            </view>
          </view>
          <view class="team-season-match-row__body">
            <view class="team-season-match-row__side team-season-match-row__side--left">
              <image class="team-season-match-row__avatar" :src="match.teamAvatar || ''" mode="aspectFit" />
              <text class="team-season-match-row__team team-season-match-row__team--active">{{ match.teamName }}</text>
            </view>
            <text class="team-season-match-row__score">{{ match.scoreText }}</text>
            <view class="team-season-match-row__side team-season-match-row__side--right">
              <text class="team-season-match-row__team team-season-match-row__team--away">{{ match.opponentName }}</text>
              <image class="team-season-match-row__avatar" :src="match.opponentAvatar || ''" mode="aspectFit" />
            </view>
          </view>
        </view>
      </scroll-view>
      </template>

      <view v-else-if="!loading && !errorMessage" class="team-season-sheet__empty">
        <text>这支球队当前还没有可展示的赛季比赛记录。</text>
      </view>
    </view>
    <FiBackIntercept @leave="emit('close')" />
  </view>
</template>
<script setup lang="ts">
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import FiBackIntercept from '../../../components/FiBackIntercept.vue'
import FiLoading from '../../../components/FiLoading.vue'
import FiResultDots from '../../../components/FiResultDots.vue'
import RankingsAbilityPanel from './RankingsAbilityPanel.vue'
import type { TeamRankingEntry } from '../../../types/insight'
import { padUpcomingDots, type ResultDotItem } from '../../../utils/resultDots'
import { buildTeamSeasonMatchRowId, formatTeamSeasonRecord, type TeamSeasonMatch } from '../../../utils/teamSeasonMatches'
const props = defineProps<{
  team: TeamRankingEntry
  avatar: string
  standingRankText: string
  categoryScoreText: string
  categoryLabelText: string
  matches: TeamSeasonMatch[]
  abilityValues: number[]
  loading: boolean
  errorMessage: string
}>()
const emit = defineEmits<{ (e: 'close'): void }>()

const instance = getCurrentInstance()
const scrollTop = ref(0)
// 首次自动定位"下一场"时不做滚动动画，避免弹框打开瞬间画面跳动；之后再开启动画。
const scrollAnimated = ref(false)

const recordText = computed(() => formatTeamSeasonRecord(props.matches))
const nextScheduledMatch = computed(() =>
  props.matches.find((match) => match.focusKind === 'next-scheduled') ?? null,
)

const finishedMatches = computed(() =>
  props.matches.filter((match) => ['win', 'draw', 'loss'].includes(match.resultTone)),
)
const matchById = computed(() => new Map(finishedMatches.value.map((match) => [match.matchId, match])))
const formDots = computed<ResultDotItem[]>(() =>
  padUpcomingDots(
    finishedMatches.value.map((match) => ({
      id: match.matchId,
      tone: match.resultTone as ResultDotItem['tone'],
      ariaLabel: `第${match.roundNumber}轮 ${match.resultLabel} ${match.scoreText}，定位到这场比赛`,
    })),
  ),
)

const selectedMatchId = ref<number | null>(null)
const locatedMatchId = ref<number | null>(null)
let locateTimer: ReturnType<typeof setTimeout> | undefined
let scrollSyncSuppressedUntil = 0

function locateMatch(item: ResultDotItem) {
  const match = matchById.value.get(item.id as number)
  if (!match) return
  selectedMatchId.value = match.matchId
  locatedMatchId.value = match.matchId
  // The programmatic scroll sweeps other rows through the viewport; keep the tapped selection stable.
  scrollSyncSuppressedUntil = Date.now() + 800
  void centerMatch(match.matchId)
  clearTimeout(locateTimer)
  locateTimer = setTimeout(() => {
    locatedMatchId.value = null
  }, 1600)
}

// Scroll linkage: the topmost fully-visible match row selects its dot.
const visibleMatchIds = new Set<number>()
let rowObserver: { disconnect(): void } | null = null

function syncSelectedFromVisible() {
  if (Date.now() < scrollSyncSuppressedUntil) return
  const topmost = props.matches.find((match) => visibleMatchIds.has(match.matchId))
  if (topmost) selectedMatchId.value = topmost.matchId
}

function observeMatchRows() {
  rowObserver?.disconnect()
  rowObserver = null
  visibleMatchIds.clear()
  if (!instance || !props.matches.length) return
  const observer = uni.createIntersectionObserver(instance, { thresholds: [0.55] }).relativeToViewport()
  for (const match of props.matches) {
    observer.observe(`#${buildTeamSeasonMatchRowId(match.matchId)}`, (result) => {
      if (result.intersectionRatio >= 0.55) visibleMatchIds.add(match.matchId)
      else visibleMatchIds.delete(match.matchId)
      syncSelectedFromVisible()
    })
  }
  rowObserver = observer
}

onMounted(() => nextTick(observeMatchRows))
watch(() => props.matches, () => nextTick(observeMatchRows))
onBeforeUnmount(() => {
  rowObserver?.disconnect()
  clearTimeout(locateTimer)
})

watch(
  nextScheduledMatch,
  async (match) => {
    if (!match) {
      return
    }

    await nextTick()
    centerMatch(match.matchId)
  },
  { flush: 'post' },
)

function hasVerticalRectShape(value: unknown): value is { top: number; height: number } {
  return !!value && typeof value === 'object'
    && typeof (value as { top?: unknown }).top === 'number'
    && typeof (value as { height?: unknown }).height === 'number'
}

function hasScrollTop(value: unknown): value is { scrollTop: number } {
  return !!value && typeof value === 'object'
    && typeof (value as { scrollTop?: unknown }).scrollTop === 'number'
}

async function centerMatch(matchId: number): Promise<void> {
  if (!instance) {
    return
  }

  await nextTick()

  const query = uni.createSelectorQuery().in(instance)
  query.select('.team-season-sheet__list').boundingClientRect()
  query.select('.team-season-sheet__list').scrollOffset(() => {})
  query.select(`#${buildTeamSeasonMatchRowId(matchId)}`).boundingClientRect()
  query.exec((result) => {
    const [rawScrollRect, rawScrollOffset, rawMatchRect] = (result ?? []) as unknown[]

    if (!hasVerticalRectShape(rawScrollRect) || !hasScrollTop(rawScrollOffset) || !hasVerticalRectShape(rawMatchRect)) {
      return
    }

    const verticalDelta = (rawMatchRect.top + rawMatchRect.height / 2)
      - (rawScrollRect.top + rawScrollRect.height / 2)
    const nextScrollTop = Math.max(0, Math.round(rawScrollOffset.scrollTop + verticalDelta))

    if (nextScrollTop !== scrollTop.value) {
      scrollTop.value = nextScrollTop
    }

    // 首次定位完成后再允许滚动动画
    scrollAnimated.value = true
  })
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
  width: 100%;
  max-height: 76vh;
  overflow-y: auto;
  padding: var(--fi-space-28);
  border-radius: var(--fi-radius-lg);
  background: var(--fi-color-surface);
  animation: fi-sheet-up 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.standings-sheet--team-season {
  max-height: 82vh;
}

.standings-sheet__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  line-height: var(--fi-leading-none);
  padding: var(--fi-space-10) var(--fi-space-18);
  border-radius: var(--fi-radius-round);
  background: var(--fi-component-close-bg);
  font-size: var(--fi-component-close-size);
  color: var(--fi-component-close-text);
  margin: 0 0 0 auto;
}

.section-kicker {
  margin: 0;
  color: var(--fi-component-kicker-text);
  font-size: var(--fi-component-kicker-size);
  font-weight: var(--fi-weight-bold);
  letter-spacing: var(--fi-component-kicker-tracking);
}

.section-title {
  display: block;
  transform: var(--fi-component-sport-tilt);
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-44);
  line-height: var(--fi-component-title-leading);
  font-weight: var(--fi-weight-extrabold);
}

.team-season-sheet__title {
  display: flex;
  align-items: center;
  gap: var(--fi-space-14);
  min-width: 0;
  margin-top: var(--fi-space-8);
}

.team-season-sheet__title-avatar {
  width: 56rpx;
  height: 56rpx;
  flex: 0 0 auto;
}

.team-season-sheet__title-name {
  min-width: 0;
  margin-top: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-season-sheet__summary {
  margin-top: var(--fi-space-18);
  padding: var(--fi-space-22) var(--fi-space-24);
  border-radius: var(--fi-radius-md);
  border: var(--fi-border-width) solid var(--fi-color-border-chip);
  background: var(--fi-color-surface);
  display: block;
}

.team-season-sheet__summary-main {
  display: block;
  min-width: 0;
}

.team-season-sheet__summary-meta-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr) minmax(160rpx, 1.45fr);
  align-items: center;
  gap: var(--fi-space-12);
  min-width: 0;
}

.team-season-sheet__summary-metric {
  min-width: 0;
  display: grid;
  gap: var(--fi-space-6);
  padding-left: var(--fi-space-14);
  border-left: var(--fi-border-width) solid var(--fi-color-border-chip);
}

.team-season-sheet__summary-metric:first-child {
  border-left: 0;
  padding-left: 0;
}

.team-season-sheet__summary-value {
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-28);
  line-height: var(--fi-leading-tight);
  font-weight: var(--fi-weight-extrabold);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-season-sheet__summary-label {
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-20);
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-season-form {
  margin-top: var(--fi-space-18);
}

.team-season-form__caption {
  display: flex;
  justify-content: space-between;
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-22);
  line-height: var(--fi-leading-normal);
}

.team-season-match-row--located {
  box-shadow: var(--fi-shadow-card), inset 0 0 0 var(--fi-space-3) var(--fi-color-light-glass);
}

/* 加载态预留与赛程列表相同的高度，避免数据到达时弹框高度突变造成抖动 */
.team-season-sheet__loading {
  margin-top: var(--fi-space-22);
  min-height: 52vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.team-season-sheet__list {
  margin-top: var(--fi-space-22);
  max-height: 52vh;
}

.team-season-sheet__state,
.team-season-sheet__empty {
  margin-top: var(--fi-space-22);
}

.team-season-sheet__empty {
  padding: var(--fi-space-28) var(--fi-space-12);
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-26);
  text-align: center;
}

.team-season-match-row {
  position: relative;
  margin-top: var(--fi-space-10);
  padding: var(--fi-space-20) var(--fi-space-18);
  border-top: var(--fi-border-width) solid transparent;
  border-radius: var(--fi-radius-sm);
  display: grid;
  gap: var(--fi-space-14);
  opacity: 0;
  transform: translateY(14rpx);
  animation: team-season-row-enter 320ms cubic-bezier(0.24, 0.88, 0.28, 1) both;
  animation-delay: var(--team-match-delay, 100ms);
}

.team-season-match-row:first-child {
  border-top: none;
}

.team-season-match-row--home {
  background: var(--fi-gradient-arena);
  box-shadow: var(--fi-shadow-soft);
}

.team-season-match-row--away {
  background: linear-gradient(135deg, var(--fi-color-primary-darker), var(--fi-color-pitch));
  box-shadow: var(--fi-shadow-soft);
}

.team-season-match-row--latest-finished,
.team-season-match-row--next-scheduled {
  box-shadow: var(--fi-shadow-card), inset 0 0 0 var(--fi-space-3) var(--fi-color-light-glass);
}

.team-season-match-row__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-16);
  color: var(--fi-color-on-night);
  font-size: var(--fi-font-22);
}

.team-season-match-row__meta-left {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--fi-space-10);
  padding-right: calc(2 * var(--fi-space-64));
  overflow: hidden;
  white-space: nowrap;
}

.team-season-match-row__focus {
  position: absolute;
  right: var(--fi-space-18);
  top: -2rpx;
  z-index: 1;
  min-width: 108rpx;
  padding: var(--fi-space-8) var(--fi-space-18) var(--fi-space-8) var(--fi-space-16);
  border-radius: 0 0 var(--fi-radius-sm) var(--fi-radius-sm);
  font-size: var(--fi-font-20);
  line-height: 1.1;
  font-weight: var(--fi-weight-black);
  text-align: center;
  box-shadow: var(--fi-shadow-soft);
}

.team-season-match-row__focus--latest-finished {
  background: var(--fi-color-blue);
  color: var(--fi-color-on-night);
}

.team-season-match-row__focus--next-scheduled {
  background: var(--fi-color-on-night);
  color: var(--fi-color-primary-deep);
}

.team-season-match-row__body {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: var(--fi-space-18);
}

.team-season-match-row__side {
  display: flex;
  align-items: center;
  gap: var(--fi-space-12);
}

.team-season-match-row__side--left {
  justify-content: flex-start;
}

.team-season-match-row__side--right {
  justify-content: flex-end;
}

.team-season-match-row__avatar {
  width: 36rpx;
  height: 36rpx;
  flex-shrink: 0;
}

.team-season-match-row__team {
  color: var(--fi-color-on-night);
  font-size: var(--fi-font-28);
  font-weight: var(--fi-weight-bold);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-season-match-row__team--active {
  color: var(--fi-color-on-night);
}

.team-season-match-row__score {
  color: var(--fi-color-on-night);
  font-size: var(--fi-font-40);
  line-height: var(--fi-leading-none);
  font-weight: var(--fi-weight-extrabold);
}

@keyframes team-season-row-enter {
  from {
    opacity: 0;
    transform: translateY(14rpx);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
