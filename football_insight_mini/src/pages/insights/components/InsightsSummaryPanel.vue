<template>
  <view :key="insight.team_id" class="summary-panel">
    <view class="summary-panel__header">
      <text class="summary-panel__name">{{ insight.team_name }}</text>
      <text class="summary-panel__rank">第 {{ insight.rank_no }} 名</text>
    </view>

    <view class="summary-panel__grid">
      <view class="briefing-card">
        <text class="briefing-card__label">总进球</text>
        <text class="summary-value">{{ insight.goals_for_total ?? 0 }}</text>
      </view>
      <view class="briefing-card">
        <text class="briefing-card__label">总失球</text>
        <text class="summary-value">{{ insight.goals_against_total ?? 0 }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { TeamInsight } from '../../../types/insight'

defineProps<{ insight: TeamInsight }>()
</script>

<style scoped lang="css">
.summary-panel { min-width: 0;
  padding: var(--fi-space-24);
  border-radius: var(--fi-component-panel-radius);
  background: var(--fi-gradient-arena);
  animation: insights-summary-fade 260ms ease both;
}
.summary-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-10);
  min-width: 0;
}
.summary-panel__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--fi-color-on-night);
  transform: var(--fi-component-sport-tilt);
  font-size: var(--fi-font-36);
  line-height: var(--fi-leading-snug);
  font-weight: var(--fi-weight-black);
}
.summary-panel__rank {
  flex-shrink: 0;
  padding: var(--fi-space-8) var(--fi-space-12);
  border-radius: var(--fi-radius-xs);
  transform: var(--fi-component-sport-tilt);
  background: var(--fi-color-lime);
  color: var(--fi-color-night);
  font-weight: var(--fi-weight-black);
  font-size: var(--fi-font-22);
  line-height: var(--fi-leading-none);
  white-space: nowrap;
}
.summary-panel__grid {
  margin-top: var(--fi-space-18);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--fi-space-12);
}
.briefing-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-20);
  padding: var(--fi-space-18) var(--fi-space-20);
  border-radius: var(--fi-radius-xs);
  background: var(--fi-color-light-glass);
}
.briefing-card__label { color: var(--fi-color-night-muted); font-size: var(--fi-font-24); line-height: var(--fi-leading-normal); }
.summary-value {
  display: inline-block;
  color: var(--fi-color-on-night);
  transform: var(--fi-component-sport-tilt);
  font-size: var(--fi-font-48);
  font-weight: var(--fi-weight-black);
  line-height: var(--fi-leading-insights-value);
}
@keyframes insights-summary-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .summary-panel { animation: none; }
}
</style>
