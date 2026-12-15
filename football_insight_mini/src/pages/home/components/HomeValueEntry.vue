<template>
  <view class="value-entry" role="button" aria-label="打开中超球员身价榜" hover-class="pressed" @tap="emit('open')">
    <view class="copy">
      <text class="title">中超球员身价榜</text>
      <text class="subtitle">{{ previewLabel(players) }}</text>
    </view>
    <view class="faces">
      <view v-for="(p, index) in players" :key="p.player_id" class="face" :class="{ winner: index === 0 }" :style="{ zIndex: 3 - index }">
        <FiAvatar :src="p.avatar_url" :size="96" :name="p.player_name" />
      </view>
    </view>
    <image :src="chevron" class="arrow" mode="aspectFit" />
  </view>
</template>

<script setup lang="ts">
import FiAvatar from '../../../components/FiAvatar.vue'
import chevron from '../../../static/rankings/chevron-right.svg'
import type { PlayerValue } from '../../../types/playerValue'
import { previewLabel } from '../../../utils/playerValues'

defineProps<{ players: PlayerValue[] }>()
const emit = defineEmits<{ (e: 'open'): void }>()
</script>

<style scoped>
.value-entry { display: flex; align-items: center; gap: var(--fi-space-20); padding: var(--fi-space-28); border-radius: var(--fi-component-panel-radius); background: var(--fi-value-entry-bg); border: var(--fi-border-width) solid var(--fi-value-entry-border); box-shadow: var(--fi-shadow-card); }
.pressed { opacity: .75; }
.copy { flex: 1; min-width: 0; }
.title,.subtitle { display: block; }
.title { color: var(--fi-color-text-strong); font-size: var(--fi-font-36); font-weight: var(--fi-weight-extrabold); }
.subtitle { margin-top: var(--fi-space-8); color: var(--fi-value-entry-note); font-size: var(--fi-font-24); font-weight: var(--fi-weight-medium); }
.faces { display: flex; align-items: center; }
.face { width: var(--fi-space-78); height: var(--fi-space-78); border-radius: var(--fi-radius-round); background: var(--fi-color-page); border: var(--fi-space-4) solid var(--fi-color-surface); overflow: hidden; box-shadow: var(--fi-shadow-card); }
.face + .face { margin-left: calc(-1 * var(--fi-space-20)); }
.winner { border-color: var(--fi-value-gold); }
.arrow { width: var(--fi-space-36); height: var(--fi-space-36); }
</style>
