<template>
  <view class="details">
    <view class="profile">
      <view class="face"><FiAvatar :src="player.avatar_url" :name="player.player_name" :size="240" /></view>
      <view>
        <view class="name"><FiPositionBadge :position="player.position" />{{ player.player_name }}</view>
        <text class="muted club">{{ profile }}</text>
      </view>
    </view>
    <view class="worth">
      <text>德转身价</text>
      <view class="amount">{{ formatValue(player.market_value_eur) }}<text class="unit">万欧</text></view>
    </view>
    <view class="ranks">
      <view v-for="item in ranks" :key="item.label" class="rank">
        <text class="muted">{{ item.label }}</text><text>第 {{ item.rank }} 名</text>
      </view>
    </view>
    <text class="muted">按全部有估值的中超球员排名，同身价并列。</text>
    <slot />
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PlayerValue } from '../types/playerValue'
import { formatValue, playerRanks } from '../utils/playerValues'
import FiAvatar from './FiAvatar.vue'
import FiPositionBadge from './FiPositionBadge.vue'

const props = defineProps<{ player: PlayerValue; players: PlayerValue[] }>()
const ranks = computed(() => playerRanks(props.players, props.player))
const profile = computed(() => {
  const p = props.player
  return [p.team_name, p.shirt_number ? p.shirt_number + ' 号' : '', p.age ? p.age + ' 岁' : ''].filter(Boolean).join(' · ')
})
</script>

<style scoped>
.details { display: grid; gap: var(--fi-space-24); line-height: var(--fi-leading-relaxed); color: var(--fi-color-text-strong); }
.profile, .name, .worth, .ranks { display: flex; align-items: center; }
.profile { gap: var(--fi-space-24); }
.face { width: 124rpx; height: 124rpx; flex-shrink: 0; overflow: hidden; border-radius: var(--fi-radius-round); background: var(--fi-color-page-soft); }
.name { gap: var(--fi-space-10); font-weight: var(--fi-weight-bold); font-size: var(--fi-font-40); }
.muted { color: var(--fi-color-text-muted); font-size: var(--fi-font-22); }
.club { display: block; margin-top: var(--fi-space-6); }
.worth { padding: var(--fi-space-20) var(--fi-space-32); font-weight: var(--fi-weight-bold); background: var(--fi-value-stage); color: var(--fi-color-on-night); border-radius: var(--fi-radius-md); }
.amount { margin-left: auto; color: var(--fi-value-gold); font-size: var(--fi-font-44); white-space: nowrap; font-weight: var(--fi-weight-extrabold); font-variant-numeric: tabular-nums; }
.unit { margin-left: var(--fi-space-6); font-size: var(--fi-font-22); font-weight: var(--fi-weight-medium); }
.rank { flex: 1; text-align: center; display: grid; font-size: var(--fi-font-32); font-weight: var(--fi-weight-bold); }
</style>
