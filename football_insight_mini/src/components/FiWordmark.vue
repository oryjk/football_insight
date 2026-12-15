<template>
  <view class="wordmark">
    <text>足球洞察</text>
    <view class="slashes" aria-hidden="true" />
  </view>
</template>

<style scoped>
.wordmark {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
  color: var(--fi-color-on-night);
  font-size: var(--fi-font-36);
  font-weight: var(--fi-weight-black);
  line-height: var(--fi-leading-snug);
  transform: var(--fi-component-sport-tilt);
  padding-right: var(--fi-space-40);
}
.slashes {
  width: var(--fi-space-10);
  height: var(--fi-space-28);
  background: var(--fi-color-lime);
  margin-left: var(--fi-space-20);
  box-shadow: var(--fi-component-brand-stripes);
  transform: skewX(-16deg);
}
</style>
