<template>
  <view class="game-entry" hover-class="game-pressed" @tap="emit('enter')">
    <text>龙泉在线</text>
    <text class="game-hint">横屏联机</text>
    <text>开始游戏 ›</text>
  </view>
</template>

<script setup lang="ts">
const emit = defineEmits<{ enter: [] }>()
</script>

<style scoped>
.game-entry {
  display:flex;
  align-items:center;
  gap:var(--fi-space-16);
  padding:var(--fi-space-20) var(--fi-space-28);
  border-radius:var(--fi-radius-md);
  background:var(--fi-gradient-arena);
  color:var(--fi-color-on-night);
  font-size:var(--fi-font-28);
  font-weight:var(--fi-weight-bold);
}
.game-hint { flex:1; font-size:var(--fi-font-22); font-weight:var(--fi-weight-medium); }
.game-entry text:last-child { color:var(--fi-color-lime); font-size:var(--fi-font-26); }
.game-pressed { opacity:var(--fi-opacity-pressed); }
</style>
