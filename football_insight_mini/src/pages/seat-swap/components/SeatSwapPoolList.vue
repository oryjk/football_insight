<template>
  <FiPanel>
    <!-- 紧凑标题行：不用 FiSectionHeading 的 44rpx 大标题，避免与地图首行争抢层级。 -->
    <view class="pool-head">
      <view class="pool-head__main">
        <text class="pool-head__title">{{ filterKey ? `想换到 ${filterName || filterKey}` : '换座池' }}</text>
        <text class="pool-head__count">{{ filterKey ? filteredCandidates.length : totalCount }} 条</text>
      </view>
      <button
        v-if="filterKey"
        class="filter-meta__clear"
        hover-class="filter-meta__clear--pressed"
        @tap="emit('clear-filter')"
      >✕ 清除</button>
    </view>

    <template v-if="!filterKey">
      <view v-if="!groups.length" class="empty-row">
        <text>当前还没有换座意向。</text>
      </view>

      <template v-for="group in groups" :key="group.region_key">
        <view
          :id="buildSeatSwapRegionAnchorId(group.region_key)"
          class="group-row"
          :class="{ 'group-row--open': expandedKeys.includes(group.region_key) }"
          @tap="emit('toggle-group', group.region_key)"
        >
          <view class="group-row__main">
            <text class="group-row__name">{{ group.region_name }}</text>
            <text class="group-row__count">{{ group.requests.length }} 条</text>
            <text v-if="myDesiredKeys.includes(group.region_key)" class="group-row__hit">你想换到这里</text>
          </view>
          <image
            class="group-row__caret"
            :class="{ 'group-row__caret--open': expandedKeys.includes(group.region_key) }"
            src="/static/seat-swap/chevron-down.svg"
            mode="aspectFit"
            :aria-label="expandedKeys.includes(group.region_key) ? '收起' : '展开'"
          />
        </view>
        <view v-if="expandedKeys.includes(group.region_key)" :key="`group-${group.region_key}`" class="candidate-list">
          <view
            v-for="(candidate, index) in sortByMatch(group.requests)"
            :key="candidate.request_id"
            class="candidate-list__item"
            :style="{ animationDelay: `${resolveSeatSwapStaggerDelayMs(index)}ms` }"
          >
            <SeatSwapCandidateCard
              :candidate="candidate"
              :action="candidateAction(candidate)"
              :match="matchFor(candidate)"
              @confirm="(id: string) => emit('confirm', id)"
              @view="(id: string) => emit('view', id)"
              @cancel-confirmation="(id: string) => emit('cancel-confirmation', id)"
            @preview-seat="(id: string) => emit('preview-seat', id)"
            />
          </view>
        </view>
      </template>
    </template>

    <template v-else>
      <view v-if="!filteredCandidates.length" class="empty-row">
        <text>该分区暂无换座意向。</text>
      </view>
      <view v-if="filteredCandidates.length" :key="`filter-${filterKey}`" class="candidate-list">
        <view
          v-for="(candidate, index) in sortByMatch(filteredCandidates)"
          :key="candidate.request_id"
          class="candidate-list__item"
          :style="{ animationDelay: `${resolveSeatSwapStaggerDelayMs(index)}ms` }"
        >
          <SeatSwapCandidateCard
            :candidate="candidate"
            :action="candidateAction(candidate)"
            :match="matchFor(candidate)"
            @confirm="(id: string) => emit('confirm', id)"
              @view="(id: string) => emit('view', id)"
            @cancel-confirmation="(id: string) => emit('cancel-confirmation', id)"
            @preview-seat="(id: string) => emit('preview-seat', id)"
          />
        </view>
      </view>
    </template>
  </FiPanel>
</template>

<script setup lang="ts">
import FiPanel from '../../../components/FiPanel.vue'
import SeatSwapCandidateCard from './SeatSwapCandidateCard.vue'
import type { SeatSwapCandidate, SeatSwapRequest } from '../../../types/seatSwap'
import {
  buildSeatSwapRegionAnchorId,
  computeSeatSwapMatch,
  type SeatSwapMatch,
  resolveSeatSwapCandidateAction,
  resolveSeatSwapStaggerDelayMs,
} from '../helpers'

const props = defineProps<{
  groups: Array<{ region_key: string; region_name: string; requests: SeatSwapCandidate[] }>
  expandedKeys: string[]
  filterKey: string
  filterName: string
  filteredCandidates: SeatSwapCandidate[]
  totalCount: number
  myDesiredKeys: string[]
  isLoggedIn: boolean
  myRequestId: string | null
  myRequest: SeatSwapRequest | null
}>()

const emit = defineEmits<{
  (e: 'toggle-group', key: string): void
  (e: 'clear-filter'): void
  (e: 'confirm', requestId: string): void
  (e: 'view', requestId: string): void
  (e: 'cancel-confirmation', requestId: string): void
  (e: 'preview-seat', requestId: string): void
}>()

// 没发布自己的意向时没有可比对的座位，不显示匹配度。
function matchFor(candidate: SeatSwapCandidate): SeatSwapMatch | null {
  return props.myRequest ? computeSeatSwapMatch(props.myRequest, candidate) : null
}

// 匹配度高的排前面；同分保持原来的（最新发布优先）顺序。
function sortByMatch(requests: SeatSwapCandidate[]): SeatSwapCandidate[] {
  if (!props.myRequest) return requests
  const scores = new Map(requests.map((item) => [item.request_id, matchFor(item)?.score ?? 0]))
  return [...requests].sort((a, b) => (scores.get(b.request_id) ?? 0) - (scores.get(a.request_id) ?? 0))
}

function candidateAction(candidate: SeatSwapCandidate): ReturnType<typeof resolveSeatSwapCandidateAction> {
  return resolveSeatSwapCandidateAction({
    candidateStatus: candidate.status,
    candidateRequestId: candidate.request_id,
    myRequestId: props.myRequestId,
    isLoggedIn: props.isLoggedIn,
  })
}
</script>

<style scoped>
.candidate-list {
  display: flex;
  flex-direction: column;
  gap: var(--fi-space-12);
  margin: 0 0 var(--fi-space-16);
}

.candidate-list__item {
  animation: fi-rise-in var(--fi-motion-duration-base) var(--fi-motion-ease-out) both;
}

.pool-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-16);
}

.pool-head__main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: var(--fi-space-12);
}

.pool-head__title {
  transform: var(--fi-component-sport-tilt);
  background: var(--fi-component-title-mark);
  min-width: 0;
  overflow: hidden;
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-30);
  font-weight: var(--fi-weight-black);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pool-head__count {
  flex-shrink: 0;
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-22);
}

.filter-meta__clear {
  margin: 0;
  padding: var(--fi-space-8) var(--fi-space-18);
  border-radius: var(--fi-radius-round);
  border: var(--fi-border-width) solid var(--fi-color-border-chip);
  background: var(--fi-color-page);
  color: var(--fi-color-text-secondary);
  font-size: var(--fi-font-22);
  font-weight: var(--fi-weight-bold);
  line-height: var(--fi-leading-snug);
}

.filter-meta__clear::after {
  border: 0;
}

.filter-meta__clear--pressed {
  opacity: var(--fi-opacity-pressed);
}

.group-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-18);
  margin-top: var(--fi-space-4);
  padding: var(--fi-space-18) var(--fi-space-4);
  border-top: var(--fi-border-width) solid var(--fi-color-divider-soft);
}

.group-row__main {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--fi-space-12);
  flex-wrap: wrap;
}

.group-row__name {
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-28);
  font-weight: var(--fi-weight-bold);
}

.group-row__count {
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-22);
}

.group-row__hit {
  padding: var(--fi-space-4) var(--fi-space-14);
  border-radius: var(--fi-radius-round);
  background: var(--fi-color-seat-desired-bg);
  color: var(--fi-color-seat-desired);
  font-size: var(--fi-font-20);
  font-weight: var(--fi-weight-bold);
}

.group-row__caret {
  flex-shrink: 0;
  width: var(--fi-space-32);
  height: var(--fi-space-32);
  transition: transform var(--fi-motion-duration-base) var(--fi-motion-ease-out);
}

.group-row__caret--open {
  transform: rotate(180deg);
}

.empty-row {
  padding: var(--fi-space-32) var(--fi-space-12);
  text-align: center;
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-24);
}

@media (prefers-reduced-motion: reduce) {
  .candidate-list__item {
    animation-name: fi-overlay-fade-in;
    animation-duration: 150ms;
    animation-delay: 0ms !important;
  }

  .group-row__caret {
    transition: none;
  }
}
</style>
