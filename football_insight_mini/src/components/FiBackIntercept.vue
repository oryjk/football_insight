<template>
  <!-- #ifdef MP-WEIXIN -->
  <page-container
    v-if="isTopmost || leaving"
    :show="isTopmost"
    :overlay="false"
    :duration="0"
    custom-style="background: transparent; height: 0; overflow: hidden;"
    @beforeleave="handleBeforeLeave"
    @afterleave="leaving = false"
  />
  <!-- #endif -->
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  allocateBackInterceptId,
  isTopBackIntercept,
  pushBackIntercept,
  removeBackIntercept,
} from '../utils/backIntercept'

const props = withDefaults(defineProps<{ active?: boolean }>(), {
  active: true,
})

const emit = defineEmits<{
  (e: 'leave'): void
}>()

const interceptId = allocateBackInterceptId()
const isTopmost = computed(() => props.active && isTopBackIntercept(interceptId))
// 受控弹层先让原生 page-container 收到 show=false，释放滚动锁后再销毁。
const leaving = ref(false)
watch(isTopmost, (top, wasTop) => {
  leaving.value = wasTop && !top && !props.active
}, { flush: 'sync' })

watch(
  () => props.active,
  (active) => {
    if (active) {
      pushBackIntercept(interceptId)
    } else {
      removeBackIntercept(interceptId)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  removeBackIntercept(interceptId)
})

function handleBeforeLeave(): void {
  if (!isTopmost.value) return
  emit('leave')
}
</script>
