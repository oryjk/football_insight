<template>
  <!-- #ifdef MP-WEIXIN -->
  <view v-if="failed" class="retry">
    <text>龙泉在线加载失败，请检查网络连接</text>
    <button @tap="loadTarget">重新加载</button>
  </view>
  <view v-else-if="!targetUrl" class="retry">正在进入龙泉在线…</view>
  <web-view v-else :src="targetUrl" @error="failed = true" />
  <!-- #endif -->
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createWebViewCode } from '../../api/auth'
import { getAccessToken } from '../../utils/authStorage'
import { resolveLongquanUrl } from './longquanHelpers'

const gameUrl = import.meta.env.DEV ? 'http://172.16.60.233:8787/' : 'https://match.oryjk.cn/gta-lq/'
const failed = ref(false)
const targetUrl = ref('')
async function loadTarget() {
  failed.value = false
  targetUrl.value = ''
  targetUrl.value = await resolveLongquanUrl(gameUrl, Boolean(getAccessToken()), createWebViewCode)
}
onLoad(() => { void loadTarget() })
</script>

<style scoped>
.retry {
  display:flex;
  flex-direction:column;
  align-items:center;
  padding:var(--fi-space-48);
  gap:var(--fi-space-24);
  color:var(--fi-color-text-primary);
  font-size:var(--fi-font-28);
}
.retry button { color:var(--fi-color-primary-deep); font-size:var(--fi-font-28); }
</style>
