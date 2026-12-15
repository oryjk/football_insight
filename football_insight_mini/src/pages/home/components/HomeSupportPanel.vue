<template>
  <view class="arena">
    <image class="stadium" :src="background || stadium" mode="scaleToFill" />
    <view class="top">
      <text class="label">{{ offSeason ? season + ' 中超 · 赛季回顾' : '主队赛况' }}</text>
      <button class="support-home-panel__switch" :disabled="busy" @tap="emit('select-team')">
        <image class="swap" :src="switchIcon" mode="aspectFit" />{{ profile?.favorite_team ? '切换主队' : '选择主队' }}
      </button>
    </view>
    <view v-if="loading && !profile" class="notice">正在加载主队…</view>
    <view v-else-if="offSeason && standing" class="summary" role="button" @tap="emit('report')">
      <view class="line">
        <view class="side"><HomeSportNumber :value="standing.rank_no" accent /><text>联赛排名</text></view>
        <view class="side">
          <image class="crest" :src="standing.avatar_storage_url || ''" mode="aspectFit" />
          <text class="name">{{ standing.team_name }}</text>
        </view>
        <view class="side"><HomeSportNumber :value="standing.points" /><text>赛季积分</text></view>
      </view>
      <view class="link"><text class="number">{{ standing.wins }}</text>胜　<text class="number">{{ standing.draws }}</text>平　<text class="number">{{ standing.losses }}</text>负<text class="action">赛季报告 ›</text></view>
    </view>
    <view v-else-if="match && (match.status === 'live' || !next)" class="game" role="button" @tap="emit('stats',match)">
      <text>中超 · 第 {{ match.round_number }} 轮　{{ match.match_date.slice(5).replace('-', '/') }}</text>
      <view class="line">
        <view class="side">
          <image class="crest" :src="homeLogo" mode="aspectFit" />
          <text class="name"><text v-if="match.home_team_name===teamName" class="star">★ </text>{{ match.home_team_name }}</text>
        </view>
        <view class="side">
          <view class="score"><HomeSportNumber :value="Number(match.home_score) || 0" /><view class="colon" /><HomeSportNumber :value="Number(match.away_score) || 0" /></view>
          <text>{{ match.status==='live' ? '进行中' : '已结束' }}</text>
        </view>
        <view class="side">
          <image class="crest" :src="awayLogo" mode="aspectFit" />
          <text class="name"><text v-if="match.away_team_name===teamName" class="star">★ </text>{{ match.away_team_name }}</text>
        </view>
      </view>
      <view class="link"><text class="star">▥</text>　比赛数据　›</view>
    </view>
    <view v-else-if="next" class="game" role="button" @tap="emit('open-match')">
      <text>中超 · 第 {{ next.round_number }} 轮　{{ next.match_date }} {{ next.match_time }}</text>
      <view class="line">
        <view v-for="side in sides" :key="side.team.team_id" class="side">
          <image class="crest" :src="side.team.avatar_storage_url || ''" mode="aspectFit" />
          <text class="name">{{ side.team.team_name }}</text>
          <HomeSupportVoteButton :team="side.team" v-bind="side.vote" @vote="emit('vote',$event)" />
        </view>
        <view class="versus">VS<text>{{ countdown }}</text></view>
      </view>
      <view class="link">{{ saleLabel || '赛前助力' }}<text class="action">查看对阵 ›</text></view>
    </view>
    <view v-else class="notice" role="button" @tap="emit('select-team')">
      <image v-if="standing?.avatar_storage_url" class="crest" :src="standing.avatar_storage_url" mode="aspectFit" />
      <text class="name">{{ teamName }}</text>
      <text>{{ errorMessage || (offSeason ? '等待赛季数据同步' : '等待主队赛程更新') }}</text>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import stadium from '../../../static/home/arena.webp'
import switchIcon from '../../../static/home/switch-team.svg'
import type { SupportProfile } from '../../../types/support'
import type { StandingsTableEntry } from '../../../types/insight'
import HomeSupportVoteButton from './HomeSupportVoteButton.vue'
import HomeSportNumber from './HomeSportNumber.vue'
import {
  resolveHomeSupportVoteState, resolveHomeSupportMatchCountdownClock, resolveHomeSupportMatchDaysRemaining,
  resolveHomeTicketSaleCountdownClock, resolveHomeTicketSaleDaysRemaining, type HomePulseLeadMatch,
} from '../helpers'
const props = defineProps<{
  now:number; season:number; offSeason:boolean; teamName:string; standing?:StandingsTableEntry
  match?:HomePulseLeadMatch; homeLogo:string; awayLogo:string; background?:string|null
  loading:boolean; profile:SupportProfile|null; errorMessage:string
  voteSubmittingTeamId:number|null; favoriteSubmitting:boolean; saleStartAt:string|null
}>()
const emit = defineEmits<{
  (e:'select-team'|'open-match'|'report'):void
  (e:'vote', teamId:number):void
  (e:'stats', match:HomePulseLeadMatch):void
}>()
const busy=computed(()=>props.voteSubmittingTeamId!==null||props.favoriteSubmitting)
const next=computed(()=>props.profile?.next_match ?? null)
const sides=computed(()=>{
  const m=next.value
  return m ? [m.home_team,m.away_team].map(team=>({
    team, vote:resolveHomeSupportVoteState(m,team.team_id,props.voteSubmittingTeamId,props.now,props.favoriteSubmitting),
  })) : []
})
const countdown=computed(()=>{
  const clock=resolveHomeSupportMatchCountdownClock(next.value,props.now)
  const days=resolveHomeSupportMatchDaysRemaining(next.value,props.now)
  return clock || (days ? '还有 '+days+' 天' : '比赛日')
})
const saleLabel=computed(()=>{
  const clock=resolveHomeTicketSaleCountdownClock(props.saleStartAt,props.now)
  const days=resolveHomeTicketSaleDaysRemaining(props.saleStartAt,props.now)
  return clock ? '距抢票 '+clock : days ? '距抢票 '+days+' 天' : ''
})
</script>
<style scoped>
.arena { position:relative; background:var(--fi-color-night); color:var(--fi-color-on-night); padding:var(--fi-space-12) var(--fi-space-34) var(--fi-space-72); text-align:center; font-size:var(--fi-font-24); }
.stadium { position:absolute; inset:0; width:100%; height:100%; }
.top,.line,.score,.link,.support-home-panel__switch,.side,.notice { display:flex; align-items:center; justify-content:center; position:relative; }
.top { justify-content:space-between; height:var(--fi-space-64); }
.label { transform:var(--fi-component-sport-tilt); font-size:var(--fi-font-30); font-weight:var(--fi-weight-extrabold); }
.label::before { content:''; display:inline-block; height:var(--fi-space-24); width:var(--fi-space-8); background:var(--fi-color-lime); box-shadow:var(--fi-component-brand-stripes); margin-right:var(--fi-space-44); }
.support-home-panel__switch { font-size:var(--fi-font-24); color:var(--fi-color-night-muted); gap:var(--fi-space-10); }
.swap { width:var(--fi-space-28); height:var(--fi-space-28); filter:brightness(0) invert(1); }
.summary,.game { position:relative; text-shadow:var(--fi-shadow-brand-nav-text); }
.line { margin:var(--fi-space-36) 0; }
.game .line { margin:var(--fi-space-24) 0; }
.side,.notice { flex-direction:column; gap:var(--fi-space-16); color:var(--fi-color-night-muted); }
.side { flex:1; min-width:0; }
.notice { min-height:282rpx; }
.crest { width:var(--fi-space-crest-hero); height:var(--fi-space-crest-hero); filter:drop-shadow(var(--fi-shadow-brand-nav-text)); }
.name { color:var(--fi-color-on-night); font-size:var(--fi-font-30); font-weight:var(--fi-weight-bold); white-space:nowrap; }
.summary .name { font-size:var(--fi-font-34); }
.link { margin:auto; width:fit-content; padding:var(--fi-space-14) var(--fi-space-30); background:var(--fi-color-night-glass); border-radius:var(--fi-radius-round); }
.number,.versus { font-weight:var(--fi-weight-black); font-size:var(--fi-font-32); font-style:italic; margin-right:var(--fi-space-6); }
.action { margin-left:var(--fi-space-20); padding-left:var(--fi-space-20); border-left:var(--fi-border-width) solid var(--fi-color-light-glass); font-weight:var(--fi-weight-bold); color:var(--fi-color-lime); }
.star { color:var(--fi-color-lime); }
.score { gap:var(--fi-space-16); }
.colon { width:var(--fi-space-12); height:var(--fi-space-44); border-block:var(--fi-space-12) solid var(--fi-color-lime); transform:var(--fi-component-sport-tilt); }
.versus { position:absolute; font-size:var(--fi-font-56); }
.versus text { display:block; font-size:var(--fi-font-22); color:var(--fi-color-lime); font-style:normal; }
</style>
