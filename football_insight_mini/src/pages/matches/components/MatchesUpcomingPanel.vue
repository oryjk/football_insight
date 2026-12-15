<template>
<FiPanel>
  <FiSectionHeading kicker="Upcoming" title="即将到来" align="center" />
  <view v-if="sections.length" class="upcoming-sections">
    <view v-for="section in sections" :key="section.title" class="upcoming-round">
      <FiSectionHeading :kicker="section.title" :title="`第 ${section.roundNumber} 轮`" align="center">
        <template #meta>
          <button class="meta-pill meta-pill--button" @click="emit('open-round', section.roundNumber)">查看整轮</button>
        </template>
      </FiSectionHeading>
      <view class="match-stack">
        <view v-for="match in section.matches" :key="match.match_id">
          <MatchesMatchCard :match="match" :now-iso="nowIso" @open-tech-stats="emit('open-tech-stats', $event)" />
        </view>
      </view>
    </view>
  </view>
  <view v-else class="state-card state-card--empty">
    <text>当前没有可展示的即将到来比赛。</text>
  </view>
</FiPanel>
</template>

<script setup lang="ts">
import FiPanel from '../../../components/FiPanel.vue'
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import type { MatchCard } from '../../../types/insight'
import type { UpcomingSection } from '../types'
import MatchesMatchCard from './MatchesMatchCard.vue'

defineProps<{ sections: UpcomingSection[]; nowIso: string }>()
const emit = defineEmits<{
  (event: 'open-round', roundNumber: number): void
  (event: 'open-tech-stats', match: MatchCard): void
}>()
</script>

<style scoped lang="css">
@import '../matches-shared.css';

.upcoming-sections {
  margin-top: var(--fi-space-14);
  display: grid;
  gap: var(--fi-space-12);
}
</style>
