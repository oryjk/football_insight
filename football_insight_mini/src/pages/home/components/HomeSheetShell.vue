<template>
  <view v-if="visible" class="sheet-mask" :class="{ 'sheet-mask--animated': animated }" @touchmove.stop.prevent @tap="emit('close')">
    <view class="sheet-card" :class="{ 'sheet-card--animated': animated }" @tap.stop @touchmove.stop>
      <view class="sheet-heading">
        <image v-if="avatar" :src="avatar" mode="aspectFit" class="sheet-heading__avatar" />
        <view class="sheet-heading__main">
          <FiSectionHeading :kicker="kicker" :title="title" size="lg" align="center">
            <template #meta>
              <button
                class="sheet-shell__close"
                aria-label="关闭"
                hover-class="sheet-shell__close--pressed"
                @tap="emit('close')"
              >
                <image :src="closeIcon" class="sheet-shell__close-icon" mode="aspectFit" aria-hidden="true" />
              </button>
            </template>
          </FiSectionHeading>
        </view>
      </view>
      <slot />
    </view>
  </view>
  <FiBackIntercept :active="visible" @leave="emit('close')" />
</template>

<script setup lang="ts">
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import FiBackIntercept from '../../../components/FiBackIntercept.vue'
import closeIcon from '../../../static/home/sheet-close.svg'

withDefaults(
  defineProps<{
    kicker?: string
    title?: string
    avatar?: string
    animated?: boolean
    visible?: boolean
  }>(),
  { kicker: '', title: '', avatar: '', animated: false, visible: true },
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
  background: var(--fi-color-overlay);
  display: flex;
  align-items: flex-end;
}

.sheet-mask--animated {
  animation: sheet-shell-mask-fade var(--fi-motion-duration-fast) var(--fi-motion-ease-out) both;
}

.sheet-card {
  box-sizing: border-box;
  width: 100%;
  max-height: 82vh;
  border-radius: var(--fi-component-panel-radius) var(--fi-component-panel-radius) 0 0;
  background: var(--fi-color-surface);
  padding: var(--fi-space-28) var(--fi-space-24) calc(var(--fi-space-28) + env(safe-area-inset-bottom));
  box-shadow: var(--fi-shadow-sheet-card-box-shadow);
  overflow-y: auto;
}

.sheet-card--animated {
  animation: sheet-shell-card-enter var(--fi-motion-duration-base) var(--fi-motion-ease-out) both;
}

.sheet-heading {
  display: flex;
  align-items: center;
  gap: var(--fi-space-14);
}
.sheet-heading__avatar {
  width: var(--fi-space-64);
  height: var(--fi-space-64);
  flex-shrink: 0;
}
.sheet-heading__main {
  flex: 1;
  min-width: 0;
}

.sheet-shell__close {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--fi-space-64);
  height: var(--fi-space-64);
  margin: 0 0 0 auto;
  padding: 0;
  border-radius: var(--fi-radius-round);
  background: var(--fi-component-close-bg);
  line-height: var(--fi-leading-none);
}

.sheet-shell__close::after {
  border: 0;
}

.sheet-shell__close--pressed {
  opacity: var(--fi-opacity-pressed);
}

.sheet-shell__close-icon {
  width: var(--fi-space-32);
  height: var(--fi-space-32);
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
    transform: translateY(var(--fi-space-32)) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>
