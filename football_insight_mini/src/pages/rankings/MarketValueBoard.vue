<template>
  <view class="values">
    <view class="heading" @tap="open('rules')">
      <text class="title">中超球员身价榜</text><text class="info">i</text>
      <text class="muted end">德转{{ latest ? ' · ' + latest.slice(5).replace('-', '/') + ' 同步' : '' }}</text>
    </view>
    <view v-if="loading && !players.length" class="notice loading">正在加载身价榜…</view>
    <view v-else-if="failed || !players.length" class="notice" @tap="load">
      {{ failed ? '加载失败，点击重试' : '暂无身价数据，点击刷新' }}
    </view>
    <template v-else>
      <view class="filters">
        <view v-for="g in groups" :key="g" class="chip" :class="{ active: filters.group === g }" @tap="apply({ group: g })">{{ g }}</view>
        <view class="chip picker end" :class="{ active: !!filters.teamId }" @tap="open('team')">{{ teamLabel }}<text class="caret" /></view>
        <view class="chip picker" :class="{ active: !!filters.position }" @tap="open('position')">
          <PositionBadge v-if="filters.position" :position="filters.position" /><text v-else>位置</text><text class="caret" />
        </view>
      </view>
      <view v-if="board.leaders.length" class="stage">
        <image class="stadium" :src="stadium" mode="scaleToFill" />
        <view v-for="p in board.leaders" :key="p.player_id" class="leader" :class="'place-' + p.rank" @tap="selectPlayer(p)">
          <view class="portrait">
            <image v-if="p.rank === 1" class="crown" :src="crown" mode="aspectFit" />
            <view class="face"><FiAvatar :src="p.avatar_url" :name="p.player_name" :size="240" /></view>
            <text class="medal">{{ p.rank }}</text>
          </view>
          <text class="name">{{ p.player_name }}</text>
          <view class="team"><PositionBadge :position="p.position" /><text>{{ p.team_name }}</text></view>
          <view class="amount">{{ p.amount }}<text class="unit">万欧</text></view>
        </view>
      </view>
      <view v-if="rows.length" class="labels">
        <text class="number">排名</text><text>球员 · {{ board.total }} 人</text><text class="end">身价 ↓</text>
      </view>
      <view v-for="p in rows" :key="p.player_id" class="row" hover-class="pressed" @tap="selectPlayer(p)">
        <text class="number">{{ p.rank }}</text>
        <view class="face"><FiAvatar :src="p.avatar_url" :name="p.player_name" :size="96" lazy /></view>
        <view class="copy">
          <view class="name"><PositionBadge :position="p.position" /><text>{{ p.player_name }}</text></view>
          <text class="muted club">{{ p.team_name }}</text>
        </view>
        <view class="amount end">{{ p.amount }}<text class="unit muted">万欧</text></view>
        <image class="arrow" :src="arrow" mode="aspectFit" />
      </view>
      <view v-if="!board.total" class="notice">没有符合条件的球员</view>
      <view v-if="rows.length < board.rows.length" class="more" @tap="limit += batch">查看更多</view>
      <view v-else-if="filtered" class="more" @tap="apply(defaultFilters())">重置筛选</view>
    </template>

    <FiBottomSheet :visible="visible" :title="titles[sheet]" fit-content height="78vh" :z-index="100" respect-window-bottom @close="close">
      <view v-if="sheet === 'rules'" class="rules">
        <text>只统计当前赛季中超现役名单中有德转身价的球员。身价是市场估值，不代表实际转会费。</text>
        <text>按身价降序，同价并列，后续名次顺延。筛选后重新排名，详情保留中超、队内和同位置排名。</text>
        <text>本土和外援按名单的国家或地区区分，港澳台球员归入本土。位置沿用「我来当总监」的现役名单分组。</text>
        <text>Transfermarkt（德转）{{ latest ? ' · 最近同步于 ' + latest : '' }}</text>
      </view>
      <view v-else-if="sheet === 'team'" class="choices">
        <view class="option" :class="{ active: !filters.teamId }" @tap="apply({ teamId: null })">全部球队</view>
        <view v-for="team in teamOptions" :key="team.team_id" class="option" :class="{ active: filters.teamId === team.team_id }" @tap="apply({ teamId: team.team_id })">
          <image v-if="team.avatar_storage_url" class="crest" :src="team.avatar_storage_url" mode="aspectFit" />{{ team.team_name }}
        </view>
      </view>
      <view v-else-if="sheet === 'position'" class="choices">
        <view class="option" :class="{ active: !filters.position }" @tap="apply({ position: null })">全部位置</view>
        <view v-for="pos in positions" :key="pos" class="option" :class="{ active: filters.position === pos }" @tap="apply({ position: pos })">
          <PositionBadge :position="pos" /><text v-if="filters.position === pos">✓</text>
        </view>
      </view>
      <view v-else-if="selected" class="details">
        <view class="profile">
          <view class="face"><FiAvatar :src="selected.avatar_url" :name="selected.player_name" :size="240" /></view>
          <view>
            <view class="name"><PositionBadge :position="selected.position" />{{ selected.player_name }}</view>
            <text class="muted club">{{ profile }}</text>
          </view>
        </view>
        <view class="worth">德转身价<view class="amount end">{{ formatValue(selected.market_value_eur) }}<text class="unit">万欧</text></view></view>
        <view class="ranks">
          <view v-for="item in ranks" :key="item.label" class="rank">
            <text class="muted">{{ item.label }}</text><text>第 {{ item.rank }} 名</text>
          </view>
        </view>
        <text class="muted">按全部有估值的中超球员排名，同身价并列。</text>
        <view class="primary" @tap="showClub">查看{{ selected.team_name }}身价榜</view>
      </view>
    </FiBottomSheet>
  </view>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { onHide } from '@dcloudio/uni-app'
import FiAvatar from '../../components/FiAvatar.vue'
import FiBottomSheet from '../../components/FiBottomSheet.vue'
import PositionBadge from './components/PositionBadge.vue'
import { getPlayerValues } from '../../api/playerValues'
import type { PlayerValue } from '../../types/playerValue'
import type { StandingsTableEntry } from '../../types/insight'
import { formatValue } from '../../utils/playerValues'
import { defaultFilters, groups, playerRanks, positions, rankedValues, type ValueFilters } from './playerValues'
import arrow from '../../static/rankings/chevron-right.svg'
import stadium from '../../static/rankings/value-stadium.svg'
import crown from '../../static/rankings/value-crown.svg'

const props = defineProps<{ teams: StandingsTableEntry[]; valueRequest?: number }>()
const emit = defineEmits<{ (event: 'lock', locked: boolean): void; (event: 'focus'): void }>()
const players = shallowRef<PlayerValue[]>([])
const loading = ref(true)
const failed = ref(false)
const batch = 30
const limit = ref(batch)
const filters = ref(defaultFilters())
const filtered = computed(() => filters.value.group !== '全部' || !!filters.value.teamId || !!filters.value.position)
const board = computed(() => rankedValues(players.value, filters.value))
const rows = computed(() => board.value.rows.slice(0,limit.value))
const latest = computed(() => players.value.reduce((date,p) => p.synced_on && p.synced_on > date ? p.synced_on : date,''))
const teamOptions = computed(() => {
  const map = new Map(props.teams.map(t => [t.team_id, { team_id: t.team_id, team_name: t.team_name, avatar_storage_url: t.avatar_storage_url }]))
  for (const p of players.value) {
    if (!map.has(p.team_id)) map.set(p.team_id, { team_id: p.team_id, team_name: p.team_name, avatar_storage_url: null })
  }
  return Array.from(map.values())
})
const teamLabel = computed(() => teamOptions.value.find(t => t.team_id === filters.value.teamId)?.team_name ?? '球队')
const titles = { rules: '排名规则', position: '选择位置', team: '选择球队', player: '球员详情' }
const sheet = ref<keyof typeof titles>('rules')
const visible = ref(false)
const selected = ref<PlayerValue | null>(null)
const ranks = computed(() => selected.value ? playerRanks(players.value, selected.value) : [])
const profile = computed(() => {
  const p = selected.value
  return p ? [p.team_name, p.shirt_number ? p.shirt_number+' 号' : '', p.age ? p.age+' 岁' : ''].filter(Boolean).join(' · ') : ''
})

async function load() {
  loading.value = true
  failed.value = false
  try {
    players.value = await getPlayerValues()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

function open(kind: keyof typeof titles) {
  sheet.value = kind
  visible.value = true
  emit('lock',true)
}

function close() {
  visible.value = false
  emit('lock',false)
}

function selectPlayer(player: PlayerValue) {
  selected.value = player
  open('player')
}

function apply(change: Partial<ValueFilters>) {
  filters.value = { ...filters.value, ...change }
  limit.value = batch
  close()
}

function showClub() {
  if (!selected.value) return
  apply({ ...defaultFilters(), teamId: selected.value.team_id })
  emit('focus')
}

onMounted(load)
watch(() => props.valueRequest, () => {
  apply(defaultFilters())
  if (!loading.value) void load()
})
onHide(close)
onBeforeUnmount(close)
</script>
<style scoped>
.values { min-width: 0; color: var(--fi-color-text-strong); }
/* 数据到达前为列表保留一屏，使首页跳转时的锚点不受页面最大滚动距离限制。 */
.loading { min-height: calc(100vh - var(--fi-brand-nav-height)); }
.heading,.filters,.labels,.row,.profile,.name,.team,.ranks,.worth,.option,.chip { display: flex; align-items: center; }
.heading,.name,.team { gap: var(--fi-space-10); }
.title { font-size: var(--fi-font-36); font-weight: var(--fi-weight-extrabold); }
.info { text-align: center; color: var(--fi-color-text-muted); border: var(--fi-border-width) solid currentColor; border-radius: var(--fi-radius-round); width: var(--fi-space-30); line-height: var(--fi-space-30); font-size: var(--fi-font-22); }
.muted,.labels,.number { color: var(--fi-color-text-muted); font-size: var(--fi-font-22); }
.end { margin-left: auto; }
.filters { gap: var(--fi-space-4); margin: var(--fi-space-16) 0 var(--fi-space-20); }
.chip,.option,.more { justify-content: center; border-radius: var(--fi-radius-sm); color: var(--fi-color-text-secondary); font-size: var(--fi-font-24); }
.chip { padding: 0 var(--fi-space-14); height: var(--fi-space-64); white-space: nowrap; }
.picker,.option,.more { background: var(--fi-color-page-soft); }
.picker { gap: var(--fi-space-12); }
.caret { width: var(--fi-space-10); height: var(--fi-space-10); transform: rotate(45deg); border-right: 2rpx solid; border-bottom: 2rpx solid; margin-bottom: var(--fi-space-6); }
.active { color: var(--fi-color-primary); background: var(--fi-color-primary-soft); font-weight: var(--fi-weight-bold); }
.stage,.worth { background: var(--fi-value-stage); color: var(--fi-color-surface); border-radius: var(--fi-radius-md); }
.stage { position: relative; display: flex; align-items: flex-end; padding: var(--fi-space-56) var(--fi-space-6) var(--fi-space-24); overflow: hidden; }
.stadium { position: absolute; inset: 0; width: 100%; height: 100%; }
.leader { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; --medal: var(--fi-value-silver); }
.place-1 { --medal: var(--fi-value-gold); }
.place-3 { --medal: var(--fi-value-bronze); }
.face { width: var(--fi-space-72); height: var(--fi-space-72); flex-shrink: 0; overflow: hidden; border-radius: var(--fi-radius-round); background: var(--fi-color-page-soft); }
.portrait { position: relative; margin-bottom: var(--fi-space-20); }
.portrait .face { width: 106rpx; height: 106rpx; border: var(--fi-space-4) solid var(--medal); }
.place-1 .face { width: 130rpx; height: 130rpx; }
.medal,.crown { position: absolute; left: 50%; transform: translateX(-50%); }
.crown { width: var(--fi-space-44); height: var(--fi-space-30); top: -38rpx; }
.medal { bottom: -10rpx; background: var(--medal); color: var(--fi-color-text-primary); font-size: var(--fi-font-24); font-weight: var(--fi-weight-black); font-style: italic; border-radius: var(--fi-radius-xs); min-width: var(--fi-space-40); line-height: var(--fi-space-32); text-align: center; }
.name { font-weight: var(--fi-weight-bold); font-size: var(--fi-font-28); }
.leader .name { max-width: 100%; white-space: nowrap; overflow: hidden; display: block; text-overflow: ellipsis; }
.team { font-size: var(--fi-font-22); color: var(--fi-value-silver); margin: var(--fi-space-6) 0; }
.amount,.number { font-weight: var(--fi-weight-extrabold); font-variant-numeric: tabular-nums; }
.amount { font-size: var(--fi-font-36); white-space: nowrap; }
.unit { margin-left: var(--fi-space-6); font-size: var(--fi-font-22); font-weight: var(--fi-weight-medium); }
.place-1 .amount,.worth .amount { color: var(--fi-value-gold); font-size: var(--fi-font-44); }
.labels,.row { gap: var(--fi-space-16); }
.labels { padding: var(--fi-space-24) var(--fi-space-48) var(--fi-space-14) 0; }
.number { width: var(--fi-space-56); text-align: center; flex-shrink: 0; }
.row { min-height: 120rpx; border-top: var(--fi-border-divider); }
.row .number { font-size: var(--fi-font-28); }
.copy { min-width: 0; }
.club { display: block; margin-top: var(--fi-space-6); }
.arrow { width: var(--fi-space-32); height: var(--fi-space-32); }
.more,.notice { text-align: center; padding: var(--fi-space-28) 0; }
.notice,.rules { color: var(--fi-color-text-secondary); font-size: var(--fi-font-26); }
.rules,.details { display: grid; gap: var(--fi-space-24); line-height: var(--fi-leading-relaxed); }
.choices { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: var(--fi-space-14); }
.option { height: var(--fi-space-84); gap: var(--fi-space-10); font-size: var(--fi-font-28); }
.crest { width: var(--fi-space-40); height: var(--fi-space-40); }
.profile { gap: var(--fi-space-24); }
.profile .face { width: 124rpx; height: 124rpx; }
.profile .name { font-size: var(--fi-font-40); }
.worth { padding: var(--fi-space-20) var(--fi-space-32); font-weight: var(--fi-weight-bold); }
.rank { flex: 1; text-align: center; display: grid; font-size: var(--fi-font-32); font-weight: var(--fi-weight-bold); }
.primary { text-align: center; background: var(--fi-color-primary); color: var(--fi-color-surface); font-size: var(--fi-font-28); border-radius: var(--fi-radius-sm); padding: var(--fi-space-24); }
.pressed { opacity: .72; }
</style>
