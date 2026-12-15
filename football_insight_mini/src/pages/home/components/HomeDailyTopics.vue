<template>
  <view class="daily-topics">
    <view class="headline">
      <FiSectionHeading title="每日电报" />
      <text v-if="current" class="date">{{ date }}</text>
      <view class="listen">
        <FiTopicAudioEntry v-if="current" :ready="availableAudioIds.includes(current.id)" label="听电报"
          :playing="activeAudioId===current.id && audioStatus==='playing'" :loading="activeAudioId===current.id && audioStatus==='loading'"
          @play="emit('play',current.id)" />
      </view>
      <button class="more" @tap="emit('more')">全部 ›</button>
    </view>
    <view v-if="errorMessage" class="notice" @tap="emit('retry')">{{ errorMessage }} · 点击重试</view>
    <swiper v-if="current" class="slides" :current="activeIndex" @change="onSlideChange">
      <swiper-item v-for="item in edition.items" :key="item.id">
        <view class="story" role="button" @tap="emit('read',item.id)">
          <template v-if="isRoundupTopic(item)">
            <view v-for="lead in telegraphCategoryLeads(item)" :key="lead.category" class="line">
              <text class="tag" :class="'tag--'+lead.category">{{ lead.label }}</text>
              <text class="copy">{{ lead.entry.title }}</text>
            </view>
          </template>
          <template v-else><text class="line copy">{{ item.title }}</text><text class="summary">{{ item.summary }}</text></template>
        </view>
      </swiper-item>
    </swiper>
    <text v-else-if="!errorMessage" class="notice">{{ loading ? '正在加载电报…' : '暂无已发布话题' }}</text>
  </view>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FiSectionHeading from '../../../components/FiSectionHeading.vue'
import FiTopicAudioEntry from '../../../components/topics/FiTopicAudioEntry.vue'
import { beijingParts, isRoundupTopic, telegraphCategoryLeads } from '../../../utils/dailyTopics'
import type { DailyTopicEdition } from '../../../types/dailyTopic'
const props = defineProps<{ edition: DailyTopicEdition; loading: boolean; errorMessage: string; availableAudioIds: string[]; activeAudioId: string | null; audioStatus: string }>()
const emit = defineEmits<{ (e: 'read', id: string): void; (e: 'play', id: string): void; (e: 'retry'): void; (e: 'more'): void }>()
const activeIndex = ref(0)
const current = computed(() => props.edition.items[activeIndex.value] ?? props.edition.items[0])
const date = computed(() => {
  if (!current.value) return ''
  const {month,day}=beijingParts(current.value.publishedAt)
  return month + '/' + day
})
function onSlideChange(event: { detail: { current: number } }) { activeIndex.value = event.detail.current }
watch(() => props.edition.updatedAt, () => { activeIndex.value = 0 })
</script>
<style scoped>
.headline,.line { display:flex; align-items:center; gap:var(--fi-space-16); }
.date,.more,.notice,.summary { color:var(--fi-color-text-muted); font-size:var(--fi-font-24); }
.date { font-style:italic; font-weight:var(--fi-weight-bold); }
.listen { margin-left:auto; }
.more { line-height:var(--fi-leading-normal); padding:var(--fi-space-12) 0; }
.slides { margin-top:var(--fi-space-12); height:180rpx; }
.story { height:100%; }
.line { height:60rpx; font-size:var(--fi-font-28); font-weight:var(--fi-weight-medium); }
.tag { flex:none; padding:var(--fi-space-3) var(--fi-space-10); border-radius:var(--fi-radius-2xs); font-size:var(--fi-font-22); color:var(--fi-color-pitch); background:var(--fi-color-pitch-soft); font-weight:var(--fi-weight-bold); }
.tag--world { color:var(--fi-color-blue); background:var(--fi-color-ice); }
.tag--abroad { color:var(--fi-color-amber); background:var(--fi-color-amber-soft); }
.copy { display:block; min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.summary { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
</style>
