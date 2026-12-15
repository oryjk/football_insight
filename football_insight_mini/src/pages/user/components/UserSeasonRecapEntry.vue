<template>
  <button class="recap-entry" hover-class="recap-entry--pressed" @tap="emit('open')">
    <view class="recap-entry__copy">
      <text class="recap-entry__title">我的赛季总结</text>
      <text class="recap-entry__caption">把为蓉城走过的里程，做成一张海报</text>
    </view>
    <image :src="chevronIcon" class="recap-entry__arrow" mode="aspectFit" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import chevronIcon from '../../../static/rankings/chevron-right.svg'

const emit = defineEmits<{ (event: 'open'): void }>()
</script>

<style scoped>
.recap-entry {
  width: 100%;
  margin: 0;
  padding: var(--fi-space-24);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-16);
  box-sizing: border-box;
  text-align: left;
  border: 0;
  border-radius: var(--fi-component-panel-radius);
  background: var(--fi-gradient-arena);
  box-shadow: var(--fi-shadow-card);
  line-height: var(--fi-leading-normal);
}
.recap-entry::after { border: 0; }
.recap-entry--pressed { opacity: var(--fi-opacity-pressed); }
.recap-entry__copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--fi-space-8);
}
.recap-entry__title {
  transform: var(--fi-component-sport-tilt);
  color: var(--fi-color-lime);
  font-size: var(--fi-font-36);
  font-weight: var(--fi-weight-black);
}
.recap-entry__caption {
  color: var(--fi-color-night-muted);
  font-size: var(--fi-font-24);
}
.recap-entry__arrow {
  border-radius: var(--fi-radius-round);
  background: var(--fi-color-lime);
  display: block;
  flex-shrink: 0;
  width: var(--fi-space-36);
  height: var(--fi-space-36);
}
</style>
