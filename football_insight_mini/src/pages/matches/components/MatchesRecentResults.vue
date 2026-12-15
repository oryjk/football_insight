<template>
<view class="recent-results">
  <FiPanel v-for="group in groups" :key="group.roundNumber">
    <FiSectionHeading kicker="最近完赛" :title="`第 ${group.roundNumber} 轮`" align="center" />
    <view class="match-stack">
      <view v-for="match in group.items" :key="match.match_id">
        <MatchesMatchCard :match="match" :now-iso="nowIso" finished-result @open-tech-stats="emit('open-tech-stats', $event)" />
      </view>
    </view>
  </FiPanel>
</view>
</template>

<script setup lang="ts">
import FiPanel from '../../../components/FiPanel.vue'
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import type { MatchCard } from '../../../types/insight'
import type { MatchRoundGroup } from '../types'
import MatchesMatchCard from './MatchesMatchCard.vue'

defineProps<{ groups: MatchRoundGroup[]; nowIso: string }>()
const emit = defineEmits<{ (event: 'open-tech-stats', match: MatchCard): void }>()
</script>

<style scoped lang="css">
@import '../matches-shared.css';

.recent-results { display: flex; flex-direction: column; gap: var(--fi-space-card-gap); }
</style>
