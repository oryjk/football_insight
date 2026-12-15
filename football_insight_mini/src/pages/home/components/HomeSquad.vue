<template>
  <view>
    <view v-for="p in players" :key="p.player_id" class="row" role="button" @tap="emit('select', p)">
      <view class="avatar"><FiAvatar :src="p.avatar_url" :name="p.player_name" :size="96" lazy /></view>
      <FiPositionBadge :position="p.position" />
      <text class="name">{{ p.player_name }}</text>
      <text class="amount">{{ formatValue(p.market_value_eur) }}</text>万欧
    </view>
    <view v-if="!players.length" class="row">{{ loading ? '正在加载主队阵容…' : '暂时没有球员身价数据' }}</view>
  </view>
</template>
<script setup lang="ts">
import FiAvatar from '../../../components/FiAvatar.vue'
import FiPositionBadge from '../../../components/FiPositionBadge.vue'
import type { PlayerValue } from '../../../types/playerValue'
import { formatValue } from '../../../utils/playerValues'
defineProps<{ players: PlayerValue[]; loading: boolean }>()
const emit = defineEmits<{ (event:'select', player:PlayerValue):void }>()
</script>
<style scoped>
.row { display:flex; align-items:center; gap:var(--fi-space-12); padding:var(--fi-space-16) 0; color:var(--fi-color-text-muted); font-size:var(--fi-font-24); }
.row + .row { border-top:var(--fi-border-card); }
.avatar { width:var(--fi-space-64); height:var(--fi-space-64); overflow:hidden; border-radius:var(--fi-radius-round); background:var(--fi-color-page); }
.name,.amount { color:var(--fi-color-night); font-weight:var(--fi-weight-bold); font-size:var(--fi-font-28); }
.name { flex:1; min-width:0; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
.amount { font-size:var(--fi-font-34); font-weight:var(--fi-weight-black); font-style:italic; }
</style>
