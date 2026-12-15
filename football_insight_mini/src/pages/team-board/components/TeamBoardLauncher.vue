<template>
  <FiPanel>
    <FiSectionHeading kicker="发布观点" title="先选一张洞察卡">
      <template #meta>
        <text class="meta-pill">{{ postCount }} 篇观点</text>
      </template>
    </FiSectionHeading>

    <view class="team-board-launcher__grid">
      <button
        v-for="preset in presets"
        :key="preset.insight_kind"
        class="team-board-launcher__card"
        @click="emit('open-composer', preset.insight_kind)"
      >
        <view class="team-board-launcher__meta">
          <text>{{ preset.label }}</text>
          <text class="team-board-launcher__value">{{ preset.snapshot.summary_value }}</text>
        </view>
        <text class="team-board-launcher__summary">{{ preset.snapshot.summary_label }}</text>
        <text class="team-board-launcher__note">基于当前洞察卡发布观点</text>
      </button>
    </view>
  </FiPanel>
</template>

<script setup lang="ts">
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import FiPanel from '../../../components/FiPanel.vue'
import type { TeamBoardComposerPreset, TeamBoardInsightKind } from '../../../types/teamBoard'

defineProps<{ presets: TeamBoardComposerPreset[]; postCount: number }>()
const emit = defineEmits<{ (e: 'open-composer', kind: TeamBoardInsightKind): void }>()
</script>

<style scoped lang="css">
@import '../team-board-shared.css';

.team-board-launcher__grid {
  margin-top: var(--fi-space-18);
  border-top: var(--fi-border-divider);
}
.team-board-launcher__card {
  display: grid;
  gap: var(--fi-space-10);
  padding: var(--fi-space-22) 0;
  border-radius: 0;
  border: 0;
  border-bottom: var(--fi-border-divider);
  background: transparent;
  text-align: left;
}
.team-board-launcher__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-12);
}
.team-board-launcher__meta text { font-size: var(--fi-font-24); color: var(--fi-color-text-strong); font-weight: var(--fi-weight-bold); }
.team-board-launcher__value { font-size: var(--fi-font-34) !important; }
.team-board-launcher__note { color: var(--fi-color-text-muted); font-size: var(--fi-font-22); }
</style>
