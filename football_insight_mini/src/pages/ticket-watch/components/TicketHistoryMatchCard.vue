<template>
  <view class="panel watch-match-card">
    <FiSectionHeading kicker="Selected Match" :title="`${match.home_team_name} VS ${match.away_team_name}`" align="center">
      <template #meta>
        <text class="meta-pill">{{ switching ? '切换中' : `第 ${match.round_number} 轮` }}</text>
      </template>
    </FiSectionHeading>

    <view class="watch-match-card__meta">
      <text>{{ match.match_date }} {{ match.match_time }}</text>
      <text>{{ totalOccurrences }} 张累计回流</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import type { TicketWatchMatchSummary } from '../../../types/ticketWatch'

defineProps<{
  match: TicketWatchMatchSummary
  switching: boolean
  totalOccurrences: number
}>()
</script>

<style scoped lang="css">
@import '../ticket-watch-shared.css';

.watch-match-card {
  display: flex;
  flex-direction: column;
  gap: var(--fi-space-14);
}

.watch-match-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--fi-color-ticket-watch-match-card-meta-color);
  font-size: var(--fi-font-22);
}
</style>
