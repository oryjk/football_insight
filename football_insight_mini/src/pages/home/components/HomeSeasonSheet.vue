<template>
  <FiBottomSheet :visible="!!mode" :title="title" fit-content height="78vh" respect-window-bottom @close="emit('close')">
    <view v-if="mode==='report' && team" class="report">
      <view class="heading">
        <image class="logo" :src="team.avatar_storage_url || ''" mode="aspectFit" />
        <text>{{ team.team_name }}</text>
        <text class="muted">{{ season }} 中超</text>
      </view>
      <view class="metrics">
        <view v-for="stat in metrics" :key="stat.label" class="metric"><text class="number">{{ stat.value }}</text>{{ stat.label }}</view>
      </view>
      <text v-if="team.points_adjustment < 0" class="muted">积分已扣除 {{ -team.points_adjustment }} 分罚分</text>
      <view class="heading">
        <text>赛季战绩</text><view class="muted">
          <text class="win">{{ team.wins }} 胜</text>　<text class="draw">{{ team.draws }} 平</text>　<text class="loss">{{ team.losses }} 负</text>
        </view>
      </view>
      <FiResultDots v-if="team.recent_form?.length" :items="buildSeasonDots(team.recent_form)" :per-row="15" />
      <button class="cta" @tap="emit('squad')">查看主队阵容</button>
    </view>
    <scroll-view v-else-if="mode==='squad'" scroll-y class="roster" @touchmove.stop>
      <text class="muted">{{ teamName }} · 按德转身价排序 {{ squad[0]?.synced_on || '' }}</text>
      <HomeSquad :players="squad" :loading="loading" @select="emit('select',$event)" />
    </scroll-view>
    <FiPlayerValueDetails v-else-if="selected" :player="selected" :players="players">
      <button class="cta" @tap="emit('squad')">查看主队阵容</button>
    </FiPlayerValueDetails>
  </FiBottomSheet>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import FiBottomSheet from '../../../components/FiBottomSheet.vue'
import FiPlayerValueDetails from '../../../components/FiPlayerValueDetails.vue'
import FiResultDots from '../../../components/FiResultDots.vue'
import { buildSeasonDots } from '../../../utils/resultDots'
import type { StandingsTableEntry } from '../../../types/insight'
import type { PlayerValue } from '../../../types/playerValue'
import HomeSquad from './HomeSquad.vue'
const props = defineProps<{
  mode:'report'|'squad'|'player'|null; team?:StandingsTableEntry; teamName:string; season:number
  selected:PlayerValue|null; players:PlayerValue[]; squad:PlayerValue[]; loading:boolean
}>()
const emit = defineEmits<{ (event:'close'|'squad'):void; (event:'select', player:PlayerValue):void }>()
const title = computed(() => props.mode==='report' ? '赛季报告' : props.mode==='squad' ? '主队阵容盘点' : '球员身价')
const metrics = computed(() => props.team ? [
  {label:'联赛排名',value:props.team.rank_no}, {label:'积分',value:props.team.points},
  {label:'进球',value:props.team.goals_for}, {label:'失球',value:props.team.goals_against},
] : [])
</script>
<style scoped>
.report { display:grid; gap:var(--fi-space-28); }
.heading,.metrics { display:flex; align-items:center; gap:var(--fi-space-12); font-size:var(--fi-font-30); font-weight:var(--fi-weight-bold); }
.logo { height:var(--fi-space-56); width:var(--fi-space-56); }
.muted { color:var(--fi-color-text-muted); font-size:var(--fi-font-24); font-weight:var(--fi-weight-medium); }
.heading .muted { margin-left:auto; }
.win::before,.draw::before,.loss::before { content:''; display:inline-block; width:var(--fi-space-12); height:var(--fi-space-12); border-radius:var(--fi-radius-round); margin-right:var(--fi-space-6); }
.win::before { background:var(--fi-color-result-win); }
.draw::before { background:var(--fi-color-result-draw); }
.loss::before { background:var(--fi-color-result-loss); }
.metrics { background:var(--fi-gradient-arena); color:var(--fi-color-night-muted); border-radius:var(--fi-radius-md); padding:var(--fi-space-28) 0; }
.metric { flex:1; text-align:center; font-size:var(--fi-font-24); }
.number { display:block; color:var(--fi-color-lime); font-size:var(--fi-font-48); font-style:italic; font-weight:var(--fi-weight-black); }
.cta { background:var(--fi-gradient-sprint); color:var(--fi-color-night); font-weight:var(--fi-weight-bold); padding:var(--fi-space-24); border-radius:var(--fi-radius-round); width:100%; font-size:var(--fi-font-30); }
.roster { height:56vh; }
</style>
