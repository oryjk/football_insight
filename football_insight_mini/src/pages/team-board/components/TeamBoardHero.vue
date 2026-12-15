<template>
  <view class="team-board-hero">
    <view class="team-board-hero__head">
      <text class="team-board-hero__title">{{ team.team_name }}战术板</text>
      <text class="team-board-hero__rank">第 {{ team.rank_no }} 名</text>
    </view>
    <text class="team-board-hero__summary">选择一张球队洞察卡，结合数据说说你的判断。</text>
  </view>
</template>

<script setup lang="ts">
import type { TeamBoardTeam } from '../../../types/teamBoard'

defineProps<{ team: TeamBoardTeam }>()
</script>

<style scoped lang="css">
.team-board-hero {
  background: var(--fi-gradient-arena);
  border-radius: var(--fi-component-panel-radius);
  padding: var(--fi-component-panel-padding);
}
.team-board-hero__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-16);
}
.team-board-hero__title {
  color: var(--fi-color-on-night);
  font-size: var(--fi-font-40);
  font-weight: var(--fi-weight-black);
  transform: var(--fi-component-sport-tilt);
}
.team-board-hero__rank {
  flex-shrink: 0;
  padding: var(--fi-space-6) var(--fi-space-14);
  border-radius: var(--fi-radius-2xs);
  background: var(--fi-color-lime);
  color: var(--fi-color-night);
  font-size: var(--fi-font-24);
  font-weight: var(--fi-weight-bold);
}
.team-board-hero__summary {
  display: block;
  margin-top: var(--fi-space-12);
  color: var(--fi-color-night-muted);
  font-size: var(--fi-font-24);
  line-height: var(--fi-leading-normal);
}
</style>
