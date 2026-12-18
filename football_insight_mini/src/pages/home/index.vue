<template>
  <page-meta :page-style="pageStyle" />
  <view class="home-page-shell">
    <FiLaunchSplash :phase="splash.phase.value" />
    <!-- 冷启动宽限期内（启动幕尚未决定是否出现）背景图和导航都不显示，免得先于启动幕闪现 -->
    <FiBrandNav v-show="!launchPending" />
    <FiPageBackdrop v-if="!launchPending" :image-url="pageBackgroundImageUrl" />
    <view class="page-scroll">
      <HomeSkeleton v-if="showInitialSkeleton" />
      <template v-else-if="homeInitialSettled">
        <HomeSupportPanel v-if="heroBlock"
          :now="homeMatchNow" :season="currentSeason" :off-season="offSeason"
          :team-name="fanEntriesTeam.teamName" :standing="teamStanding" :match="teamMatch"
          :home-logo="logos[teamMatch?.home_team_name || ''] || ''"
          :away-logo="logos[teamMatch?.away_team_name || ''] || ''"
          :background="heroBlock.background_image_url"
          :loading="supportLoading" :profile="supportProfile" :error-message="supportErrorMessage"
          :vote-submitting-team-id="voteSubmittingTeamId" :favorite-submitting="favoriteSubmitting"
          :sale-start-at="ticketSaleStartAt"
          @select-team="openFavoriteTeamSheet" @open-match="openSupportMatch" @vote="handleHomeSupportVote"
          @report="sheet='report'" @stats="openPulseMatchTechStats"
        />
        <view class="feed" :class="{ overlap:heroBlock, translucent:pageBackgroundImageUrl }">
          <!-- #ifdef MP-WEIXIN -->
          <HomeGameEntry v-if="showLongquanEntry" @enter="openLongquanGame" />
          <!-- #endif -->
          <view v-if="errorMessage" class="error" @tap="loadPage">{{ errorMessage }} · 点击重试</view>
          <HomeValueEntry :team-id="fanEntriesTeam.teamId" v-if="!isBlockVisible('daily_topics')" :players="leaders" @open="openPlayerValues" />
          <template v-for="block in feedBlocks" :key="block.key">
            <FiLayoutBlock :background-image-url="block.background_image_url">
              <HomeDailyTopics v-if="block.key==='daily_topics'"
                :edition="topicEdition" :loading="topicsLoading" :error-message="topicsErrorMessage"
                :available-audio-ids="topicAudio.availableIds.value" :active-audio-id="topicAudio.activeId.value"
                :audio-status="topicAudio.status.value"
                @read="openDailyTopic" @play="topicAudio.toggle" @retry="loadDailyTopics" @more="openMoreTopics"
              />
              <view v-else-if="block.key==='fan_entries'" class="section">
                <FiSectionHeading title="球迷主场" align="center">
                  <template #meta>
                    <view class="club">
                      <image v-if="teamStanding?.avatar_storage_url" :src="teamStanding.avatar_storage_url" mode="aspectFit" />
                      {{ fanEntriesTeam.teamName }}
                    </view>
                  </template>
                </FiSectionHeading>
                <FiFanTools @open="openTool" />
              </view>
              <template v-else-if="block.key==='story_pulse'">
                <view v-if="offSeason">
                  <FiSectionHeading title="主队阵容盘点" align="center">
                    <template #meta><button class="more" @tap="sheet='squad'">全部球员 ›</button></template>
                  </FiSectionHeading>
                  <HomeSquad :players="squad.slice(0,3)" :loading="valuesLoading" @select="selectPlayer" />
                </view>
                <HomeRound v-else :matches="pulseMatches" :logos="logos" @stats="openPulseMatchTechStats" />
              </template>
              <view v-else-if="block.key==='standings' || block.key==='top_scorers'" class="section">
                <FiSectionHeading title="中超榜单" align="center">
                  <template #meta><button class="more" @tap="openRankings">完整榜单 ›</button></template>
                </FiSectionHeading>
                <FiSegmented v-if="bothTables" v-model="ranking" :items="tabs" aria-label="中超榜单" />
                <FiStandingsTable v-if="(bothTables ? ranking : block.key)==='standings'" :teams="standings" @select="openStandingsRowSheet" />
                <FiPlayerGoalsTable v-else :players="scorers" @select-match="showScorerMatch" />
              </view>
            </FiLayoutBlock>
            <HomeValueEntry :team-id="fanEntriesTeam.teamId" v-if="block.key==='daily_topics'" :players="leaders" @open="openPlayerValues" />
          </template>
        </view>
      </template>
    </view>
    <HomeSeasonSheet :mode="sheet" :season="currentSeason" :team="teamStanding" :team-name="fanEntriesTeam.teamName"
      :squad="squad" :selected="selectedPlayer" :players="sheet==='player' ? values : []" :loading="valuesLoading"
      @select="selectPlayer" @squad="sheet='squad'" @close="closeSeasonSheet" />

    <FiGoalMatchDialog
      v-if="selectedScorerMatch"
      :player-name="selectedScorerMatch.playerName"
      :match="selectedScorerMatch.match"
      @close="selectedScorerMatch = null"
    />

    <HomeTeamSeasonSheet
      v-if="selectedStandingsTeam"
      :team="selectedStandingsTeam"
      :matches="selectedStandingsTeamMatches"
      :loading="teamSeasonMatchesLoading"
      :error-message="teamSeasonMatchesErrorMessage"
      @select-match="openSeasonMatchDetail"
      @close="closeStandingsTeamSheet"
    />

    <HomeTechStatsSheet
      v-if="selectedPulseMatch"
      :match="selectedPulseMatch"
      @close="closePulseMatchTechStats"
    />

    <HomeFavoriteTeamSheet
      :visible="favoriteTeamSheetVisible"
      :teams="supportTeams"
      :selected-team-id="selectedFavoriteTeamId"
      @change="selectedFavoriteTeamId = $event"
      @confirm="handleConfirmFavoriteTeam"
      @close="closeFavoriteTeamSheet"
    />

    <FiLoginFloat v-if="loginPromptVisible" @action="handleSupportLogin" />
  </view>
</template>

<script setup lang="ts">
import { buildSharePath, buildShareQuery } from '../../utils/shareSource'
import { useNavigationLayout } from '../../composables/useNavigationLayout'
import { computed, ref, shallowRef, watch } from 'vue'
import { onHide, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
// #ifdef MP-WEIXIN
import HomeGameEntry from './components/HomeGameEntry.vue'
import { createWebViewCode } from '../../api/auth'
import { getAccessToken } from '../../utils/authStorage'
import { useMiniReviewStatus } from '../../stores/miniReview'
// #endif
import HomeValueEntry from './components/HomeValueEntry.vue'
import { getPlayerValues } from '../../api/playerValues'
import { openPlayerValues } from '../../utils/playerValues'
import type { PlayerValue } from '../../types/playerValue'
import FiBrandNav from '../../components/FiBrandNav.vue'
import FiPageBackdrop from '../../components/FiPageBackdrop.vue'
import FiLayoutBlock from '../../components/FiLayoutBlock.vue'
import FiLoginFloat from '../../components/FiLoginFloat.vue'
import { usePageLayout } from '../../composables/usePageLayout'
import HomeDailyTopics from './components/HomeDailyTopics.vue'
import HomeSupportPanel from './components/HomeSupportPanel.vue'
import HomeSkeleton from './components/HomeSkeleton.vue'
import FiLaunchSplash from '../../components/FiLaunchSplash.vue'
import { useLaunchSplash } from '../../composables/useLaunchSplash'
import FiGoalMatchDialog from '../../components/FiGoalMatchDialog.vue'
import HomeTechStatsSheet from './components/HomeTechStatsSheet.vue'
import HomeTeamSeasonSheet from './components/HomeTeamSeasonSheet.vue'
import HomeFavoriteTeamSheet from './components/HomeFavoriteTeamSheet.vue'
import { getAvailableRounds, getMatches, getOverview, getRankings } from '../../api/insight'
import type {
  InsightOverviewResponse,
  MatchCard,
  OverviewPlayer,
  OverviewStanding,
  PlayerMatchGoals,
  RoundReference,
  StandingsTableEntry,
} from '../../types/insight'
import { extractApiErrorMessage } from '../../utils/apiError'
import { useAppSession } from '../../stores/appSession'
import { buildTacticsEntryUrl } from '../../utils/lineupLinks'
import { buildTransferEntryUrl } from '../../utils/transferLinks'
import { useRuntimeConfig } from '../../stores/runtimeConfig'
import { rememberPostLoginRedirect } from '../../utils/postLoginRedirect'
import { reportPageActivity } from '../../utils/userActivity'
import {
  resolveHomePulseLeadMatch,
  resolveHomePulseMatches,
  resolveHomePulseTechStats,
  resolveHomeSupportMatchCountdownClock,
  resolveHomeTicketSaleCountdownClock,
  resolveHomeTeamSeasonMatches,
  toHomeTeamSeasonPulseMatch,
  type HomePulseLeadMatch,
  type HomeTeamSeasonMatch,
} from './helpers'
import { createHomeSessionSync } from './sessionEffects'
import { useHomeMatchClock } from './useHomeMatchClock'
import { useHomeSupportData } from './useHomeSupportData'
import { useHomeTicketSale } from './useHomeTicketSale'
import { useHomeDailyTopics } from './useHomeDailyTopics'
import { useDailyTopicAudio } from '../../composables/useDailyTopicAudio'
import { topicDetailUrl } from './dailyTopics'

import { homeStandingsTable, seasonFinished } from './homeSeason'
import { resolveHomeFanTeam } from './homeFanEntriesHelpers'
import HomeSeasonSheet from './components/HomeSeasonSheet.vue'
import HomeSquad from './components/HomeSquad.vue'
import HomeRound from './components/HomeRound.vue'
import FiFanTools from '../../components/FiFanTools.vue'
import FiSectionHeading from '../../components/FiSectionHeading.vue'
import FiSegmented from '../../components/FiSegmented.vue'
import FiPlayerGoalsTable from '../../components/FiPlayerGoalsTable.vue'
import FiStandingsTable from '../../components/FiStandingsTable.vue'

const { navigationPageStyle } = useNavigationLayout()

// #ifdef MP-WEIXIN
const miniReview = useMiniReviewStatus()
const showLongquanEntry = computed(
  () => !miniReview.shouldRestrictFeatures.value && (Boolean(import.meta.env.DEV) || miniReview.available.value),
)
let openingLongquan = false
async function openLongquanGame() {
  if (openingLongquan || !showLongquanEntry.value) return
  openingLongquan = true
  try {
    let query = 'guest=1'
    if (getAccessToken()) {
      try {
        const { code } = await createWebViewCode()
        if (code) query = `ticket=${encodeURIComponent(code)}`
      } catch {
        // 签发失败仍允许游客态进入
      }
    }
    uni.navigateTo({ url: `/pages/webview/longquan?${query}` })
  } finally {
    openingLongquan = false
  }
}
// #endif

let homeLoadRevision = 0
const sheet = ref<'report'|'squad'|'player'|null>(null)
const selectedPlayer = ref<PlayerValue|null>(null)
// 首屏三路加载（总览/话题/助力）首次全部落定后置 true，此后刷新不再回到骨架。
const homeInitialSettled = ref(false)
const splash = useLaunchSplash(homeInitialSettled)
const launchPending = computed(() => splash.phase.value === 'idle')
const showInitialSkeleton = computed(() => !homeInitialSettled.value && splash.phase.value === 'done')
const errorMessage = ref('')
const overview = ref<InsightOverviewResponse | null>(null)
const liveMatches = ref<MatchCard[]>([])
const rounds = ref<RoundReference[]>([])
// 公共配置共享自 runtimeConfig store（失败保留上次成功值）。
const runtimeConfig = useRuntimeConfig()
const selectedPulseMatch = ref<HomePulseLeadMatch | null>(null)
const selectedScorerMatch = ref<{ playerName: string; match: PlayerMatchGoals } | null>(null)
const selectedStandingsTeam = ref<OverviewStanding | null>(null)
const allSeasonMatches = ref<MatchCard[] | null>(null)
const teamSeasonMatchesLoading = ref(false)
const teamSeasonMatchesErrorMessage = ref('')
// 登录标记共享自 appSession：token 只由 session 写/清，页面不再读存储或自行清 token。
const session = useAppSession()
const hasAuthToken = session.hasAccessToken
// 助力面板（账号私有数据）的加载编排：私有读取先等共享 ensure 确认用户，
// onShow/currentUser watcher 同会话合并请求，旧账号结果不发布、旧 finally 不清新 loading。
const {
  supportLoading,
  supportErrorMessage,
  supportProfile,
  supportTeams,
  loginPromptVisible,
  favoriteTeamSheetVisible,
  selectedFavoriteTeamId,
  favoriteSubmitting,
  voteSubmittingTeamId,
  submitSupportVote,
  submitFavoriteTeam,
  loadSupportData,
  loadSupportTeams,
  resetSessionScopedState: resetHomeSupportSessionState,
} = useHomeSupportData({ session })
const pageStyle = computed(() => {
  const locked = sheet.value || favoriteTeamSheetVisible.value || selectedScorerMatch.value || selectedPulseMatch.value || selectedStandingsTeam.value
  return navigationPageStyle.value + (locked ? 'overflow: hidden;' : 'overflow: visible;')
})
const { saleStartAt: ticketSaleStartAt, loadTicketSaleMatches } = useHomeTicketSale(
  computed(() => supportProfile.value?.next_match ?? null),
)
const fanEntriesTeam = computed(() => resolveHomeFanTeam({
  hasAuthToken:hasAuthToken.value, supportLoading:supportLoading.value, profile:supportProfile.value,
}))
const currentSeason = computed(() => overview.value?.current_season ?? new Date().getFullYear())
const table = ref<StandingsTableEntry[]>([])
const teamStanding = computed(() => table.value.find(t => t.team_id === fanEntriesTeam.value.teamId))
const offSeason = computed(() => seasonFinished(
  currentSeason.value, overview.value?.total_teams ?? 0, rounds.value, table.value,
  liveMatches.value, supportProfile.value?.next_match ?? null,
))
const logos = computed(() => {
  const urls: Record<string,string> = {}
  for (const team of table.value) urls[team.team_name] = team.avatar_storage_url || ''
  for (const m of liveMatches.value) {
    if (m.home_team_avatar) urls[m.home_team_name] = m.home_team_avatar
    if (m.away_team_avatar) urls[m.away_team_name] = m.away_team_avatar
  }
  return urls
})
const values = shallowRef<PlayerValue[]>([])
const valuesLoading = ref(false)
const leaders = computed(() => values.value.slice(0,3))
const squad = computed(() => values.value.filter(p => p.team_id === fanEntriesTeam.value.teamId))
function selectPlayer(player:PlayerValue) {
  selectedPlayer.value = player
  sheet.value = 'player'
}
function closeSeasonSheet() {
  sheet.value = null
  selectedPlayer.value = null
}
watch([session.revision, currentSeason, offSeason], closeSeasonSheet)
// 比赛当天或开票当天首页显示时分秒倒计时，此时按秒刷新时钟；其余时间每分钟刷新即可。
const homeMatchNow = useHomeMatchClock(
  (now) => resolveHomeSupportMatchCountdownClock(supportProfile.value?.next_match ?? null, now) !== null
    || resolveHomeTicketSaleCountdownClock(ticketSaleStartAt.value, now) !== null,
)
// 后台静默恢复/登录/退出发布 currentUser 后，助力面板（私有）随会话刷新，无需重新进入页面；
// 会话身份变化（revision）先同步清掉旧账号私有缓存，跨账号不沿用。
// 单一组合 watch 保证同一次发布里 reset 先于 load，且多次 revision 递增只触发一轮。
const homeSessionSync = createHomeSessionSync({
  loadSupportData: () => loadSupportData(),
  resetSessionScopedState: resetHomeSupportSessionState,
})
watch([session.revision, session.currentUser], ([revision, user], [previousRevision, previousUser]) => {
  if (revision !== previousRevision) {
    homeSessionSync.handleSessionRevisionChange()
  }
  // 只有真正发布了新用户（引用变化）才刷新私有数据：beginAuthIntent 只递增 revision、
  // currentUser 仍是旧账号，此时不能发旧 token 的私有请求。
  if (user !== previousUser) {
    homeSessionSync.handleSessionUserPublished(user)
  }
})

const standings = computed<OverviewStanding[]>(() => table.value.length ? table.value.slice(0,4) : overview.value?.standings_top ?? [])
const scorers = computed<OverviewPlayer[]>(() => overview.value?.top_scorers ?? [])
const recentMatches = computed(() => overview.value?.recent_matches ?? [])
const pulseMatches = computed(() => resolveHomePulseMatches(liveMatches.value, recentMatches.value))
const teamMatch = computed(() => {
  const { teamId, teamName } = fanEntriesTeam.value
  return resolveHomePulseLeadMatch(
    liveMatches.value.filter(m => m.home_team_id === teamId || m.away_team_id === teamId),
    recentMatches.value.filter(m => m.home_team_name === teamName || m.away_team_name === teamName),
  ) ?? undefined
})
const selectedStandingsTeamMatches = computed<HomeTeamSeasonMatch[]>(() => {
  if (!selectedStandingsTeam.value || !allSeasonMatches.value) {
    return []
  }

  return resolveHomeTeamSeasonMatches(selectedStandingsTeam.value, allSeasonMatches.value)
})
const supportFavoriteTeam = computed(() => supportProfile.value?.favorite_team ?? null)
const {
  edition: topicEdition,
  loading: topicsLoading,
  errorMessage: topicsErrorMessage,
  load: loadDailyTopics,
} = useHomeDailyTopics()
const topicAudio = useDailyTopicAudio(topicEdition)

function openDailyTopic(id: string) { uni.navigateTo({ url: topicDetailUrl(id) }) }
function openMoreTopics() { uni.navigateTo({ url: '/pages/topics/index' }) }

function showScorerMatch(playerName: string, match: PlayerMatchGoals) {
  selectedScorerMatch.value = { playerName, match }
}

onShareAppMessage(() => ({
  title: offSeason.value ? fanEntriesTeam.value.teamName + ' · 中超赛季回顾' : '足球洞察 · ' + fanEntriesTeam.value.teamName + '主队赛况',
  path: buildSharePath('/pages/home/index', 'home'),
}))

onShareTimeline(() => ({
  title: offSeason.value ? fanEntriesTeam.value.teamName + ' · 中超赛季回顾' : '足球洞察 · ' + fanEntriesTeam.value.teamName + '主队赛况',
  query: buildShareQuery('home'),
}))

function openPulseMatchTechStats(match: HomePulseLeadMatch) {
  if (!resolveHomePulseTechStats(match).length) {
    uni.showToast({ title: '这场比赛暂时还没有技术统计', icon: 'none' })
    return
  }

  selectedPulseMatch.value = match
}

function openSeasonMatchDetail(match: HomeTeamSeasonMatch) {
  selectedPulseMatch.value = toHomeTeamSeasonPulseMatch(match)
}

function closePulseMatchTechStats() {
  selectedPulseMatch.value = null
}

async function ensureAllSeasonMatchesLoaded() {
  if (allSeasonMatches.value || teamSeasonMatchesLoading.value) {
    return
  }

  teamSeasonMatchesLoading.value = true
  teamSeasonMatchesErrorMessage.value = ''

  try {
    const season = currentSeason.value
    const availableRounds = rounds.value.length ? rounds.value : await getAvailableRounds(season)
    if (season !== currentSeason.value) return
    if (!rounds.value.length) {
      rounds.value = availableRounds
    }

    const responses = await Promise.all(
      availableRounds.map((round) =>
        getMatches({ mode: 'round', season, roundNumber: round.round_number }),
      ),
    )

    if (season !== currentSeason.value) return
    const matchMap = new Map<number, MatchCard>()
    for (let i = 0; i < responses.length; i += 1) {
      const matches = responses[i].matches
      for (let j = 0; j < matches.length; j += 1) {
        const match = matches[j]
        matchMap.set(match.match_id, match)
      }
    }

    allSeasonMatches.value = Array.from(matchMap.values())
  } catch (error) {
    teamSeasonMatchesErrorMessage.value = extractApiErrorMessage(error, '球队赛季战绩加载失败，请稍后重试。')
  } finally {
    teamSeasonMatchesLoading.value = false
  }
}

async function openStandingsRowSheet(row: { key: string | number }) {
  const team = standings.value.find(item => item.team_id === row.key)
  if (!team) {
    return
  }

  selectedStandingsTeam.value = team
  await ensureAllSeasonMatchesLoaded()
}

function closeStandingsTeamSheet() {
  selectedStandingsTeam.value = null
  teamSeasonMatchesErrorMessage.value = ''
}

let lastRefresh = 0
async function loadPage() {
  const revision = ++homeLoadRevision
  lastRefresh = Date.now()
  const request = { mode:'live' as const, season:currentSeason.value, roundNumber:null }
  void runtimeConfig.ensureRuntimeConfig()
  // 轮次跟随后端的赛季年份，跨年休赛时仍能读取上赛季。
  const summary = getOverview(request)
  const [info, matches, rankings, schedule] = await Promise.allSettled([
    summary, getMatches(request), getRankings(request),
    summary.then(data => getAvailableRounds(data.current_season)),
  ])
  if (revision !== homeLoadRevision) return
  if (info.status === 'rejected') {
    errorMessage.value = extractApiErrorMessage(info.reason, '首页数据加载失败')
    return
  }
  const season = info.value.current_season
  const changed = season !== currentSeason.value
  if (changed) {
    allSeasonMatches.value = null
    closeStandingsTeamSheet()
    closePulseMatchTechStats()
    selectedScorerMatch.value = null
    values.value = []
  }
  errorMessage.value = ''
  overview.value = info.value
  if (matches.status === 'fulfilled' && matches.value.current_season === season) liveMatches.value = matches.value.matches
  else if (changed) liveMatches.value = []
  if (rankings.status === 'fulfilled' && rankings.value.current_season === season) table.value = homeStandingsTable(rankings.value.standings_tables)
  else if (changed) table.value = []
  if (schedule.status === 'fulfilled') rounds.value = schedule.value
  else if (changed) rounds.value = []
}
watch([overview, offSeason], () => { void loadValues() })

let valueRevision = 0
async function loadValues() {
  const revision = ++valueRevision
  valuesLoading.value = true
  try {
    const players = await getPlayerValues(!offSeason.value, true)
    if (revision === valueRevision) values.value = players
  } catch (error) {
    console.warn('[home] 身价数据加载失败',error)
  } finally {
    if (revision === valueRevision) valuesLoading.value = false
  }
}

watch(homeMatchNow, now => {
  if (now - lastRefresh < 300_000) return
  void loadPage()
  void loadSupportData()
})
function handleSupportLogin() {
  rememberPostLoginRedirect({
    type: 'switchTab',
    url: '/pages/home/index',
  })
  uni.switchTab({
    url: '/pages/user/index',
  })
}

let teamOpenRevision = 0
async function openFavoriteTeamSheet() {
  if (!hasAuthToken.value) return handleSupportLogin()
  const revision = ++teamOpenRevision
  const sessionRevision = session.revision.value
  await loadSupportTeams()
  if (revision !== teamOpenRevision || sessionRevision !== session.revision.value) return
  selectedFavoriteTeamId.value = supportFavoriteTeam.value?.team_id ?? supportTeams.value[0]?.team_id ?? null
  favoriteTeamSheetVisible.value = true
}

function closeFavoriteTeamSheet() {
  teamOpenRevision++
  favoriteTeamSheetVisible.value = false
}
onHide(() => { closeFavoriteTeamSheet(); closeSeasonSheet() })

async function handleConfirmFavoriteTeam() {
  const teamId = selectedFavoriteTeamId.value
  if (!teamId) {
    uni.showToast({ title: '请先选择一支主队', icon: 'none' })
    return
  }

  try {
    // 写操作身份从 submit 调用瞬间（PUT 发出前）建立；返回 false = 等待期间会话已切换，
    // 旧写成功不得关闭新账号的 sheet/toast，也不得 force 刷新替换新账号在途的读取。
    const completed = await submitFavoriteTeam(teamId)
    if (!completed) {
      return
    }
    closeFavoriteTeamSheet()
    uni.showToast({ title: '主队已更新', icon: 'success' })
    // 写后强制刷新：不与写前在途的 profile GET 合并——旧快照迟到后不能覆盖刚写入的选择。
    await loadSupportData({ force: true })
  } catch (error) {
    uni.showToast({ title: extractApiErrorMessage(error, '主队设置失败'), icon: 'none' })
  }
}

function openSupportMatch() {
  const nextMatch = supportProfile.value?.next_match
  if (!nextMatch) {
    return
  }

  uni.navigateTo({
    url: `/pages/support/index?matchId=${nextMatch.match_id}`,
  })
}

async function handleHomeSupportVote(teamId: number) {
  const canceling = supportProfile.value?.next_match?.viewer.supported_team_id === teamId
  try {
    const completed = await submitSupportVote(teamId)
    if (completed) uni.showToast({ title: canceling ? '已取消助力' : '助力成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: extractApiErrorMessage(error, canceling ? '取消失败，请稍后重试' : '助力失败，请稍后重试'), icon: 'none' })
  }
}

function openTool(key:'tactics'|'transfer'|'director') {
  const teamId = fanEntriesTeam.value.teamId
  const url = key === 'tactics' ? buildTacticsEntryUrl(teamId)
    : key === 'transfer' ? buildTransferEntryUrl('stay') : '/pages/director/index?team_id=' + teamId
  uni.navigateTo({ url })
}
function openRankings() { uni.switchTab({ url:'/pages/rankings/index' }) }
const tabs = [{key:'standings',label:'积分榜'},{key:'top_scorers',label:'射手榜'}]
const ranking = ref('standings')
const { visibleBlocks, pageBackgroundImageUrl, isBlockVisible, refreshLayout } = usePageLayout('home')
const bothTables = computed(() => isBlockVisible('standings') && isBlockVisible('top_scorers'))
const heroBlock = computed(() => visibleBlocks.value.find(b => b.key==='my_team_support'))
const feedBlocks = computed(() => visibleBlocks.value.filter(b => {
  if (b.key==='my_team_support') return false
  if (b.key==='story_pulse') return offSeason.value || pulseMatches.value.length > 0
  if (b.key==='top_scorers') return !bothTables.value && scorers.value.length > 0
  if (b.key==='standings') return standings.value.length > 0
  return true
}))

onShow(() => {
  reportPageActivity('home')
  // #ifdef MP-WEIXIN
  void miniReview.ensureMiniReviewReady()
  // #endif
  void refreshLayout()
  const pending = [loadPage(), loadDailyTopics(), loadSupportData()]
  void loadTicketSaleMatches()
  if (!homeInitialSettled.value) {
    void Promise.allSettled(pending).then(() => { homeInitialSettled.value = true })
  }
})
</script>

<style scoped lang="css">
.home-page-shell {
  min-height: 100vh;
  position: relative;
}

.page-scroll {
  padding-top: var(--fi-brand-nav-height);
  position: relative;
  z-index: 1;
  box-sizing: border-box;
}

.feed {
  position:relative;
  padding:var(--fi-space-32) var(--fi-space-32) var(--fi-space-48);
  display:flex;
  flex-direction:column;
  gap:var(--fi-space-36);
  background:var(--fi-color-surface);
}
.overlap {
  border-radius:var(--fi-radius-xl) var(--fi-radius-xl) 0 0;
  margin-top:calc(-1 * var(--fi-space-36));
}
.translucent { background:var(--fi-color-surface-frosted); }
.section { display:grid; gap:var(--fi-space-20); grid-template-columns:minmax(0,1fr); }
.more,.club,.error { font-size:var(--fi-font-24); color:var(--fi-color-text-secondary); }
.club { display:flex; align-items:center; gap:var(--fi-space-10); }
.club image { width:var(--fi-space-36); height:var(--fi-space-36); }
.error { color:var(--fi-color-danger); }
</style>
