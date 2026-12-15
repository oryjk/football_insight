<template>
  <view v-if="matches.length">
    <FiSectionHeading title="本轮战报" align="center">
      <template #meta>
        <button v-if="matches.length > 3" class="more" @tap="expanded=!expanded">{{ expanded ? '收起' : '全部 '+matches.length+' 场 ›' }}</button>
      </template>
    </FiSectionHeading>
    <view v-for="m in rows" :key="m.match_id" class="game" role="button" @tap="emit('stats',m)">
      <text class="home">{{ m.home_team_name }}</text>
      <image class="badge" :src="logos[m.home_team_name] || ''" mode="aspectFit" />
      <view class="score" :class="{live:m.status==='live'}">{{ m.home_score }} : {{ m.away_score }}</view>
      <image class="badge" :src="logos[m.away_team_name] || ''" mode="aspectFit" />
      <text class="away">{{ m.away_team_name }}</text>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import type { HomePulseLeadMatch } from '../helpers'
const props = defineProps<{ matches:HomePulseLeadMatch[]; logos:Record<string,string> }>()
const emit = defineEmits<{ (event:'stats',match:HomePulseLeadMatch):void }>()
const expanded = ref(false)
const rows = computed(() => expanded.value ? props.matches : props.matches.slice(0,3))
</script>
<style scoped>
.game { display:flex; align-items:center; margin-top:var(--fi-space-28); gap:var(--fi-space-12); font-size:var(--fi-font-26); font-weight:var(--fi-weight-bold); }
.badge { width:var(--fi-space-48); height:var(--fi-space-48); }
.home,.away { flex:1; }
.home { text-align:right; }
.score { min-width:var(--fi-space-100); text-align:center; font-size:var(--fi-font-36); font-weight:var(--fi-weight-black); font-style:italic; }
.live { color:var(--fi-color-pitch); }
.more { color:var(--fi-color-text-secondary); font-size:var(--fi-font-24); }
</style>
