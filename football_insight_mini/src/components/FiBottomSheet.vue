<template>
  <view
    v-if="rendered"
    class="fi-sheet-mask"
    :class="{ 'fi-sheet-mask--closing': closing }"
    :style="maskStyle"
    @touchmove.stop.prevent
    @tap="handleMaskTap"
  >
    <view
      class="fi-sheet-card"
      :class="{ 'fi-sheet-card--closing': closing }"
      :style="cardStyle"
      @touchmove.stop
      @tap.stop
    >
      <view class="fi-sheet-card__handle"></view>

      <view v-if="title || eyebrow" class="fi-sheet-card__header">
        <view class="fi-sheet-card__heading">
          <text v-if="eyebrow" class="fi-sheet-card__eyebrow">{{ eyebrow }}</text>
          <text v-if="title" class="fi-sheet-card__title">{{ title }}</text>
        </view>
        <button class="fi-sheet-card__close" @tap="handleClose">✕</button>
      </view>

      <view
        v-if="fitContent"
        class="fi-sheet-card__body fi-sheet-card__body--fit-content"
        @touchmove.stop
      >
        <slot></slot>
      </view>
      <scroll-view v-else scroll-y class="fi-sheet-card__body" @touchmove.stop>
        <slot></slot>
      </scroll-view>

      <view
        v-if="hasFooter"
        class="fi-sheet-card__footer"
        :class="{ 'fi-sheet-card__footer--compact': compactFooter }"
      >
        <slot name="footer"></slot>
      </view>
    </view>
    <FiBackIntercept :active="visible" @leave="handleClose" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref, useSlots, watch } from 'vue'
import FiBackIntercept from './FiBackIntercept.vue'

interface Props {
  visible: boolean
  title?: string
  eyebrow?: string
  height?: string
  closeOnMask?: boolean
  compactFooter?: boolean
  fitContent?: boolean
  zIndex?: number
  respectWindowBottom?: boolean
  /** 键盘高度（px）。内容含输入框时由父组件根据输入框事件传入，遮罩底边抬到键盘上沿 */
  keyboardHeight?: number
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  eyebrow: '',
  height: '88vh',
  closeOnMask: true,
  compactFooter: false,
  fitContent: false,
  zIndex: 40,
  respectWindowBottom: false,
  keyboardHeight: 0,
})

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'close'): void
}>()

const slots = useSlots()
const hasFooter = computed(() => !!slots.footer)
const maskStyle = computed(() => ({
  zIndex: props.zIndex,
  bottom: props.keyboardHeight > 0
    ? `${props.keyboardHeight}px`
    : (props.respectWindowBottom ? 'var(--window-bottom, 0px)' : undefined),
}))
const cardStyle = computed(() => ({
  '--fi-sheet-height': props.height,
  height: props.fitContent ? 'auto' : props.height,
  maxHeight: props.height,
}))
const rendered = ref(props.visible)
const closing = ref(false)
let closeTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => props.visible,
  (visible) => {
    if (closeTimer) {
      clearTimeout(closeTimer)
      closeTimer = null
    }

    if (visible) {
      rendered.value = true
      closing.value = false
      return
    }

    if (!rendered.value) return
    closing.value = true
    closeTimer = setTimeout(() => {
      rendered.value = false
      closing.value = false
      closeTimer = null
    }, 220)
  },
)

function handleClose() {
  emit('update:visible', false)
  emit('close')
}

function handleMaskTap() {
  if (props.closeOnMask) {
    handleClose()
  }
}
</script>

<style scoped>
.fi-sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: var(--fi-color-overlay);
  backdrop-filter: blur(8rpx);
  display: flex;
  align-items: flex-end;
  animation: fi-overlay-fade-in 180ms ease both;
  transition: bottom 200ms ease;
}

.fi-sheet-mask--closing {
  animation: fi-overlay-fade-out 220ms ease both;
}

.fi-sheet-card {
  position: relative;
  width: 100%;
  height: var(--fi-sheet-height);
  max-height: var(--fi-sheet-height);
  display: flex;
  flex-direction: column;
  border-radius: var(--fi-radius-md) var(--fi-radius-md) 0 0;
  background: var(--fi-color-surface);
  border-top: var(--fi-border-divider);
  box-shadow: var(--fi-shadow-floating);
  animation: fi-sheet-up 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
  overflow: hidden;
}

.fi-sheet-card--closing {
  animation: fi-sheet-down 220ms cubic-bezier(0.4, 0, 1, 1) both;
}

.fi-sheet-card__handle {
  flex-shrink: 0;
  width: 56rpx;
  height: 6rpx;
  border-radius: var(--fi-radius-round);
  background: rgba(145, 150, 160, 0.32);
  margin: 18rpx auto 6rpx;
}

.fi-sheet-card__header {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--fi-space-16);
  padding: var(--fi-space-12) var(--fi-space-30) var(--fi-space-18);
}

.fi-sheet-card__heading {
  flex: 1;
  min-width: 0;
}

.fi-sheet-card__eyebrow {
  display: block;
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-20);
  font-weight: 400;
  margin-bottom: 4rpx;
  letter-spacing: 0;
}

.fi-sheet-card__title {
  display: inline-block;
  transform: var(--fi-component-sport-tilt);
  background: var(--fi-component-title-mark);
  color: var(--fi-color-text-primary);
  font-size: var(--fi-font-34);
  font-weight: var(--fi-weight-extrabold);
  line-height: var(--fi-leading-snug);
}

.fi-sheet-card__close {
  flex-shrink: 0;
  margin: 0 0 0 auto;
  width: 52rpx;
  height: 52rpx;
  padding: 0;
  border-radius: 50%;
  background: var(--fi-color-page);
  border: var(--fi-border-divider);
  color: var(--fi-color-text-secondary);
  font-size: var(--fi-font-24);
  font-weight: 400;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.fi-sheet-card__close::after {
  border: none;
}

.fi-sheet-card__body {
  flex: 1;
  min-height: 0;
  height: 100%;
  padding: var(--fi-space-6) var(--fi-space-30) var(--fi-space-20);
  box-sizing: border-box;
}

.fi-sheet-card__body--fit-content {
  flex: 0 1 auto;
  height: auto;
  max-height: var(--fi-sheet-height);
  overflow-y: auto;
}

.fi-sheet-card__footer {
  flex-shrink: 0;
  padding: 18rpx 30rpx calc(28rpx + env(safe-area-inset-bottom));
  border-top: var(--fi-border-divider);
  background: var(--fi-color-surface);
  display: flex;
  gap: var(--fi-space-16);
}

.fi-sheet-card__footer--compact {
  padding-top: var(--fi-space-14);
  padding-bottom: var(--fi-space-18);
}

@keyframes fi-overlay-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes fi-overlay-fade-out {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

@keyframes fi-sheet-up {
  from {
    opacity: 0;
    transform: translateY(100%);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fi-sheet-down {
  from {
    opacity: 1;
    transform: translateY(0);
  }
  to {
    opacity: 0;
    transform: translateY(100%);
  }
}
</style>
