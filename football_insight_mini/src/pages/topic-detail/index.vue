<template>
  <page-meta :page-style="navigationPageStyle" />
  <FiSecondaryNav :share-disabled="!shareArticle" @back="goBack" @share="copyArticleShareLink" />
  <view class="topic-page-offset">
    <FiPageBackdrop :image-url="pageBackgroundImageUrl" full-page />
    <view class="topic-detail">
      <view v-if="loading" class="topic-detail__state">正在加载话题…</view>
      <view v-else-if="errorMessage" class="topic-detail__state"><text>{{ errorMessage }}</text><button class="topic-detail__retry" @tap="load">重新加载</button></view>
      <view v-else-if="item" class="topic-detail__blocks">
        <view
          v-for="block in renderBlocks"
          :key="block.key"
          class="fi-layout-block"
          :class="{ 'fi-layout-block--bg': Boolean(block.background_image_url) }"
        >
          <view
            v-if="block.background_image_url"
            class="fi-layout-block__bg"
            :style="{ backgroundImage: `url(${block.background_image_url})` }"
            aria-hidden="true"
          />
          <view v-if="block.background_image_url" class="fi-layout-block__wash" aria-hidden="true" />
          <view class="fi-layout-block__inner">
            <view v-if="block.key === 'header' && isRoundupTopic(item)">
              <text class="topic-detail__title">每日电报</text>
              <view class="topic-detail__meta-row">
                <text class="topic-detail__meta">更新于 {{ item.publishedLabel }}</text>
                <view class="topic-detail__size"><FiSegmented compact frameless :items="READING_SIZE_ITEMS" :model-value="readingSize" aria-label="文字大小" @update:model-value="setReadingSize" /></view>
              </view>
            </view>

            <view v-else-if="block.key === 'header'">
              <FiTopicTeamTags v-if="timeline.tags.value.length" :tags="timeline.tags.value" :selected-team-id="timeline.selectedTeamId.value" @select="selectTimelineTeam" />
              <text class="topic-detail__title">{{ item.title }}</text>
              <view class="topic-detail__meta-row">
                <text class="topic-detail__meta">{{ item.publishedLabel }}</text>
                <view class="topic-detail__size"><FiSegmented compact frameless :items="READING_SIZE_ITEMS" :model-value="readingSize" aria-label="文字大小" @update:model-value="setReadingSize" /></view>
              </view>
              <view class="topic-detail__heat"><FiTopicMeta :heat="topicHeatValue(item.id, item.heat)" :minutes="item.readMinutes" /></view>
              <view class="topic-detail__audio"><FiTopicAudioEntry :ready="audio.availableIds.value.includes(item.id)" :playing="audio.status.value === 'playing'" :loading="audio.status.value === 'loading'" @play="audio.toggle(item.id)" /></view>
            </view>

            <FiTopicAudioPlayer
              v-else-if="block.key === 'audio_player' && audio.activeId.value"
              :title="isRoundupTopic(item) ? (audio.activeId.value === item.id ? '每日电报 · 全部' : audio.activeTitle.value) : item.title"
              :status="audio.status.value"
              :current-time="audio.currentTime.value"
              :duration="audio.duration.value"
              :error-message="audio.errorMessage.value"
              @toggle="audio.toggle(isRoundupTopic(item) ? audio.activeId.value : item.id)"
              @seek="audio.seek"
              @close="audio.stop"
            />

            <view v-else-if="block.key === 'roundup_content'" class="topic-detail__roundup">
              <TopicRoundup
                :item="item"
                :font-rpx="bodyFontRpx"
                :active="telegraphTab"
                :audio-ready="audio.availableIds.value.includes(telegraphAudio)"
                :audio-playing="audio.activeId.value === telegraphAudio && audio.status.value === 'playing'"
                :audio-loading="audio.activeId.value === telegraphAudio && audio.status.value === 'loading'"
                :pending-reaction-ids="interactions.pendingReactionIds.value"
                :comments-visible="interactions.commentsVisible.value"
                @play="audio.toggle(telegraphAudio)"
                @select="telegraphTab = $event"
                @like="interactions.likeEntry"
                @dislike="interactions.dislikeEntry"
                @open-entry="interactions.openEntry"
              />
            </view>

            <view v-else-if="block.key === 'article_gallery' && item.images?.length" class="topic-detail__gallery">
              <TopicImageGallery :key="item.id" :images="item.images" @preview="previewPhoto" />
            </view>

            <view v-else-if="block.key === 'article_body'">
              <text v-for="(paragraph, index) in item.paragraphs" :key="index" class="topic-detail__paragraph" :style="{ fontSize: `${bodyFontRpx}rpx` }">{{ paragraph }}</text>
            </view>

            <view v-else-if="block.key === 'article_timeline'" id="topic-timeline" class="topic-detail__timeline">
              <TopicTimeline :anchor="item" :tags="timeline.tags.value" :selected-team-id="timeline.selectedTeamId.value" :items="timeline.items.value"
                :loading="timeline.loading.value" :error-message="timeline.errorMessage.value" :has-more="!!timeline.nextCursor.value"
                @select="timeline.selectTeam" @read="openTimelineTopic" @more="timeline.loadMore" @retry="timeline.retry" />
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
  <canvas :canvas-id="TOPIC_SHARE_CANVAS_ID" class="topic-share-canvas" :style="shareCanvasStyle" />
</template>

<script setup lang="ts">
import { useNavigationLayout } from '../../composables/useNavigationLayout'
import { usePageLayout } from '../../composables/usePageLayout'
import { computed, onScopeDispose, ref } from 'vue'
import { onHide, onLoad, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import { useAppSession } from '../../stores/appSession'
import { useMiniReviewStatus } from '../../stores/miniReview'
import { useTelegraphInteractions } from './useTelegraphInteractions'
import { topicVisitorId } from '../../utils/topicVisitor'
import { topicHeatValue, setTopicHeat, syncTopicHeat } from '../../stores/topicHeat'
import FiPageBackdrop from '../../components/FiPageBackdrop.vue'
import FiTopicMeta from '../../components/topics/FiTopicMeta.vue'
import FiSecondaryNav from '../../components/FiSecondaryNav.vue'
import { getTopicDetail, recordTopicVisit } from '../../api/dailyTopics'
import { useDailyTopicAudio } from '../../composables/useDailyTopicAudio'
import FiTopicAudioEntry from '../../components/topics/FiTopicAudioEntry.vue'
import FiTopicAudioPlayer from '../../components/topics/FiTopicAudioPlayer.vue'
import TopicImageGallery from './components/TopicImageGallery.vue'
import TopicRoundup from './components/TopicRoundup.vue'
import TopicTimeline from './components/TopicTimeline.vue'
import FiTopicTeamTags from '../../components/topics/FiTopicTeamTags.vue'
import { useTopicTimeline } from './useTopicTimeline'
import FiSegmented from '../../components/FiSegmented.vue'
import { READING_SIZE_ITEMS, loadReadingSize, normalizeReadingSize, readingSizeRpx, saveReadingSize } from './readingSize'
import type { DailyTopicItem } from '../../types/dailyTopic'
import { DAILY_TOPICS_TEAM_ID, isRoundupTopic, mapTopicDetail, telegraphAudioEdition, telegraphAudioId, topicDetailUrl } from '../../utils/dailyTopics'
import type { TelegraphCategory } from '../../types/dailyTopic'
import { ApiRequestError, extractApiErrorMessage } from '../../utils/apiError'
import { copyPageShareLink, goBackFromSecondaryPage } from '../../utils/secondaryNavigation'
import { buildTopicTimelinePayload, buildTopicSharePayload, TOPIC_SHARE_CARD } from './share'
import { TOPIC_SHARE_CANVAS_ID, useTopicShareCard } from './useTopicShareCard'

const { navigationPageStyle } = useNavigationLayout()
const { visibleBlocks, pageBackgroundImageUrl, refreshLayout } = usePageLayout('topic_detail')
const session = useAppSession()
const miniReview = useMiniReviewStatus()
const item = ref<DailyTopicItem | null>(null)
// 每日电报是全联赛快讯流，不做按球队的话题追踪，也不发追踪请求。
const timeline = useTopicTimeline(computed(() => item.value && !isRoundupTopic(item.value) ? item.value : null))
const loading = ref(true)
const errorMessage = ref('')
// 每日电报的播放批次含整期和各分类语音；旧话题就是它自己。
const edition = computed(() => telegraphAudioEdition(item.value))
const telegraphTab = ref<TelegraphCategory | null>(null)
const telegraphAudio = computed(() => item.value ? telegraphAudioId(item.value.id, telegraphTab.value) : '')
const audio = useDailyTopicAudio(edition)
const shareCard = useTopicShareCard()
const shareArticle = computed(() => !loading.value && !errorMessage.value ? item.value : null)
const renderBlocks = computed(() => {
  const current = item.value
  if (!current) return []
  const roundup = isRoundupTopic(current)
  return visibleBlocks.value.filter((block) => {
    if (block.key === 'header') return true
    if (block.key === 'audio_player') return Boolean(audio.activeId.value)
    if (block.key === 'roundup_content') return roundup
    if (block.key === 'article_gallery') return !roundup && Boolean(current.images?.length)
    if (block.key === 'article_body') return !roundup
    if (block.key === 'article_timeline') return !roundup && timeline.tags.value.length > 0
    return false
  })
})
// 分享图按实际像素绘制，与页面布局的 rpx 无关。
const shareCanvasStyle = { width: `${TOPIC_SHARE_CARD.width}px`, height: `${TOPIC_SHARE_CARD.height}px` }
let topicId = ''
let revision = 0
let lastLoadedSessionRevision = session.revision.value
let hasLeftPage = false
const interactions = useTelegraphInteractions({
  topicId: () => topicId,
  item,
  session,
  miniReview,
})
function decodeQueryParam(value: unknown): string {
  if (typeof value !== 'string') return ''
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
async function load() {
  const current = ++revision
  audio.stop()
  shareCard.reset()
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(topicId)) {
    loading.value = false
    errorMessage.value = '话题不存在或已下线'
    return
  }
  loading.value = true
  errorMessage.value = ''
  lastLoadedSessionRevision = session.revision.value
  try {
    const latest = mapTopicDetail(await getTopicDetail(DAILY_TOPICS_TEAM_ID, topicId))
    if (latest.id !== topicId) throw new Error('话题加载失败，请重试')
    if (current === revision) {
      syncTopicHeat([latest])
      item.value = latest
      void shareCard.prepare(latest)
      const visitorId = topicVisitorId()
      if (visitorId) void recordTopicVisit(DAILY_TOPICS_TEAM_ID, latest.id, visitorId).then(result => {
        setTopicHeat(latest.id, result.heat)
      }).catch(() => { /* Statistics never block reading or playback. */ })
    }
  } catch (error) {
    if (current === revision) errorMessage.value = error instanceof ApiRequestError && error.statusCode === 404
      ? '话题不存在或已下线' : extractApiErrorMessage(error, '话题加载失败，请稍后重试')
  } finally { if (current === revision) loading.value = false }
}
async function refreshViewerState() {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(topicId) || loading.value) return
  const current = ++revision
  lastLoadedSessionRevision = session.revision.value
  try {
    const latest = mapTopicDetail(await getTopicDetail(DAILY_TOPICS_TEAM_ID, topicId))
    if (latest.id === topicId && current === revision) {
      item.value = latest
      void shareCard.prepare(latest)
    }
  } catch {
    // Silent refresh on session switch never interrupts reading.
  }
}
function selectTimelineTeam(teamId: number) {
  timeline.selectTeam(teamId)
  uni.pageScrollTo({ selector: '#topic-timeline', duration: 700 })
}
function openTimelineTopic(id: string) { audio.stop(); uni.navigateTo({ url: topicDetailUrl(id) }) }
function previewPhoto(url: string, urls: string[]) {
  const allowedUrls = (item.value?.images ?? []).map(image => image.url)
  if (urls.includes(url) && urls.every(imageUrl => allowedUrls.includes(imageUrl))) {
    uni.previewImage({ current: url, urls })
  }
}
onLoad(query => {
  topicId = decodeQueryParam(query?.id)
  void miniReview.ensureMiniReviewReady()
  void session.ensureSessionReady()
  void load()
})
onHide(() => {
  hasLeftPage = true
})
onShow(() => {
  void refreshLayout()
  void miniReview.ensureMiniReviewReady()
  void session.ensureSessionReady()
  if (topicId && item.value && (hasLeftPage || session.revision.value !== lastLoadedSessionRevision)) {
    hasLeftPage = false
    void refreshViewerState()
  }
})
function goBack() {
  goBackFromSecondaryPage()
}
function copyArticleShareLink() { copyPageShareLink(buildTopicSharePayload(shareArticle.value).path) }
onShareAppMessage(() => {
  const article = shareArticle.value
  const fallback = buildTopicSharePayload(article, shareCard.imageUrl.value)
  if (!article || shareCard.imageUrl.value) return fallback
  return { ...fallback, promise: shareCard.prepare(article).then(imageUrl => buildTopicSharePayload(article, imageUrl)) }
})
onShareTimeline(() => buildTopicTimelinePayload(shareArticle.value, shareCard.imageUrl.value))
onScopeDispose(() => { revision += 1 })

const readingSize = ref(loadReadingSize())
const bodyFontRpx = computed(() => readingSizeRpx(readingSize.value))
function setReadingSize(key: string) {
  const size = normalizeReadingSize(key)
  readingSize.value = size
  saveReadingSize(size)
}
</script>

<style scoped>
.topic-page-offset { position: relative; min-height: 100vh; padding-top: var(--fi-brand-nav-height); background: var(--fi-color-page); box-sizing: border-box; }
.topic-share-canvas { position: fixed; left: -9999rpx; top: 0; pointer-events: none; }
.topic-detail { position: relative; z-index: 1; padding: var(--fi-space-28) var(--fi-space-28) var(--fi-space-40); }
.topic-detail__blocks { display: flex; flex-direction: column; }
.topic-detail__timeline { margin-top: var(--fi-space-32); }
.topic-detail__roundup { margin-top: var(--fi-space-28); }
.topic-detail__title { display: block; margin-top: var(--fi-space-16); color: var(--fi-color-night); font-size: var(--fi-font-40); font-weight: var(--fi-weight-black); line-height: var(--fi-leading-snug); }
.topic-detail__meta-row { display: flex; align-items: center; justify-content: space-between; gap: var(--fi-space-16); margin-top: var(--fi-space-18); }
.topic-detail__meta-row .topic-detail__meta { margin-top: 0; }
.topic-detail__size { flex-shrink: 0; width: calc(var(--fi-space-100) * 2 + var(--fi-space-64)); }
.topic-detail__meta { display: block; margin-top: var(--fi-space-18); color: var(--fi-color-text-caption); font-size: var(--fi-font-22); line-height: var(--fi-leading-normal); }
.topic-detail__heat { display: flex; align-items: center; margin-top: var(--fi-space-16); }
.topic-detail__audio { margin: var(--fi-space-24) 0; }
.topic-detail__gallery { margin-top: var(--fi-space-24); }
.topic-detail__paragraph { display: block; margin-top: var(--fi-space-28); color: var(--fi-color-text-primary); font-size: var(--fi-font-32); line-height: var(--fi-leading-relaxed); white-space: pre-wrap; }
.topic-detail__retry::after { border: 0; }
.topic-detail__state { padding: var(--fi-space-40) 0; text-align: center; color: var(--fi-color-text-secondary); font-size: var(--fi-font-26); }
.topic-detail__retry { border-radius: var(--fi-radius-round); margin-top: var(--fi-space-24); font-size: var(--fi-font-26); color: var(--fi-color-lime); background: var(--fi-color-night); }
</style>
