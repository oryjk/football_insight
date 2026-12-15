<template>
  <view v-if="visible" class="sheet-mask" :class="{ 'sheet-mask--animated': animated }" @touchmove.stop.prevent @tap="emit('close')">
    <view class="sheet-card" :class="{ 'sheet-card--animated': animated }" @tap.stop @touchmove.stop>
      <view class="section-heading">
        <view class="section-heading__copy">
          <text v-if="kicker" class="section-kicker">{{ kicker }}</text>
          <slot name="title">
            <text v-if="title" class="section-title">{{ title }}</text>
          </slot>
        </view>
        <button
          v-if="closable"
          class="sheet-shell__close"
          aria-label="关闭"
          hover-class="sheet-shell__close--pressed"
          @tap="emit('close')"
        >
          <image :src="closeIcon" class="sheet-shell__close-icon" mode="aspectFit" aria-hidden="true" />
        </button>
        <slot v-else name="meta" />
      </view>
      <slot />
    </view>
  </view>
  <FiBackIntercept :active="visible" @leave="emit('close')" />
</template>

<script setup lang="ts">
import FiBackIntercept from '../../../components/FiBackIntercept.vue'
import closeIcon from '../../../static/home/sheet-close.svg'

withDefaults(
  defineProps<{
    kicker?: string
    title?: string
    closable?: boolean
    animated?: boolean
    visible?: boolean
  }>(),
  { kicker: '', title: '', closable: true, animated: false, visible: true },
)

const emit = defineEmits<{
  (e: 'close'): void
}>()
</script>

<style scoped lang="css">
.sheet-mask {
  position: fixed;
  inset: 0;
  bottom: var(--window-bottom, 0px);
  z-index: 40;
  background: rgba(var(--fi-primitive-ink-rgb), 0.36);
  backdrop-filter: blur(8rpx);
  display: flex;
  align-items: flex-end;
}

.sheet-mask--animated {
  animation: sheet-shell-mask-fade 220ms ease-out both;
}

.sheet-card {
  width: 100%;
  max-height: 78vh;
  border-radius: var(--fi-radius-md) var(--fi-radius-md) 0 0;
  background: rgba(255, 255, 255, 0.98);
  padding: var(--fi-space-28) var(--fi-space-24) var(--fi-space-40);
  box-shadow: 0 -24rpx 56rpx rgba(12, 14, 20, 0.12);
  overflow-y: auto;
}

.sheet-card--animated {
  animation: sheet-shell-card-enter 280ms cubic-bezier(0.2, 0.9, 0.22, 1) both;
}

.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-12);
}

.section-heading__copy {
  display: grid;
  gap: var(--fi-space-8);
  min-width: 0;
}

.section-kicker {
  display: block;
  margin: 0;
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-22);
  font-weight: 700;
  letter-spacing: 3rpx;
}

.section-title {
  display: block;
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-44);
  line-height: 1.16;
  font-weight: 800;
}

.sheet-shell__close {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  width: 64rpx;
  height: 64rpx;
  margin: 0 0 0 auto;
  padding: 0;
  border-radius: var(--fi-radius-round);
  background: var(--fi-component-close-bg);
  line-height: 1;
}

.sheet-shell__close::after {
  border: 0;
}

.sheet-shell__close--pressed {
  background: rgba(var(--fi-primitive-ink-rgb), 0.1);
}

.sheet-shell__close-icon {
  width: 32rpx;
  height: 32rpx;
}

@keyframes sheet-shell-mask-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes sheet-shell-card-enter {
  from {
    opacity: 0;
    transform: translateY(32rpx) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>
