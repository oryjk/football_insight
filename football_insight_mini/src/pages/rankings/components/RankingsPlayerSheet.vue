<template>
  <view class="player-sheet-mask" @click.self="emit('close')" @touchmove.stop.prevent>
    <view class="player-sheet" @click.stop @touchmove.stop>
      <view class="player-sheet__heading">
        <view>
          <text class="player-sheet__kicker">球员六维能力</text>
          <view class="player-sheet__title">
            <image :src="player.avatar_storage_url || ''" mode="aspectFill" class="player-sheet__avatar" />
            <view class="player-sheet__title-body">
              <text class="player-sheet__name">{{ player.player_name }}</text>
              <text class="player-sheet__team">{{ player.team_name }} · {{ categoryLabelText }}</text>
            </view>
          </view>
        </view>
        <button class="player-sheet__close" @click="emit('close')">关闭</button>
      </view>

      <RankingsAbilityPanel
        :ability-values="abilityValues"
        :raw-texts="rawTexts"
        caption="按各榜单第一名折算，满分 100；未入榜维度按 0 计"
      />
    </view>
    <FiBackIntercept @leave="emit('close')" />
  </view>
</template>

<script setup lang="ts">
import FiBackIntercept from '../../../components/FiBackIntercept.vue'
import RankingsAbilityPanel from './RankingsAbilityPanel.vue'
import type { PlayerRankingEntry } from '../../../types/insight'

defineProps<{
  player: PlayerRankingEntry
  categoryLabelText: string
  abilityValues: number[]
  rawTexts: string[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()
</script>

<style scoped lang="css">
.player-sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: var(--fi-space-28);
  background: var(--fi-color-overlay);
  animation: fi-overlay-fade-in 180ms ease both;
}

.player-sheet {
  width: 100%;
  max-height: 76vh;
  overflow-y: auto;
  padding: var(--fi-space-28);
  border-radius: var(--fi-radius-lg);
  background: var(--fi-color-surface);
  animation: fi-sheet-up 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.player-sheet__heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--fi-space-12);
}

.player-sheet__kicker {
  margin: 0;
  color: var(--fi-component-kicker-text);
  font-size: var(--fi-component-kicker-size);
  font-weight: var(--fi-weight-bold);
  letter-spacing: 3rpx;
}

.player-sheet__title {
  display: flex;
  align-items: center;
  gap: var(--fi-space-14);
  min-width: 0;
  margin-top: var(--fi-space-8);
}

.player-sheet__avatar {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  flex: 0 0 auto;
  background: var(--fi-color-page-soft);
}

.player-sheet__title-body {
  min-width: 0;
  display: grid;
  gap: var(--fi-space-6);
}

.player-sheet__name {
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-40);
  line-height: 1.1;
  font-weight: var(--fi-weight-extrabold);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-sheet__team {
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-22);
  line-height: var(--fi-leading-tight);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-sheet__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  line-height: var(--fi-leading-none);
  padding: var(--fi-space-10) var(--fi-space-18);
  border-radius: var(--fi-radius-round);
  background: var(--fi-component-close-bg);
  font-size: var(--fi-component-close-size);
  color: var(--fi-component-close-text);
  margin: 0 0 0 auto;
}
</style>
