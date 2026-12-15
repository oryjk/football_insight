<template>
  <HomeSheetShell
    animated
    kicker="球队赛季战绩"
    :title="team.team_name"
    :avatar="team.avatar_storage_url || ''"
    @close="emit('close')"
  >
    <view class="team-season-sheet__summary">
      <view class="team-season-sheet__summary-metric">
        <text class="team-season-sheet__summary-value">第 {{ team.rank_no }}</text>
        <text class="team-season-sheet__summary-label">积分榜排名</text>
      </view>
      <view class="team-season-sheet__summary-metric">
        <text class="team-season-sheet__summary-value">{{ team.points }} 分</text>
        <text class="team-season-sheet__summary-label">当前积分</text>
      </view>
      <view class="team-season-sheet__summary-metric">
        <text class="team-season-sheet__summary-value">{{ recordText }}</text>
        <text class="team-season-sheet__summary-label">赛季战绩</text>
      </view>
    </view>

    <FiLoading
      v-if="loading"
      title="赛季战绩加载中"
      caption="正在整理这支球队本赛季的每场比赛。"
    />

    <view v-if="!loading && errorMessage" class="team-season-sheet__state">
      <text class="team-season-sheet__error">{{ errorMessage }}</text>
    </view>

    <view v-if="!loading && !errorMessage && finishedMatches.length" class="team-season-form">
      <view class="team-season-form__caption">
        <text>赛季走势 · 已赛 {{ finishedMatches.length }} 场</text>
        <text>点圆点定位比赛，点比赛看单场</text>
      </view>
      <FiResultDots :items="formDots" interactive :per-row="15" :selected-id="selectedMatchId" @select="locateMatch" />
    </view>

    <scroll-view
      v-if="!loading && !errorMessage && matches.length"
      scroll-y
      scroll-with-animation
      :scroll-into-view="scrollTargetId"
      class="team-season-sheet__list"
    >
      <view
        v-for="match in matches"
        :key="match.matchId"
        :id="`team-season-match-${match.matchId}`"
        class="team-season-match-row"
        :class="{ 'team-season-match-row--located': locatedMatchId === match.matchId }"
        hover-class="team-season-match-row--pressed"
        @tap="emit('select-match', match)"
      >
        <view class="team-season-match-row__meta">
          <text>第 {{ match.roundNumber }} 轮 · {{ match.matchDate }} {{ match.matchTime }}</text>
          <view class="team-season-match-row__meta-right">
            <text class="team-season-match-row__venue" :class="match.isHomeTeam ? 'team-season-match-row__venue--home' : 'team-season-match-row__venue--away'">
              {{ match.venueLabel }}
            </text>
            <text class="team-season-match-row__result" :class="`team-season-match-row__result--${match.resultTone}`">
              {{ match.resultLabel }}
            </text>
          </view>
        </view>
        <view class="team-season-match-row__body">
          <view class="team-season-match-row__side">
            <image class="team-season-match-row__avatar" :src="match.teamAvatar || ''" mode="aspectFit" />
            <text class="team-season-match-row__team team-season-match-row__team--active">{{ match.teamName }}</text>
          </view>
          <text class="team-season-match-row__score">{{ match.scoreText }}</text>
          <view class="team-season-match-row__side team-season-match-row__side--right">
            <text class="team-season-match-row__team">{{ match.opponentName }}</text>
            <image class="team-season-match-row__avatar" :src="match.opponentAvatar || ''" mode="aspectFit" />
          </view>
        </view>
      </view>
    </scroll-view>

    <view v-else-if="!loading && !errorMessage" class="team-season-sheet__empty">
      <text>这支球队当前还没有可展示的赛季比赛记录。</text>
    </view>
  </HomeSheetShell>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import HomeSheetShell from './HomeSheetShell.vue'
import FiLoading from '../../../components/FiLoading.vue'
import FiResultDots from '../../../components/FiResultDots.vue'
import { padUpcomingDots, type ResultDotItem } from '../../../utils/resultDots'
import type { OverviewStanding } from '../../../types/insight'
import { formatHomeTeamSeasonRecord, type HomeTeamSeasonMatch } from '../helpers'

const props = defineProps<{
  team: OverviewStanding
  matches: HomeTeamSeasonMatch[]
  loading: boolean
  errorMessage: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'select-match', match: HomeTeamSeasonMatch): void
}>()

const finishedMatches = computed(() =>
  props.matches.filter((match) => ['win', 'draw', 'loss'].includes(match.resultTone)),
)
const matchById = computed(() => new Map(finishedMatches.value.map((match) => [match.matchId, match])))
const formDots = computed<ResultDotItem[]>(() =>
  padUpcomingDots(
    finishedMatches.value.map((match) => ({
      id: match.matchId,
      tone: match.resultTone as ResultDotItem['tone'],
      ariaLabel: `第${match.roundNumber}轮 ${match.resultLabel} ${match.scoreText}，查看单场详情`,
    })),
  ),
)
const recordText = computed(() => formatHomeTeamSeasonRecord(props.matches))

const scrollTargetId = ref('')
const locatedMatchId = ref<number | null>(null)
const selectedMatchId = ref<number | null>(null)
let locateTimer: ReturnType<typeof setTimeout> | undefined
let scrollSyncSuppressedUntil = 0

function locateMatch(item: ResultDotItem) {
  const match = matchById.value.get(item.id as number)
  if (!match) return
  selectedMatchId.value = match.matchId
  locatedMatchId.value = match.matchId
  const target = `team-season-match-${match.matchId}`
  // scroll-into-view only reacts to value changes; reset first so re-tapping the same dot scrolls again.
  scrollTargetId.value = ''
  nextTick(() => {
    scrollTargetId.value = target
  })
  // The programmatic scroll sweeps other rows through the viewport; keep the tapped selection stable.
  scrollSyncSuppressedUntil = Date.now() + 800
  clearTimeout(locateTimer)
  locateTimer = setTimeout(() => {
    locatedMatchId.value = null
  }, 1600)
}

// Scroll linkage: the topmost fully-visible match row selects its dot.
const visibleMatchIds = new Set<number>()
let rowObserver: { disconnect(): void } | null = null

function syncSelectedFromVisible() {
  if (Date.now() < scrollSyncSuppressedUntil) return
  const topmost = props.matches.find((match) => visibleMatchIds.has(match.matchId))
  if (topmost) selectedMatchId.value = topmost.matchId
}

function observeMatchRows() {
  rowObserver?.disconnect()
  rowObserver = null
  visibleMatchIds.clear()
  const instance = getCurrentInstance()?.proxy
  if (!instance || !props.matches.length) return
  const observer = uni.createIntersectionObserver(instance, { thresholds: [0.55] }).relativeToViewport()
  for (const match of props.matches) {
    observer.observe(`#team-season-match-${match.matchId}`, (result) => {
      if (result.intersectionRatio >= 0.55) visibleMatchIds.add(match.matchId)
      else visibleMatchIds.delete(match.matchId)
      syncSelectedFromVisible()
    })
  }
  rowObserver = observer
}

onMounted(() => nextTick(observeMatchRows))
watch(() => props.matches, () => nextTick(observeMatchRows))
onBeforeUnmount(() => {
  rowObserver?.disconnect()
  clearTimeout(locateTimer)
})
</script>

<style scoped lang="css">
.team-season-form {
  margin-top: var(--fi-space-18);
}

.team-season-form__caption {
  display: flex;
  justify-content: space-between;
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-22);
  line-height: var(--fi-leading-normal);
}

.team-season-sheet__error {
  font-size: var(--fi-font-28);
  color: var(--fi-color-error);
}

.team-season-sheet__summary {
  margin-top: var(--fi-space-18);
  padding: var(--fi-space-22) var(--fi-space-24);
  border-radius: var(--fi-radius-md);
  background: var(--fi-gradient-arena);
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr) minmax(0, 1.55fr);
  align-items: center;
  gap: var(--fi-space-12);
}

.team-season-sheet__summary-metric {
  display: grid;
  gap: var(--fi-space-6);
  min-width: 0;
  padding-left: var(--fi-space-14);
  border-left: var(--fi-border-width) solid var(--fi-color-light-glass);
}

.team-season-sheet__summary-metric:first-child {
  border-left: 0;
  padding-left: 0;
}

.team-season-sheet__summary-value {
  color: var(--fi-color-lime);
  font-size: var(--fi-font-28);
  line-height: var(--fi-leading-tight);
  font-weight: var(--fi-weight-extrabold);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-season-sheet__summary-label {
  color: var(--fi-color-night-muted);
  font-size: var(--fi-font-20);
  line-height: var(--fi-leading-snug);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-season-sheet__list {
  margin-top: var(--fi-space-22);
  max-height: 52vh;
}

.team-season-sheet__state,
.team-season-sheet__empty {
  margin-top: var(--fi-space-22);
}

.team-season-sheet__empty {
  padding: var(--fi-space-28) var(--fi-space-12);
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-26);
  text-align: center;
}

.team-season-match-row {
  padding: var(--fi-space-20) 0;
  border-top: var(--fi-border-divider);
  display: grid;
  gap: var(--fi-space-14);
}

.team-season-match-row:first-child {
  border-top: none;
}

.team-season-match-row--pressed {
  opacity: var(--fi-opacity-pressed);
}

.team-season-match-row--located {
  background: var(--fi-color-primary-soft);
  border-radius: var(--fi-radius-md);
  padding-left: var(--fi-space-10);
  padding-right: var(--fi-space-10);
  margin-left: calc(-1 * var(--fi-space-10));
  margin-right: calc(-1 * var(--fi-space-10));
}

.team-season-match-row__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--fi-space-16);
  color: var(--fi-color-text-muted);
  font-size: var(--fi-font-22);
}
.team-season-match-row__meta-right {
  display: inline-flex;
  align-items: center;
  gap: var(--fi-space-8);
}
.team-season-match-row__venue,
.team-season-match-row__result {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--fi-space-56);
  padding: var(--fi-space-4) var(--fi-space-12);
  border-radius: var(--fi-radius-xs);
  font-size: var(--fi-font-20);
  font-weight: var(--fi-weight-extrabold);
}
.team-season-match-row__venue--home {
  background: var(--fi-color-night);
  color: var(--fi-color-lime);
}
.team-season-match-row__venue--away {
  background: var(--fi-color-page-soft);
  color: var(--fi-color-text-secondary);
}
.team-season-match-row__result--win,
.team-season-match-row__result--live {
  background: var(--fi-color-danger-soft);
  color: var(--fi-color-danger);
}
.team-season-match-row__result--draw {
  background: var(--fi-color-amber-soft);
  color: var(--fi-color-amber);
}
.team-season-match-row__result--loss {
  background: var(--fi-color-pitch-soft);
  color: var(--fi-color-pitch);
}
.team-season-match-row__result--scheduled {
  background: var(--fi-color-ice);
  color: var(--fi-color-blue);
}

.team-season-match-row__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: var(--fi-space-18);
}

.team-season-match-row__side {
  display: flex;
  align-items: center;
  gap: var(--fi-space-12);
}
.team-season-match-row__side--right {
  justify-content: flex-end;
}

.team-season-match-row__avatar {
  width: var(--fi-space-36);
  height: var(--fi-space-36);
  flex-shrink: 0;
}

.team-season-match-row__team {
  color: var(--fi-color-text-secondary);
  font-size: var(--fi-font-28);
  font-weight: var(--fi-weight-bold);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-season-match-row__team--active {
  color: var(--fi-color-text-strong);
}

.team-season-match-row__score {
  transform: var(--fi-component-sport-tilt);
  color: var(--fi-color-text-strong);
  font-size: var(--fi-font-40);
  line-height: var(--fi-leading-none);
  font-weight: var(--fi-weight-extrabold);
}
</style>
