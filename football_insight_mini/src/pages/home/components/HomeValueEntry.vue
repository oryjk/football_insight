<template>
  <view>
    <view class="value-entry" role="button" aria-label="中超球员身价榜" hover-class="pressed" @tap="emit('open')">
      <view class="copy">
        <view class="title">中超球员身价榜<text class="arrow">›</text></view>
        <view v-if="leader" class="lead">
          <text class="price">{{ formatValue(leader.market_value_eur) }}</text>万欧
          <text class="player">{{ caption }}</text>
        </view>
        <text v-else class="player">查看全联赛排名</text>
      </view>
      <view class="art" aria-hidden="true">
        <image :src="jiang" mode="widthFix" /><image :src="zhang" mode="widthFix" /><image :src="crysan" mode="widthFix" />
      </view>
    </view>
    <button class="challenge" @tap="openChallenge"><text>懂球挑战　·　猜身价</text><text>随机对决 ›</text></button>
  </view>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import crysan from '../../../static/home/crysan.png'
import zhang from '../../../static/home/zhang.png'
import jiang from '../../../static/home/jiang.png'
import type { PlayerValue } from '../../../types/playerValue'
import { formatValue, previewLabel } from '../../../utils/playerValues'
const props = defineProps<{ players: PlayerValue[]; teamId: number }>()
function openChallenge() {
  uni.navigateTo({ url: '/pages/value-challenge/index?team=' + props.teamId })
}
const leader = computed(() => props.players[0])
const caption = computed(() => previewLabel(props.players))
const emit = defineEmits<{ (e:'open'):void }>()
</script>
<style scoped>
.challenge { display:flex; justify-content:space-between; align-items:center; margin-top:var(--fi-space-12); border-radius:var(--fi-radius-md); padding:var(--fi-space-20) var(--fi-space-28); background:var(--fi-gradient-arena); color:var(--fi-color-on-night); font-size:var(--fi-font-26); font-weight:var(--fi-weight-bold); line-height:var(--fi-leading-normal); }
.challenge text:last-child { color:var(--fi-color-lime); }

.value-entry { position:relative; overflow:hidden; display:flex; align-items:center; height:184rpx; padding:0 var(--fi-space-28); border-radius:var(--fi-radius-lg); background:var(--fi-gradient-sprint); color:var(--fi-color-night); }
.value-entry::before { content:''; position:absolute; inset:0; background:var(--fi-component-value-speed); }
.copy { width:52%; position:relative; z-index:1; }
.title,.lead { display:flex; align-items:center; gap:var(--fi-space-8); }
.title { white-space:nowrap; transform:var(--fi-component-sport-tilt); font-size:var(--fi-font-34); font-weight:var(--fi-weight-black); }
.arrow { width:var(--fi-space-30); height:var(--fi-space-30); background:var(--fi-color-night); border-radius:var(--fi-radius-round); text-align:center; color:var(--fi-color-lime); line-height:var(--fi-leading-none); font-size:var(--fi-font-28); }
.lead,.player { font-size:var(--fi-font-22); }
.lead { margin-top:var(--fi-space-12); align-items:baseline; white-space:nowrap; }
.price { font-size:var(--fi-font-50); font-style:italic; font-weight:var(--fi-weight-black); line-height:var(--fi-leading-none); }
.player { min-width:0; overflow:hidden; text-overflow:ellipsis; }
.art { position:absolute; right:0; width:51%; height:100%; }
.art image { position:absolute; bottom:-4%; width:48%; }
.art image:first-child { left:0; }
.art image:nth-child(2) { right:-2%; }
.art image:last-child { left:22%; width:54%; }
.pressed { opacity:var(--fi-opacity-pressed); }
</style>
