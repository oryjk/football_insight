<template>
  <view class="page-root" :class="{ 'page-root--embedded': embedded }">
    <FiPageBackdrop v-if="!embedded" :image-url="pageBackgroundImageUrl" />
    <view class="page-scroll" :class="{ 'page-scroll--locked': selectedRankingTeam || selectedRankingPlayer || selectedStandingsTable || selectedGoalMatch }">
      <view class="page">
      <RankingsSkeleton v-if="loading" />

      <view v-else-if="errorMessage" class="state-card state-card--error">
        <text>{{ errorMessage }}</text>
      </view>

      <template v-else-if="rankings">
        <template v-for="block in rankingsBlocks" :key="block.key">
          <FiLayoutBlock
            v-if="block.key === 'rankings_standings' && previewStandingsTables.length"
            :background-image-url="block.background_image_url"
          >
            <RankingsStandingsLauncher
              :tables="previewStandingsTables"
              @open="openStandingsSheet"
            />
          </FiLayoutBlock>

          <FiLayoutBlock
            v-else-if="block.key === 'rankings_surface'"
            :background-image-url="block.background_image_url"
          >
            <RankingsSurfacePanel
              v-model:scope="scope"
              v-model:standings-ranking-mode="standingsRankingMode"
              v-model:active-category-slug="activeCategorySlug"
              :rankings="rankings"
              :value-request="valueRequest"
              :focus-request="focusRequest"
              @open-team="openRankingTeamSheet"
              @open-player="openRankingPlayerSheet"
              @select-match="showGoalMatchDetail"
            >
              <MarketValueBoard
                v-if="showValueBoard"
                :value-request="valueRequest"
                :teams="standingsTables[0]?.entries ?? []"
                @lock="emit('value-lock', $event)"
                @focus="focusRequest++"
              />
            </RankingsSurfacePanel>
          </FiLayoutBlock>
        </template>
      </template>
      </view>
    </view>

    <FiGoalMatchDialog
      v-if="selectedGoalMatch"
      :player-name="selectedGoalMatch.playerName"
      :match="selectedGoalMatch.match"
      @close="selectedGoalMatch = null"
    />

    <RankingsTeamSeasonSheet
      v-if="selectedRankingTeam"
      :team="selectedRankingTeam.team"
      :avatar="selectedRankingTeamAvatar"
      :standing-rank-text="selectedRankingTeamStandingRankText"
      :category-score-text="selectedRankingTeamCategoryScoreText"
      :category-label-text="selectedRankingTeamCategoryLabelText"
      :matches="selectedRankingTeamMatches"
      :ability-values="selectedRankingTeamAbilityValues"
      :loading="teamSeasonMatchesLoading"
      :error-message="teamSeasonMatchesErrorMessage"
      @close="closeRankingTeamSheet"
    />

    <RankingsPlayerSheet
      v-if="selectedRankingPlayer"
      :player="selectedRankingPlayer"
      :category-label-text="selectedRankingPlayerCategoryLabelText"
      :ability-values="selectedRankingPlayerAbilityDetail.values"
      :raw-texts="selectedRankingPlayerAbilityDetail.rawTexts"
      @close="closeRankingPlayerSheet"
    />

    <RankingsPosterSheet
      v-if="selectedStandingsTable"
      :table="selectedStandingsTable"
      :season="rankings?.current_season ?? currentYear"
      :round="rankings?.round_number ?? null"
      @close="closeStandingsSheet"
      @share-cover-ready="handleShareCoverReady"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import RankingsSkeleton from './components/RankingsSkeleton.vue'
import FiGoalMatchDialog from '../../components/FiGoalMatchDialog.vue'
import FiPageBackdrop from '../../components/FiPageBackdrop.vue'
import FiLayoutBlock from '../../components/FiLayoutBlock.vue'
import { usePageLayout } from '../../composables/usePageLayout'
import RankingsStandingsLauncher from './components/RankingsStandingsLauncher.vue'
import RankingsSurfacePanel from './components/RankingsSurfacePanel.vue'
import MarketValueBoard from './MarketValueBoard.vue'
import { VALUE_SLUG } from '../../utils/playerValues'
import RankingsTeamSeasonSheet from './components/RankingsTeamSeasonSheet.vue'
import RankingsPlayerSheet from './components/RankingsPlayerSheet.vue'
import RankingsPosterSheet from './components/RankingsPosterSheet.vue'
import { getAvailableRounds, getMatches, getRankings } from '../../api/insight'
import type {
  MatchCard,
  PlayerRankingEntry,
  PlayerMatchGoals,
  RankingsViewResponse,
  RoundReference,
  StandingsTable,
  StandingsTableEntry,
  TeamRankingEntry,
} from '../../types/insight'
import { extractApiErrorMessage } from '../../utils/apiError'
import { resolveTeamSeasonMatches, type TeamSeasonMatch } from '../../utils/teamSeasonMatches'
import { sortStandingsPreviewTables } from './helpers'
import { buildPlayerAbilityDetail, buildTeamAbilityValues, TEAM_ABILITY_FALLBACK } from './ability'
import { buildStandingsPosterSharePath, buildStandingsPosterShareTitle, type StandingsRankingMode } from './poster'
import { reportPageActivity } from '../../utils/userActivity'

interface StandingsPosterSharePayload {
  title: string
  path: string
  imageUrl?: string
}

const selectedGoalMatch = ref<{ playerName: string; match: PlayerMatchGoals } | null>(null)

interface SelectedRankingTeamSheet {
  team: TeamRankingEntry
  categoryLabel: string
  metricLabel: string
}

const currentYear = new Date().getFullYear()
const emit = defineEmits<{
  (event: 'value-lock', locked: boolean): void
  (event: 'page-scroll-lock-change', locked: boolean): void
}>()
const scope = ref<'team' | 'player'>('team')
const focusRequest = ref(0)
const standingsRankingMode = ref<StandingsRankingMode>('with_penalty')
const loading = ref(true)
const errorMessage = ref('')
const rankings = ref<RankingsViewResponse | null>(null)
const activeCategorySlug = ref('')
const showValueBoard = computed(() => scope.value === 'player' && activeCategorySlug.value === VALUE_SLUG)
// 微信切榜时会复用事件绑定，身价榜卸载时再发 lock 可能命中 open-team。
watch(showValueBoard, visible => {
  if (!visible) emit('value-lock', false)
})
const selectedStandingsPosterSlug = ref<string | null>(null)
const latestPosterImagePath = ref('')
const rounds = ref<RoundReference[]>([])
const allSeasonMatches = ref<MatchCard[] | null>(null)
const teamSeasonMatchesLoading = ref(false)
const teamSeasonMatchesErrorMessage = ref('')
const pendingAutoOpenStandingsSlug = ref<string | null>(null)
const selectedRankingTeam = ref<SelectedRankingTeamSheet | null>(null)
const selectedRankingPlayer = ref<PlayerRankingEntry | null>(null)

const standingsTables = computed<StandingsTable[]>(() => rankings.value?.standings_tables ?? [])
const previewStandingsTables = computed(() => sortStandingsPreviewTables(standingsTables.value).slice(0, 2))
const selectedStandingsTable = computed(() =>
  previewStandingsTables.value.find((item) => item.slug === selectedStandingsPosterSlug.value) ?? null,
)
const selectedStandingsSharePayload = computed<StandingsPosterSharePayload | null>(() => {
  if (!selectedStandingsTable.value) {
    return null
  }

  const imageUrl = latestPosterImagePath.value || undefined
  return {
    title: buildStandingsPosterShareTitle(
      rankings.value?.current_season ?? currentYear,
      selectedStandingsTable.value,
    ),
    path: buildStandingsPosterSharePath(),
    ...(imageUrl ? { imageUrl } : {}),
  }
})
const primaryStandingsTable = computed<StandingsTable | null>(() =>
  standingsTables.value.find((table) => table.slug === 'standings_with_penalty')
  ?? standingsTables.value.find((table) => table.slug === 'standings')
  ?? standingsTables.value[0]
  ?? null,
)
const standingsEntryByTeamId = computed(() =>
  new Map((primaryStandingsTable.value?.entries ?? []).map((entry) => [entry.team_id, entry])),
)
const selectedRankingStandingsEntry = computed<StandingsTableEntry | null>(() => {
  if (!selectedRankingTeam.value) {
    return null
  }

  return standingsEntryByTeamId.value.get(selectedRankingTeam.value.team.team_id) ?? null
})
const selectedRankingTeamAvatar = computed(() =>
  selectedRankingStandingsEntry.value?.avatar_storage_url
  || selectedRankingTeam.value?.team.avatar_storage_url
  || '',
)
const selectedRankingTeamMatches = computed<TeamSeasonMatch[]>(() => {
  if (!selectedRankingTeam.value || !allSeasonMatches.value) {
    return []
  }

  return resolveTeamSeasonMatches(selectedRankingTeam.value.team, allSeasonMatches.value)
})
const teamAbilityByTeamId = computed<Map<number, number[]>>(() =>
  buildTeamAbilityValues(rankings.value?.team_categories ?? []),
)
const selectedRankingTeamAbilityValues = computed<number[]>(() => {
  if (!selectedRankingTeam.value) {
    return TEAM_ABILITY_FALLBACK
  }

  return teamAbilityByTeamId.value.get(selectedRankingTeam.value.team.team_id) ?? TEAM_ABILITY_FALLBACK
})
const selectedRankingPlayerAbilityDetail = computed(() => {
  if (!selectedRankingPlayer.value) {
    return { values: TEAM_ABILITY_FALLBACK, rawTexts: [] as string[] }
  }

  return buildPlayerAbilityDetail(rankings.value?.player_categories ?? [], selectedRankingPlayer.value.player_id)
})
const selectedRankingPlayerCategoryLabelText = computed(() => {
  if (!selectedRankingPlayer.value) {
    return ''
  }

  return `${activePlayerCategoryLabel()} 第 ${selectedRankingPlayer.value.rank_no} 名`
})
const selectedRankingTeamStandingRankText = computed(() => {
  if (selectedRankingStandingsEntry.value) {
    return `第 ${selectedRankingStandingsEntry.value.rank_no}`
  }

  return '待同步'
})
const selectedRankingTeamCategoryScoreText = computed(() => {
  if (!selectedRankingTeam.value) {
    return '-'
  }

  return `${selectedRankingTeam.value.team.score_value} ${selectedRankingTeam.value.metricLabel}`
})
const selectedRankingTeamCategoryLabelText = computed(() => {
  if (!selectedRankingTeam.value) {
    return '当前榜单'
  }

  return selectedRankingTeam.value.categoryLabel
})

watch(
  () => Boolean(selectedRankingTeam.value || selectedRankingPlayer.value || selectedStandingsTable.value || selectedGoalMatch.value),
  (locked) => {
    emit('page-scroll-lock-change', locked)
  },
)

function handleShareCoverReady(path: string): void {
  latestPosterImagePath.value = path
}

async function openStandingsSheet(slug: string): Promise<void> {
  selectedStandingsPosterSlug.value = slug
}

async function openSharedStandingsPoster(slug: string): Promise<void> {
  const table = previewStandingsTables.value.find((item) => item.slug === slug) ?? null
  if (!table) {
    pendingAutoOpenStandingsSlug.value = slug
    return
  }

  pendingAutoOpenStandingsSlug.value = null
  await openStandingsSheet(table.slug)
}

function closeStandingsSheet(): void {
  selectedStandingsPosterSlug.value = null
}

async function ensureAllSeasonMatchesLoaded(): Promise<void> {
  if (allSeasonMatches.value || teamSeasonMatchesLoading.value) {
    return
  }

  teamSeasonMatchesLoading.value = true
  teamSeasonMatchesErrorMessage.value = ''

  try {
    const currentSeason = rankings.value?.current_season ?? currentYear
    const availableRounds = rounds.value.length ? rounds.value : await getAvailableRounds(currentSeason)

    if (!rounds.value.length) {
      rounds.value = availableRounds
    }

    const responses = await Promise.all(
      availableRounds.map((round) =>
        getMatches({ mode: 'round', season: currentSeason, roundNumber: round.round_number }),
      ),
    )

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

async function openRankingTeamSheet(entry: TeamRankingEntry): Promise<void> {
  if (scope.value !== 'team' || !Number.isInteger(entry?.team_id) || entry.team_id <= 0) return
  selectedRankingTeam.value = {
    team: entry,
    categoryLabel: activeTeamCategoryLabel(),
    metricLabel: isStandingsCategory() ? '积分' : '总计',
  }
  await ensureAllSeasonMatchesLoaded()
}

function isStandingsCategory(): boolean {
  return activeCategorySlug.value === 'standings'
}

function activeTeamCategoryLabel(): string {
  const category = rankings.value?.team_categories.find((item) => item.slug === activeCategorySlug.value)
  return category?.label ?? '球队榜'
}

function activePlayerCategoryLabel(): string {
  const category = rankings.value?.player_categories.find((item) => item.slug === activeCategorySlug.value)
  return category?.label ?? '球员榜'
}

function showGoalMatchDetail(playerName: string, match: PlayerMatchGoals): void {
  selectedGoalMatch.value = { playerName, match }
}

function openRankingPlayerSheet(entry: PlayerRankingEntry): void {
  selectedRankingPlayer.value = entry
}

function closeRankingPlayerSheet(): void {
  selectedRankingPlayer.value = null
}

function closeRankingTeamSheet(): void {
  selectedRankingTeam.value = null
  teamSeasonMatchesErrorMessage.value = ''
}

async function loadPage(): Promise<void> {
  // Only the first load shows the blocking loader; later refreshes swap data in silently.
  const silent = rankings.value !== null
  if (!silent) {
    loading.value = true
  }
  errorMessage.value = ''

  try {
    const response = await getRankings({
      mode: 'live',
      season: currentYear,
      roundNumber: null,
    })

    rankings.value = response

    if (pendingAutoOpenStandingsSlug.value) {
      await openSharedStandingsPoster(pendingAutoOpenStandingsSlug.value)
    }
  } catch (error) {
    if (!silent) {
      errorMessage.value = extractApiErrorMessage(error, '榜单加载失败，请稍后重试。')
    }
  } finally {
    loading.value = false
  }
}

const props = defineProps<{ embedded?: boolean; valueRequest?: number }>()
watch(() => props.valueRequest, request => {
  if (!request) return
  scope.value = 'player'
  activeCategorySlug.value = VALUE_SLUG
}, { immediate: true })
const { visibleBlocks, pageBackgroundImageUrl } = usePageLayout('rankings')
const rankingsBlocks = computed(() => visibleBlocks.value.filter((b) => b.key.startsWith('rankings_')))

onShow(() => {
  reportPageActivity('rankings')
  void loadPage()
})

defineExpose({
  getStandingsPosterSharePayload: () => selectedStandingsSharePayload.value,
  openSharedStandingsPoster,
})
</script>

<style scoped lang="css">
.page-root { position: relative; }
.page-scroll {
  padding-top: var(--fi-brand-nav-height);
  position: relative;
  z-index: 1;
  box-sizing: border-box;
}
.page-root--embedded .page-scroll {
  padding-top: 0;
}
.page-scroll--locked {
  height: 100vh;
  overflow: hidden;
}
.page { padding: var(--fi-space-24) var(--fi-space-16) var(--fi-space-card-gap); display: flex; flex-direction: column; gap: var(--fi-space-card-gap); }
.state-card {
  background: rgba(255, 255, 255, 0.94);
  border-radius: var(--fi-component-panel-radius);
  padding: var(--fi-space-20);
  border: var(--fi-border-card);
  box-shadow: var(--fi-shadow-card);
}
.state-card--error text { font-size: var(--fi-font-28); color: #c03a2b; }
</style>
