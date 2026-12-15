<template>
  <text v-if="badge" class="pos" :class="'pos--' + badge.zone">{{ badge.code }}</text>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import type { DirectorPosition } from '../../../types/director'
import { resolvePesPositionBadge } from '../../../utils/positionBadge'
const props = defineProps<{ position: DirectorPosition | null }>()
const badge = computed(() => props.position ? resolvePesPositionBadge(props.position) : null)
</script>
<style scoped>
.pos { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-width: 66rpx; height: var(--fi-space-32); padding: 0 var(--fi-space-8); border-radius: var(--fi-radius-2xs); background: var(--fi-pos-bg); font-size: var(--fi-font-20); font-weight: var(--fi-weight-extrabold); line-height: var(--fi-leading-none); letter-spacing: 1rpx; }
.pos--gk { color: var(--fi-pos-gk); }
.pos--df { color: var(--fi-pos-df); }
.pos--mf { color: var(--fi-pos-mf); }
.pos--fw { color: var(--fi-pos-fw); }
</style>
