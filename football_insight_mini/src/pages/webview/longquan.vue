<template>
  <!-- #ifdef MP-WEIXIN -->
  <view v-if="failed" class="retry">
    <text>龙泉在线加载失败，请检查网络连接</text>
    <button @tap="loadTarget">重新加载</button>
  </view>
  <web-view v-if="targetUrl && !failed" :src="targetUrl" @error="failed = true" />
  <!-- #endif -->
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createWebViewCode } from '../../api/auth'
import { getAccessToken } from '../../utils/authStorage'
import { useMiniReviewStatus } from '../../stores/miniReview'
import { buildLongquanUrl, resolveLongquanUrl } from './longquanHelpers'

const miniReview = useMiniReviewStatus()
const gameUrl = import.meta.env.DEV ? 'http://172.16.60.233:8787/' : 'https://match.oryjk.cn/gta-lq/'
const failed = ref(false)
const targetUrl = ref('')

function isGameEntryAllowed(): boolean {
  return !miniReview.shouldRestrictFeatures.value && (Boolean(import.meta.env.DEV) || miniReview.available.value)
}

async function loadTarget() {
  if (!miniReview.ready.value) await miniReview.ensureMiniReviewReady()
  if (!isGameEntryAllowed()) return
  failed.value = false
  targetUrl.value = ''
  targetUrl.value = await resolveLongquanUrl(gameUrl, Boolean(getAccessToken()), createWebViewCode)
}
onLoad((query) => {
  const rawTicket = typeof query?.ticket === 'string' ? query.ticket : ''
  if (miniReview.ready.value) {
    if (!isGameEntryAllowed()) return
    if (rawTicket) {
      let ticket = rawTicket
      try {
        ticket = decodeURIComponent(rawTicket)
      } catch {
        // keep raw ticket
      }
      targetUrl.value = buildLongquanUrl(gameUrl, ticket)
      return
    }
    if (query?.guest === '1') {
      targetUrl.value = buildLongquanUrl(gameUrl)
      return
    }
  }
  void loadTarget()
})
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
