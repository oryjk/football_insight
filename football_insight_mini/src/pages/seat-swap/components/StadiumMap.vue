<template>
  <view class="stadium-map" :class="{ 'stadium-map--review': mode === 'review' }">
    <view v-if="hint" class="stadium-map__hint">{{ hint }}</view>
    <view class="stadium-map__field">
      <view v-if="mode === 'review'" class="stadium-pitch" :style="pitchStyle" aria-hidden="true" />
      <!-- review 模式只突出当前/目标座位，彩色价格图例会喧宾夺主，不显示。 -->
      <view v-if="mode !== 'review'" class="stadium-price-legend" aria-hidden="true">
        <view
          v-for="item in priceLegendItems"
          :key="item.grade"
          class="stadium-price-legend__ticket"
          :class="`stadium-price-legend__ticket--${item.colorGroup}`"
        >
          <text class="stadium-price-legend__grade">{{ item.grade }}</text>
          <text class="stadium-price-legend__price">{{ item.price }}</text>
        </view>
      </view>
      <button
        v-for="region in renderedRegions"
        :key="region.key"
        class="stadium-region"
        :class="region.classes"
        :style="region.style"
        @tap="handleTap(region.key, region.disabled, region.unmapped)"
      >
        <text class="stadium-region__name">{{ region.name }}</text>
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { TicketWatchRegion } from '../../../types/ticketWatch'
import {
  canInteractSeatSwapMap,
  resolveSeatSwapPitchBox,
  shouldDimSeatSwapRegion,
} from '../helpers'
import {
  resolveSeatSwapRegionColorGroup,
  resolveSeatSwapRegionLayout,
} from '../../../utils/stadiumRegions'

type Mode =
  | 'browse'
  | 'filter'
  | 'published'
  | 'select-current'
  | 'select-desired'
  | 'review'

interface Props {
  mode: Mode
  regions: TicketWatchRegion[]
  badges?: Record<string, number>
  filterKey?: string
  currentKey?: string
  desiredKeys?: string[]
  stagedCurrentKey?: string
  stagedDesiredKeys?: string[]
  hint?: string
}

const props = withDefaults(defineProps<Props>(), {
  badges: () => ({}),
  filterKey: '',
  currentKey: '',
  desiredKeys: () => [],
  stagedCurrentKey: '',
  stagedDesiredKeys: () => [],
  hint: '',
})

const emit = defineEmits<{
  (e: 'region-tap', key: string): void
}>()

const hasStagedDesiredKeys = computed(() => props.stagedDesiredKeys.length > 0)
const pitchBox = resolveSeatSwapPitchBox()
const pitchStyle = `left:${pitchBox.left}%;top:${pitchBox.top}%;width:${pitchBox.width}%;height:${pitchBox.height}%;`
const priceLegendItems = [
  { grade: 'VIP', price: '1288元', colorGroup: 'vip' },
  { grade: 'S类', price: '400元', colorGroup: 'red' },
  { grade: 'A类', price: '220元', colorGroup: 'yellow' },
  { grade: 'B类', price: '180元', colorGroup: 'green' },
  { grade: 'C类', price: '150元', colorGroup: 'blue' },
  { grade: 'D类', price: '120元', colorGroup: 'navy' },
  { grade: 'E类', price: '100元', colorGroup: 'purple' },
] as const

function regionKey(region: TicketWatchRegion): string {
  return region.block_key || region.block_name
}

const renderedRegions = computed(() =>
  props.regions.map((region) => {
    const key = regionKey(region)
    const name = region.block_name
    const position = resolveSeatSwapRegionLayout(name) || resolveSeatSwapRegionLayout(key)
    const colorGroup = resolveSeatSwapRegionColorGroup(name)

    const isCurrent = !!props.currentKey && props.currentKey === key
    const isDesired = props.desiredKeys.includes(key)
    const isStagedCurrent = !!props.stagedCurrentKey && props.stagedCurrentKey === key
    const isStagedDesired = props.stagedDesiredKeys.includes(key)
    const isFilterMatched = !!props.filterKey && props.filterKey === key

    const mode = props.mode
    const isReview = mode === 'review'
    const isPublished = mode === 'published'
    const isFilter = mode === 'filter'
    const isSelectCurrent = mode === 'select-current'
    const isSelectDesired = mode === 'select-desired'

    const highlightCurrent =
      (isPublished && isCurrent) ||
      (isSelectCurrent && isStagedCurrent) ||
      (isSelectDesired && isStagedCurrent)
    const highlightDesired =
      (isPublished && isDesired) || (isSelectDesired && isStagedDesired)
    const highlightFilter = isFilter && isFilterMatched
    const reviewCurrent = isReview && isCurrent
    const reviewDesired = isReview && isDesired

    const dimmed = shouldDimSeatSwapRegion({
      mode,
      hasFilterKey: Boolean(props.filterKey),
      isFilterMatched,
      hasStagedCurrentKey: Boolean(props.stagedCurrentKey),
      isStagedCurrent,
      hasStagedDesiredKeys: hasStagedDesiredKeys.value,
      isStagedDesired,
      isCurrent,
      isDesired,
    })

    const disabled = isSelectDesired && isStagedCurrent

    const unmapped = !position

    return {
      key,
      name,
      style: position
        ? `left:${position.left}%;top:${position.top}%;width:${position.width}%;height:${position.height}%;`
        : '',
      disabled,
      unmapped,
      classes: [
        !isReview && `stadium-region--${colorGroup}`,
        {
          'stadium-region--unmapped': unmapped,
          'stadium-region--current': highlightCurrent,
          'stadium-region--desired': highlightDesired,
          'stadium-region--filter': highlightFilter,
          'stadium-region--review-muted': isReview && !isCurrent && !isDesired,
          'stadium-region--review-current': reviewCurrent,
          'stadium-region--review-desired': reviewDesired,
          'stadium-region--dimmed': dimmed,
          'stadium-region--disabled': disabled,
        },
      ],
    }
  }),
)

function handleTap(key: string, disabled: boolean, unmapped: boolean) {
  if (disabled || unmapped) return
  if (!canInteractSeatSwapMap(props.mode)) return
  emit('region-tap', key)
}
</script>

<style scoped>
.stadium-map {
  position: relative;
}

.stadium-map__hint {
  display: block;
  margin-bottom: var(--fi-space-10);
  text-align: center;
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-22);
}

.stadium-map__field {
  position: relative;
  width: 100%;
  height: 560rpx;
  background: transparent;
  overflow: visible;
}

.stadium-region {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  /* 百分比布局已定义区域高度，避免最小高度撑大色块而重叠。 */
  min-height: 0;
  border-radius: var(--fi-radius-xs);
  box-sizing: border-box;
  margin: 0;
  padding: var(--fi-space-2) var(--fi-space-3);
  background-image: none;
  color: var(--fi-color-text-strong);
  font: inherit;
  line-height: var(--fi-leading-none);
  box-shadow: var(--fi-shadow-soft);
  transition:
    box-shadow var(--fi-motion-duration-base) var(--fi-motion-ease-out),
    opacity var(--fi-motion-duration-base) var(--fi-motion-ease-out);
}

.stadium-region::after {
  border: 0;
  display: none;
  content: none;
}

.stadium-region__name {
  position: relative;
  z-index: 1;
  display: block;
  max-width: 100%;
  overflow: hidden;
  font-size: var(--fi-font-20);
  font-weight: var(--fi-weight-black);
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stadium-region--unmapped {
  position: relative;
  left: auto !important;
  top: auto !important;
  display: none;
}

/* decorative:start 票价分区配色（业务数据色，按设计系统颜色例外保留原值） */
.stadium-region--blue { background: #336fbd; color: #fff; }
.stadium-region--green { background: #46ab59; color: #fff; }
.stadium-region--purple { background: #6c369b; color: #fff; }
.stadium-region--yellow { background: #f4c23a; }
.stadium-region--navy { background: #0f215e; color: #fff; }
.stadium-region--red { background: #ec3b20; color: #fff; }
.stadium-region--vip { background: #b90000; color: #fff; }
.stadium-region--muted { background: #d9dee7; }
/* decorative:end */

.stadium-price-legend {
  position: absolute;
  left: 24%;
  right: 24%;
  top: 32%;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--fi-space-8);
  pointer-events: none;
}

.stadium-price-legend__ticket {
  position: relative;
  display: flex;
  align-items: center;
  height: 34rpx;
  min-width: 106rpx;
  overflow: hidden;
  border-radius: var(--fi-radius-2xs);
  color: var(--fi-color-surface);
  box-shadow: var(--fi-shadow-soft);
}

.stadium-price-legend__ticket::before,
.stadium-price-legend__ticket::after {
  position: absolute;
  left: 36%;
  width: 9rpx;
  height: 9rpx;
  border-radius: var(--fi-radius-round);
  background: var(--fi-color-page);
  content: '';
  transform: translateX(-50%);
}

.stadium-price-legend__ticket::before {
  top: -5rpx;
}

.stadium-price-legend__ticket::after {
  bottom: -5rpx;
}

.stadium-price-legend__grade {
  display: flex;
  width: 42rpx;
  height: 100%;
  align-items: center;
  justify-content: center;
  border-right: var(--fi-border-width) solid var(--fi-color-light-glass);
  font-size: var(--fi-font-18);
  font-weight: var(--fi-weight-black);
}

.stadium-price-legend__price {
  flex: 1;
  padding: 0 var(--fi-space-10);
  font-size: var(--fi-font-18);
  font-weight: var(--fi-weight-extrabold);
  text-align: center;
  white-space: nowrap;
}

/* decorative:start 票价图例配色，与分区一致 */
.stadium-price-legend__ticket--blue { background: #336fbd; }
.stadium-price-legend__ticket--green { background: #46ab59; }
.stadium-price-legend__ticket--purple { background: #6c369b; }
.stadium-price-legend__ticket--yellow { background: #f4c23a; color: #fff; }
.stadium-price-legend__ticket--navy { background: #0f215e; }
.stadium-price-legend__ticket--red { background: #ec3b20; }
.stadium-price-legend__ticket--vip { background: #b90000; }
/* decorative:end */

/* 高亮只改变描边、阴影和层级，保持点击矩形不侵入相邻区域。 */
.stadium-region--current {
  box-shadow: 0 12rpx 26rpx rgba(18, 25, 20, 0.24);
  z-index: 3;
}

.stadium-region--desired {
  box-shadow: 0 12rpx 26rpx rgba(18, 25, 20, 0.24);
  z-index: 3;
}

.stadium-region--filter {
  box-shadow: 0 14rpx 28rpx rgba(18, 25, 20, 0.32);
  z-index: 4;
}

.stadium-region--dimmed {
  opacity: 0.82;
}

.stadium-region--disabled {
  z-index: 3;
}

/*
 * review 模式只回答"在哪"：其余分区极浅、无编号、无阴影，只保留球场轮廓；
 * 当前/目标座位用实心色块 + 白字并略放大，整张图只有它们带文字。
 */
.stadium-map--review .stadium-region {
  transform: none;
  border-color: transparent;
  background: var(--fi-color-divider-soft);
  box-shadow: none;
  color: var(--fi-color-text-secondary);
}

.stadium-map--review .stadium-region--review-muted {
  opacity: 1;
}

.stadium-map--review .stadium-region--review-muted .stadium-region__name {
  opacity: 0;
}

.stadium-map--review .stadium-region--review-current,
.stadium-map--review .stadium-region--review-desired {
  z-index: 5;
  color: var(--fi-color-surface);
  opacity: 1;
  box-shadow: var(--fi-shadow-card-strong);
  transform: scale(1.12);
}

.stadium-map--review .stadium-region--review-current {
  z-index: 6;
  background: var(--fi-color-seat-current);
}

.stadium-map--review .stadium-region--review-desired {
  background: var(--fi-color-seat-desired);
}

/* 草坪：浅绿底 + 中线 + 中圈，帮助判断看台朝向与远近。 */
.stadium-pitch {
  position: absolute;
  z-index: 1;
  overflow: hidden;
  border-radius: var(--fi-radius-sm);
  background: var(--fi-color-pitch-field);
  pointer-events: none;
}

.stadium-pitch::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: var(--fi-border-width);
  background: var(--fi-color-pitch-line);
}

.stadium-pitch::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: var(--fi-space-64);
  height: var(--fi-space-64);
  border: var(--fi-border-width) solid var(--fi-color-pitch-line);
  border-radius: var(--fi-radius-round);
  transform: translate(-50%, -50%);
}
</style>
