<template>
  <view class="skeleton">
    <view class="hero" />
    <view v-for="i in 3" :key="i" class="line" />
    <view class="banner" />
  </view>
</template>
<style scoped>
.skeleton { background:var(--fi-color-surface); min-height:100vh; }
.hero { height:432rpx; background:var(--fi-gradient-arena); }
.line,.banner { margin:var(--fi-space-32); height:var(--fi-space-32); background:var(--fi-color-page); border-radius:var(--fi-radius-md); }
.line:nth-child(2) { width:40%; }
.banner { height:184rpx; }
</style>
