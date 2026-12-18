<template>
  <!-- #ifdef MP-WEIXIN -->
  <view v-if="failed" class="retry">
    <text>龙泉在线加载失败，请检查网络连接</text>
    <button @tap="failed = false">重新加载</button>
  </view>
  <web-view v-else :src="gameUrl" @error="failed = true" />
  <!-- #endif -->
</template>

<script setup lang="ts">
import { ref } from 'vue'

const gameUrl = import.meta.env.DEV ? 'http://172.16.60.233:8787/' : 'https://match.oryjk.cn/gta-lq/'
const failed = ref(false)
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
