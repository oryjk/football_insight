<template>
  <view class="standings-launcher">
    <image :src="arena" class="standings-launcher__stadium" mode="aspectFill" />
    <view
      v-for="table in tables"
      :key="table.slug"
      class="standings-launcher-card"
      role="button"
      :aria-label="`查看${table.label}`"
      hover-class="standings-launcher-card--pressed"
      hover-stay-time="80"
      @tap="emit('open', table.slug)"
    >
      <view class="standings-launcher-card__header">
        <view class="standings-launcher-card__icon" :class="{ 'standings-launcher-card__icon--penalty': isPenalty(table) }">
          <image :src="isPenalty(table) ? penaltyIcon : theoryIcon" class="standings-launcher-card__icon-img" mode="aspectFit" />
        </view>
        <text class="standings-launcher-card__title">{{ table.label }}</text>
        <view v-if="isPenalty(table) && facts(table).adjustedCount > 0" class="standings-launcher-card__alert">
          <image :src="alertIcon" class="standings-launcher-card__alert-icon" mode="aspectFit" />
          <text>{{ facts(table).adjustedCount }} 队</text>
        </view>
        <image :src="chevronIcon" class="standings-launcher-card__chevron" mode="aspectFit" />
      </view>

      <view class="standings-launcher-card__podium">
        <view v-for="item in facts(table).podium" :key="item.teamId" class="standings-launcher-card__place">
          <text class="standings-launcher-card__rank" :class="`standings-launcher-card__rank--${item.rank}`">{{ item.rank }}</text>
          <image v-if="item.avatar" :src="item.avatar" class="standings-launcher-card__avatar" mode="aspectFit" />
          <text class="standings-launcher-card__name">{{ item.teamName }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import arena from '../../../static/home/arena.webp'
import penaltyIcon from '../../../static/rankings/standings-penalty.svg'
import theoryIcon from '../../../static/rankings/standings-theory.svg'
import alertIcon from '../../../static/rankings/triangle-alert.svg'
import chevronIcon from '../../../static/home/chevron-right-white.svg'
import type { StandingsTable } from '../../../types/insight'
import { buildStandingsPreviewFacts } from '../helpers'

defineProps<{
  tables: StandingsTable[]
}>()

const emit = defineEmits<{
  (e: 'open', slug: string): void
}>()

function isPenalty(table: StandingsTable): boolean {
  return table.slug !== 'standings_without_penalty'
}

function facts(table: StandingsTable) {
  return buildStandingsPreviewFacts(table)
}
</script>

<style scoped lang="css">
.standings-launcher {
  position: relative;
  overflow: hidden;
  background: var(--fi-gradient-arena);
  border-radius: var(--fi-component-panel-radius);
  padding: var(--fi-space-8) var(--fi-space-20);
  box-shadow: var(--fi-shadow-card);
}

.standings-launcher__stadium {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: .32;
  pointer-events: none;
}

.standings-launcher-card {
  position: relative;
  display: grid;
  gap: var(--fi-space-16);
  padding: var(--fi-space-20) 0;
  border-bottom: var(--fi-border-width) solid var(--fi-color-light-glass);
}

.standings-launcher-card:last-child {
  border-bottom: 0;
}

.standings-launcher-card--pressed {
  opacity: 0.7;
}

.standings-launcher-card__header {
  display: flex;
  align-items: center;
  gap: var(--fi-space-16);
}

.standings-launcher-card__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  border-radius: var(--fi-radius-sm);
  background: var(--fi-color-ice);
}

.standings-launcher-card__icon--penalty {
  background: var(--fi-color-amber-soft);
}

.standings-launcher-card__icon-img {
  width: 36rpx;
  height: 36rpx;
}

.standings-launcher-card__title {
  flex: 1;
  min-width: 0;
  color: var(--fi-color-on-night);
  transform: var(--fi-component-sport-tilt);
  font-size: var(--fi-font-32);
  line-height: 1.18;
  font-weight: var(--fi-weight-extrabold);
}

.standings-launcher-card__alert {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: var(--fi-space-8);
  color: var(--fi-color-amber);
  background: var(--fi-color-amber-soft);
  padding: var(--fi-space-6) var(--fi-space-10);
  border-radius: var(--fi-radius-xs);
  font-size: var(--fi-font-22);
  line-height: 1;
}

.standings-launcher-card__alert-icon {
  width: 26rpx;
  height: 26rpx;
}

.standings-launcher-card__chevron {
  flex-shrink: 0;
  width: 36rpx;
  height: 36rpx;
}

.standings-launcher-card__podium {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--fi-space-12);
}

.standings-launcher-card__place {
  display: flex;
  align-items: center;
  gap: var(--fi-space-8);
  min-width: 0;
  padding: var(--fi-space-12) var(--fi-space-8);
  border-radius: var(--fi-radius-xs);
  background: var(--fi-color-light-glass);
}

.standings-launcher-card__rank {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: var(--fi-component-sport-tilt);
  color: var(--fi-value-silver);
  font-size: var(--fi-font-26);
  font-weight: var(--fi-weight-extrabold);
  line-height: 1;
}

.standings-launcher-card__rank--1 {
  color: var(--fi-color-lime);
}

.standings-launcher-card__rank--3 {
  color: var(--fi-value-bronze);
}

.standings-launcher-card__avatar {
  flex-shrink: 0;
  width: 40rpx;
  height: 40rpx;
}

.standings-launcher-card__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--fi-color-on-night);
  font-size: var(--fi-font-24);
  font-weight: var(--fi-weight-bold);
  line-height: 1.2;
}
</style>
