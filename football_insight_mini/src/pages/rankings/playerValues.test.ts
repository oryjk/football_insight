import { describe, expect, test } from 'bun:test'
import type { PlayerValue } from '../../types/playerValue'
import { previewLabel } from '../../utils/playerValues'
import { defaultFilters, playerRanks, rankedValues } from './playerValues'

function player(id: number, value: number, country = '巴西'): PlayerValue {
  return {
    player_id: id, player_name: '球员'+id, team_id: id%2+1, team_name: '球队', country,
    position: id < 3 ? 'MF' : 'FW', market_value_eur: value, age: null,
    shirt_number: null, avatar_url: null, synced_on: null,
  }
}
const pool = [player(1,4000000),player(2,3500000),player(3,3500000,'中国'),player(4,375000,'中国台北'),player(5,0)]
describe('中超身价榜', () => {
  test('同价并列，跳过无估值，保留半万欧', () => {
    const result = rankedValues(pool,defaultFilters())
    expect(result.leaders.map(p => p.rank)).toEqual([2,1,2])
    expect(result.total).toBe(4)
    expect(result.rows.map(p => [p.rank,p.amount])).toEqual([[4,'37.5']])
    expect(previewLabel(pool)).toBe('球员1领跑 · 400 万欧')
  })
  test('筛选后重排，详情按未筛选名单排名', () => {
    const result = rankedValues(pool,{ group:'本土', teamId:1, position:'FW' })
    expect(result.rows.map(p => [p.player_id,p.rank])).toEqual([[4,1]])
    expect(playerRanks(pool,pool[3]).map(item => item.rank)).toEqual([4,2,2])
    expect(rankedValues(pool,{ ...defaultFilters(), group:'外援' }).total).toBe(2)
    expect(rankedValues(pool,{ ...defaultFilters(), position:'GK' }).total).toBe(0)
  })
  test('不拆散并列榜首或跨第三的并列球员', () => {
    expect(rankedValues(pool.slice(1),defaultFilters()).leaders).toEqual([])
    expect(rankedValues([...pool,player(6,3500000)],defaultFilters()).leaders).toEqual([])
    expect(previewLabel(pool.slice(1))).toBe('并列榜首 · 350 万欧')
  })
})
