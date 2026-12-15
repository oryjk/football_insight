import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { VALUE_SLUG } from '../src/utils/playerValues'
import { defaultFilters } from '../src/pages/rankings/playerValues'

function setup(name: string, overrides: Record<string, unknown>, emit: (...args: unknown[]) => void) {
  const file = new URL(`../src/pages/rankings/${name}.vue`, import.meta.url)
  const compiled = compileScript(parse(readFileSync(file, 'utf8')).descriptor, { id: name })
  const js = ts.transpileModule(compiled.content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const output: any = {}
  const imports = {
    ...vue, VALUE_SLUG, defaultFilters, onMounted() {}, onShow() {}, onHide() {},
    usePageLayout: () => ({ visibleBlocks: vue.ref([{ key: 'rankings_surface' }]) }),
    ...overrides,
  }
  new Function('require', 'exports', js)(() => imports, output)
  return output.default.setup({ valueRequest: 1 }, { emit, expose() {} })
}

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
