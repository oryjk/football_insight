<template>
  <view class="fan-tools">
    <view v-for="item in items" :key="item.key" class="tool" :class="'tool--'+item.key" role="button" hover-class="pressed" @tap="emit('open',item.key)">
      <image class="icon" :src="item.icon" mode="aspectFit" />
      <text>{{ item.key === 'transfer' ? transferLabel : item.label }}</text>
    </view>
  </view>
</template>
<script setup lang="ts">
import tactics from '../static/home/tactic.svg'
import shirt from '../static/home/kit.svg'
import contract from '../static/home/contract.svg'
const items = [
  { key:'tactics', label:'排阵容', icon:tactics },
  { key:'transfer', label:'球员点赞', icon:shirt },
  { key:'director', label:'我来当总监', icon:contract },
] as const
withDefaults(defineProps<{ transferLabel?: string }>(), { transferLabel:'球员点赞' })
const emit = defineEmits<{ (e:'open', key:typeof items[number]['key']):void }>()
</script>
<style scoped>
.fan-tools { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:var(--fi-space-16); }
.tool { padding:var(--fi-space-16) 0 var(--fi-space-20); text-align:center; border-radius:var(--fi-radius-md); font-size:var(--fi-font-26); font-weight:var(--fi-weight-bold); background:var(--fi-component-tool-tactics); color:var(--fi-color-text-strong); }
.icon { display:block; margin:0 auto var(--fi-space-8); width:80%; height:var(--fi-space-100); }
.tool--transfer { background:var(--fi-component-tool-transfer); }
.tool--director { background:var(--fi-component-tool-director); }
.pressed { opacity:var(--fi-opacity-pressed); }
</style>
