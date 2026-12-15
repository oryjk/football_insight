<template>
  <view class="digits" :aria-label="String(value)">
    <view v-if="value < 0" class="minus" />
    <view v-for="(digit,i) in String(Math.abs(value)).split('')" :key="i" class="digit">
      <image :src="accent ? rank : score" mode="scaleToFill" :style="{ left: '-' + digit + '00%' }" />
    </view>
  </view>
</template>
<script setup lang="ts">
import score from '../../../static/home/score.svg'
import rank from '../../../static/home/rank.svg'
defineProps<{ value:number; accent?:boolean }>()
</script>
<style scoped>
.digits { display:flex; justify-content:center; gap:var(--fi-space-3); transform:var(--fi-component-sport-tilt); filter:drop-shadow(var(--fi-shadow-brand-nav-text)); }
.digit { position:relative; width:var(--fi-space-56); height:var(--fi-space-84); overflow:hidden; }
.minus { align-self:center; width:var(--fi-space-28); height:var(--fi-space-12); background:currentColor; }
.digit image { max-width:none; position:absolute; width:1000%; height:100%; top:0; }
</style>
