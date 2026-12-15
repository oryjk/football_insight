<template>
  <page-meta :page-style="navigationPageStyle + (visible ? 'overflow: hidden;' : '')" />
  <FiSecondaryNav :shareable="false" @back="back" />
  <view class="quiz">
    <view v-if="loading" class="note">正在准备球员名单…</view>
    <view v-else-if="error" class="note">
      {{ error }}
      <button v-if="incoming" class="secondary" @tap="load(incoming)">重新读取挑战</button>
      <button class="primary" @tap="load('')">重新开局</button>
    </view>
    <template v-else-if="!round">
      <view class="hero">
        <text class="kicker">足球洞察　/　懂球挑战</text>
        <text class="headline">谁的身价更高？</text>
        <view class="duo">
          <view v-for="p in sample" :key="p.player_id" class="sample">
            <view class="portrait"><FiAvatar :src="p.avatar_url" :name="p.player_name" :size="240" /></view>
            <text>{{ p.player_name }}</text>
          </view>
          <text class="vs">VS</text>
        </view>
      </view>
      <button class="primary" @tap="start('league')">中超大乱斗　·　随机开局</button>
      <view class="two">
        <button class="secondary" @tap="start('domestic')">本土挑战</button>
        <button class="secondary" @tap="start('foreign')">外援挑战</button>
      </view>
      <view class="team">
        <picker :range="teams" range-key="team_name" :value="teamIndex" @change="chooseTeam">
          <view class="pick">{{ teams[teamIndex]?.team_name }} ﹀</view>
        </picker>
        <button class="secondary" @tap="start('club')">主队挑战 ›</button>
      </view>
      <view class="note">每局最多 10 题，球员不重复，同价不出题。答完可分享给好友，比比谁猜得准。</view>
    </template>
    <template v-else-if="pair">
      <view class="top"><text>{{ modeTitle }}</text><text>第 {{ index+1 }} / {{ round.pairs.length }} 题</text></view>
      <view class="steps">
        <view v-for="(item,i) in round.pairs" :key="i" class="step"
          :class="i < answers.length ? (answers[i]===correctIndex(item)?'right':'wrong') : i===index?'active':''" />
      </view>
      <view class="title">谁的身价更高？</view>
      <view class="note">{{ friend===null ? '点球员揭晓身价' : '好友答对 '+friend+' 题，来比一比' }}</view>
      <view class="duo">
        <button v-for="(p,i) in pair" :key="p.player_id" class="option"
          :class="{winner:locked && i===correctIndex(pair)}" :disabled="locked" @tap="answer(i)">
          <view class="portrait"><FiAvatar :src="p.avatar_url" :name="p.player_name" :size="240" /></view>
          <text class="name">{{ p.player_name }}</text><text class="club">{{ p.team_name }}</text>
          <text class="value">{{ locked ? formatValue(p.market_value_eur)+' 万欧' : '选他' }}</text>
          <text v-if="answers[index]===i" class="flag">我选的</text>
        </button>
        <text class="vs">VS</text>
      </view>
      <template v-if="locked">
        <view class="feedback">{{ answers[index]===correctIndex(pair)?'猜对了！':'这题猜错了' }}　·　相差 {{ gap }} 万欧</view>
        <button class="primary" @tap="advance">{{ index+1===round.pairs.length?'查看成绩':'下一题' }}</button>
      </template>
      <view class="note">德转估值{{ syncDate?' · '+syncDate+' 同步':'' }}，仅供参考</view>
    </template>
    <template v-else>
      <view class="hero">
        <text class="kicker">{{ modeTitle }}　/　挑战成绩</text>
        <text class="score">{{ result.score }} / {{ round.pairs.length }}</text>
        <text class="headline">{{ verdict }}</text>
        <text class="club">最长连对 {{ result.longest }} 题{{ friend===null?'':'　·　好友答对 '+friend+' 题' }}</text>
      </view>
      <button class="primary" @tap="openShare">分享成绩　·　挑战好友</button>
      <view class="two">
        <button class="secondary" @tap="load('')">换一局</button>
        <button class="secondary" @tap="openPlayerValues">看身价榜</button>
      </view>
      <view class="top"><text>答题复盘</text><text>万欧</text></view>
      <view v-for="(item,i) in round.pairs" :key="i" class="review">
        <text :class="correctIndex(item)===answers[i]?'hit':'miss'">{{ correctIndex(item)===answers[i]?'✓':'×' }}</text>
        <text v-for="(p,j) in item" :key="p.player_id" class="review-player" :class="{higher:j===correctIndex(item)}">{{ p.player_name }} {{ formatValue(p.market_value_eur) }}</text>
      </view>
    </template>
  </view>
  <FiBottomSheet v-model:visible="visible" title="分享我的挑战" height="90vh" fit-content>
    <swiper class="preview" :current="style" circular @change="select($event.detail.current)">
      <swiper-item v-for="(preset,i) in presets" :key="preset.name">
        <image v-if="i===style && current" :src="current" mode="aspectFit" class="image" show-menu-by-longpress @tap="preview" />
        <view v-else class="waiting">
          <text>{{ busy || i!==style?'正在生成「'+preset.name+'」…':message }}</text>
          <button v-if="!busy && i===style" class="secondary" @tap="generate">重新生成</button>
        </view>
      </swiper-item>
    </swiper>
    <view class="themes">
      <button aria-label="上一个样式" @tap="select((style+presets.length-1)%presets.length)">‹</button>
      <text>{{ presets[style].name }}　{{ style+1 }} / {{ presets.length }}</text>
      <button aria-label="下一个样式" @tap="select((style+1)%presets.length)">›</button>
    </view>
    <view class="caption">同题挑战 30 天内有效 · 轻触海报查看大图</view>
    <template #footer>
      <view class="actions">
        <!-- #ifdef MP-WEIXIN -->
        <button class="primary" open-type="share" :disabled="!code">发微信卡片</button>
        <button class="secondary" :disabled="!current" @tap="sendImage">发海报原图</button>
        <button class="secondary" :disabled="!current" @tap="save">保存到相册</button>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <button class="primary" :disabled="!current" @tap="preview">查看原图，长按保存</button>
        <!-- #endif -->
      </view>
    </template>
  </FiBottomSheet>
  <canvas class="canvas" canvas-id="challenge-card" :style="{width:'750px',height:'600px'}" />
  <canvas class="canvas" canvas-id="challenge-poster" :style="{width:'750px',height:'1120px'}" />
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { onLoad, onShareAppMessage, onUnload } from '@dcloudio/uni-app'
import FiSecondaryNav from '../../components/FiSecondaryNav.vue'
import FiBottomSheet from '../../components/FiBottomSheet.vue'
import FiAvatar from '../../components/FiAvatar.vue'
import { useNavigationLayout } from '../../composables/useNavigationLayout'
import { goBackFromSecondaryPage } from '../../utils/secondaryNavigation'
import { getPlayerValues } from '../../api/playerValues'
import { loadChallenge } from '../../api/valueChallenge'
import { formatValue,openPlayerValues } from '../../utils/playerValues'
import { extractApiErrorMessage } from '../../utils/apiError'
import type { PlayerValue } from '../../types/playerValue'
import type { ChallengeMode,Round } from '../../types/valueChallenge'
import { labels,makeRound,correctIndex,parseCode,stats,sharePath,submission } from './helpers'
import { presets } from './poster'
import { useChallengeShare } from './useChallengeShare'

const { navigationPageStyle }=useNavigationLayout()
const {visible,busy,message,code,style,current,cover,open,generate,select,preview,sendImage,save,clear}=useChallengeShare()
const pool=shallowRef<PlayerValue[]>([]), round=shallowRef<Round|null>(null)
const answers=ref<number[]>([]),index=ref(0),teamId=ref(77680)
const friend=ref<number|null>(null),incoming=ref(''),loading=ref(true),error=ref('')
const sample=shallowRef<PlayerValue[]>([])
const teams=computed(()=>Array.from(new Map(pool.value.map(p=>[p.team_id,p])).values()))
const teamIndex=computed(()=>Math.max(0,teams.value.findIndex(p=>p.team_id===teamId.value)))
const pair=computed(()=>round.value?.pairs[index.value])
const locked=computed(()=>answers.value.length>index.value)
const modeTitle=computed(()=>round.value?.mode==='club'?round.value.pairs[0][0].team_name+'挑战':labels[round.value?.mode??'league'])
const result=computed(()=>round.value?stats(round.value,answers.value):{score:0,longest:0})
const gap=computed(()=>pair.value?formatValue(Math.abs(pair.value[0].market_value_eur-pair.value[1].market_value_eur)):'')
const syncDate=computed(()=>pair.value?.[0].synced_on===pair.value?.[1].synced_on?pair.value?.[0].synced_on:'')
const verdict=computed(()=>{
  if(friend.value===null)return result.value.score===round.value?.pairs.length?'全对，漂亮！':'你能赢我吗？'
  return result.value.score===friend.value?'打成平手！':result.value.score>friend.value?'这轮你赢了！':'好友赢了这轮'
})
let revision=0
function back(){goBackFromSecondaryPage()}
function chooseTeam(event:{detail:{value:string|number}}){teamId.value=teams.value[Number(event.detail.value)].team_id}
function start(mode:ChallengeMode){
  const game=makeRound(pool.value,mode,teams.value[teamIndex.value]?.team_id)
  if(!game.pairs.length){uni.showToast({title:'当前没有可对比的球员',icon:'none'});return}
  round.value=game
}
function answer(i:number){if(pair.value&&!locked.value)answers.value.push(i)}
function advance(){if(pair.value&&locked.value)index.value++}
function openShare(){
  if(!round.value||pair.value)return
  open({...round.value,...result.value},submission(round.value,answers.value,incoming.value))
}
async function load(source:string|null){
  const n=++revision
  clear()
  error.value='';incoming.value=source||'';loading.value=true;round.value=null
  index.value=0;answers.value=[];friend.value=null
  try {
    if(source===null){error.value='挑战链接无效';return}
    if(source){
      const shared=await loadChallenge(source)
      if(n!==revision)return
      friend.value=shared.score;round.value=shared
      if(shared.mode==='club')teamId.value=shared.pairs[0][0].team_id
    } else {
      const players=await getPlayerValues()
      if(n!==revision)return
      pool.value=players
      sample.value=makeRound(players,'league',0).pairs[0]??[]
      if(!sample.value.length)error.value='身价数据不足，请稍后再试'
    }
  }catch(e){if(n===revision)error.value=extractApiErrorMessage(e,'挑战读取失败，请稍后重试')}
  finally{if(n===revision)loading.value=false}
}
onLoad(query=>{
  if(Number(query?.team)>0)teamId.value=Number(query?.team)
  void load(parseCode(query??{}))
})
onUnload(()=>{revision++})
onShareAppMessage(()=>({
  title:code.value&&round.value?modeTitle.value+'，我猜对了 '+result.value.score+'/'+round.value.pairs.length+'，你能赢我吗？':'中超身价挑战，谁的身价更高？',
  path:sharePath(code.value||incoming.value),
  ...(cover.value?{imageUrl:cover.value}:{})
}))
</script>
<style scoped src="./challenge.css"></style>
