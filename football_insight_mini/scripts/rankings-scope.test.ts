import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { VALUE_SLUG } from '../src/utils/playerValues'
import { defaultFilters, rankedValues } from '../src/pages/rankings/playerValues'

function setup(name: string, overrides: Record<string, unknown>, emit: (...args: unknown[]) => void, props = {}) {
  const file = new URL(`../src/pages/rankings/${name}.vue`, import.meta.url)
  const compiled = compileScript(parse(readFileSync(file, 'utf8')).descriptor, { id: name })
  const js = ts.transpileModule(compiled.content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const output: any = {}
  const imports = {
    ...vue, VALUE_SLUG, defaultFilters, rankedValues, onMounted() {}, onShow() {}, onHide() {},
    usePageLayout: () => ({ visibleBlocks: vue.ref([{ key: 'rankings_surface' }]) }),
    ...overrides,
  }
  new Function('require', 'exports', 'uni', js)(() => imports, output, overrides.uni)
  return output.default.setup({ valueRequest: 1, teams: [], ...props }, { emit, expose() {} })
}

test('球员详情打开所属球队的独立身价榜，保留原榜筛选，队内重排和重置不混入其他球队', () => {
  const urls: string[] = []
  const uni = { navigateTo: ({ url }: { url: string }) => urls.push(url) }
  const events: unknown[][] = []
  const source = setup('MarketValueBoard', { uni }, (...args) => events.push(args))
  const player = { team_id: 77680, team_name: '成都蓉城', player_id: 1, market_value_eur: 700000, country: '中国', position: 'FW' }
  source.apply({ group: '本土', position: 'FW' })
  source.selectPlayer(player)
  source.showClub()
  source.showClub()
  expect(events).toEqual([['lock', true], ['lock', false]])
  expect(urls).toEqual(['/pages/rankings/club-values?team=77680'])
  expect(source.filters.value).toEqual({ group: '本土', position: 'FW', teamId: null })

  const query = Object.fromEntries(new URL(urls[0], 'https://test.local').searchParams)
  const page = setup('club-values', {
    useNavigationLayout: () => ({}),
    onLoad: (load: (query: object) => void) => load(query),
  }, () => {})
  const club = setup('MarketValueBoard', { uni }, () => {}, { clubId: page.clubId.value })
  club.players.value = [
    player,
    { ...player, player_id: 2, market_value_eur: 900000, country: '巴西', position: 'MF' },
    { ...player, player_id: 3, market_value_eur: 1100000, team_id: 153, team_name: '山东泰山' },
  ]
  expect(club.teamLabel.value).toBe('成都蓉城')
  expect(club.rows.value.map((p: any) => [p.player_id, p.rank])).toEqual([[2, 1], [1, 2]])
  club.apply({ position: 'FW' })
  expect(club.board.value.total).toBe(1)
  club.apply(defaultFilters())
  expect(club.board.value.total).toBe(2)
  expect(club.filtered.value).toBe(false)
  club.selectPlayer(player)
  club.showClub()
  expect(urls).toHaveLength(1)
  club.openQuiz()
  expect(urls[1]).toBe('/pages/value-challenge/index?team=77680')
})

test('从身价榜切到球队榜时，卸载不向已被复用的微信事件绑定发送解锁通知', async () => {
  let detach: (() => void) | undefined
  let requests = 0
  const pageEvents: unknown[][] = []
  const page = setup('RankingsContent', {
    sortStandingsPreviewTables: () => [],
    getAvailableRounds: async () => { requests++; return [] },
  }, (...args) => pageEvents.push(args))
  const emitted: unknown[][] = []
  const board = setup('MarketValueBoard', {
    onBeforeUnmount: (fn: () => void) => { detach = fn },
  }, (...args) => emitted.push(args))

  await vue.nextTick()
  expect(page.showValueBoard.value).toBe(true)
  board.open('rules')
  board.close()
  expect(emitted).toEqual([['lock', true], ['lock', false]])
  emitted.length = 0
  page.scope.value = 'team'
  await vue.nextTick()
  detach?.()
  expect(emitted).toEqual([])
  expect(pageEvents).toContainEqual(['value-lock', false])

  // 旧版微信产物中，子组件的 lock(false) 会落到新列表的 open-team。
  await page.openRankingTeamSheet(false)
  expect(page.selectedRankingTeam.value).toBeNull()
  expect(requests).toBe(0)
  const team = { team_id: 153, team_name: '山东泰山', rank_no: 4, score_value: '47' }
  await page.openRankingTeamSheet(team)
  expect(page.selectedRankingTeam.value.team).toEqual(team)
  expect(requests).toBe(1)
  page.closeRankingTeamSheet()
  await vue.nextTick()
  expect(page.selectedRankingTeam.value).toBeNull()
})
