import { expect, test } from 'bun:test'
import { homeStandingsTable, seasonFinished } from './homeSeason'
import type { RoundReference, StandingsTableEntry, MatchCard } from '../../types/insight'
import type { SupportMatchDetail } from '../../types/support'

const rounds = Array.from({ length: 30 }, (_, i):RoundReference => ({
  season: 2026, round_number: i + 1, status: 'completed', finalized_at: null, total_matches: 8, completed_matches: 8,
}))
const finished = Array.from({ length: 16 }, () => ({played:30} as StandingsTableEntry))
test('休赛期需要整个赛季完赛，不能用部分轮次或主队没有下一场来推断', () => {
  expect(seasonFinished(2026,16,rounds,[],[],null)).toBe(true)
  expect(seasonFinished(2026,16,[],finished,[],null)).toBe(true)
  expect(seasonFinished(2026,16,rounds.slice(0,29),[],[],null)).toBe(false)
  expect(seasonFinished(2026,16,[],[],[],null)).toBe(false)
  expect(seasonFinished(2027,16,rounds,[],[],null)).toBe(false)
})
test('延期、进行中、待赛和新赛季助力优先于旧赛季统计', () => {
  for(const status of ['postponed','live','scheduled']) {
    expect(seasonFinished(2026,16,rounds,finished,[{status} as MatchCard],null)).toBe(false)
  }
  expect(seasonFinished(2026,16,[{...rounds[0],completed_matches:7}],finished,[],null)).toBe(false)
  expect(seasonFinished(2026,16,rounds,finished,[],{season:2027} as SupportMatchDetail)).toBe(false)
})
test('使用含罚分积分榜，避免误取无罚分榜', () => {
  expect(homeStandingsTable([{slug:'standings_without_penalty',entries:[]},{slug:'standings_with_penalty',entries:finished}])).toBe(finished)
})
