<template>
  <HomeSheetShell :visible="visible" title="选择主队" @close="emit('close')">
    <scroll-view scroll-y class="favorite-team-sheet__list" @touchmove.stop>
      <view class="favorite-team-sheet__grid">
        <view
          v-for="team in teams"
          :key="team.team_id"
          class="favorite-team-sheet__row"
          :class="{ 'favorite-team-sheet__row--active': selectedTeamId === team.team_id }"
          role="button"
          :aria-label="team.team_name"
          :aria-pressed="selectedTeamId === team.team_id"
          @click="emit('change', team.team_id)"
        >
          <image :src="team.avatar_storage_url || ''" mode="aspectFit" class="favorite-team-sheet__avatar" />
          <view class="favorite-team-sheet__body">
            <text class="favorite-team-sheet__name">{{ team.team_name }}</text>
            <text class="favorite-team-sheet__note">
              {{ selectedTeamId === team.team_id ? '已选择' : team.rank_no ? '积分榜第 ' + team.rank_no + ' 名' : '暂无排名' }}
            </text>
          </view>
        </view>
      </view>
    </scroll-view>

    <view class="sheet-actions">
      <button class="primary-action primary-action--ghost" @click="emit('close')">取消</button>
      <button class="primary-action" @click="emit('confirm')">确认主队</button>
    </view>
  </HomeSheetShell>
</template>

<script setup lang="ts">
import HomeSheetShell from './HomeSheetShell.vue'
import type { SupportTeam } from '../../../types/support'

defineProps<{
  visible: boolean
  teams: SupportTeam[]
  selectedTeamId: number | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'change', teamId: number): void
  (e: 'confirm'): void
}>()
</script>

<style scoped lang="css">
.favorite-team-sheet__list {
  margin-top: var(--fi-space-20);
  height: 50vh;
}
.favorite-team-sheet__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--fi-space-12);
}
.favorite-team-sheet__row {
  display: flex;
  align-items: center;
  gap: var(--fi-space-12);
  padding: var(--fi-space-16) var(--fi-space-12);
  border-radius: var(--fi-radius-sm);
  background: var(--fi-color-page-soft);
  color: var(--fi-color-text-strong);
}
.favorite-team-sheet__row--active {
  background: var(--fi-gradient-arena);
  color: var(--fi-color-on-night);
}
.favorite-team-sheet__avatar {
  flex-shrink: 0;
  width: var(--fi-space-56);
  height: var(--fi-space-56);
}
.favorite-team-sheet__body {
  flex: 1;
  min-width: 0;
}
.favorite-team-sheet__name {
  display: block;
  font-size: var(--fi-font-26);
  line-height: var(--fi-leading-snug);
  font-weight: var(--fi-weight-extrabold);
}
.favorite-team-sheet__note {
  display: block;
  margin-top: var(--fi-space-6);
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-20);
  line-height: var(--fi-leading-snug);
}
.favorite-team-sheet__row--active .favorite-team-sheet__note {
  color: var(--fi-color-lime);
  font-weight: var(--fi-weight-bold);
}
.sheet-actions {
  margin-top: var(--fi-space-24);
  display: flex;
  gap: var(--fi-space-16);
}
.primary-action {
  flex: 2;
  margin: 0;
  padding: var(--fi-space-24) var(--fi-space-20);
  border-radius: var(--fi-radius-sm);
  background: var(--fi-gradient-sprint);
  color: var(--fi-color-night);
  font-size: var(--fi-font-28);
  font-weight: var(--fi-weight-extrabold);
  line-height: var(--fi-leading-snug);
}
.primary-action::after {
  border: 0;
}
.primary-action--ghost {
  flex: 1;
  background: var(--fi-color-page-soft);
  color: var(--fi-color-text-secondary);
}
</style>
