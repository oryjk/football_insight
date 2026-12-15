import type { DirectorPosition } from '../../types/director'
import type { PlayerValue } from '../../types/playerValue'
import { formatValue } from '../../utils/playerValues'

export const positions: DirectorPosition[] = ['FW', 'MF', 'DF', 'GK']
export const groups = ['全部', '本土', '外援'] as const
export interface ValueFilters {
  group: typeof groups[number]
  teamId: number | null
  position: DirectorPosition | null
}

export function defaultFilters(): ValueFilters {
  return { group: '全部', teamId: null, position: null }
}

function playerGroup(country: string | null) {
  const name = country?.trim()
  if (!name) return null
  return ['中国', '中国香港', '香港', '中国澳门', '澳门', '中国台湾', '中国台北', '中华台北', '台湾'].includes(name)
    ? '本土' : '外援'
}

export function rankedValues(players: PlayerValue[], filters: ValueFilters) {
  let rank = 0
  const rows = players.filter(p => p.market_value_eur > 0
    && (!filters.teamId || p.team_id === filters.teamId)
    && (!filters.position || p.position === filters.position)
    && (filters.group === '全部' || playerGroup(p.country) === filters.group))
    .sort((a, b) => b.market_value_eur - a.market_value_eur || a.player_id - b.player_id)
    .map((p, i, list) => {
      if (p.market_value_eur !== list[i-1]?.market_value_eur) rank = i + 1
      return { ...p, rank, amount: formatValue(p.market_value_eur) }
    })
  // 并列第一或第三名跨过领奖台边界时，用连续列表完整展示。
  const podium = rows.length >= 3 && rows[1].rank !== 1 && rows[3]?.rank !== rows[2].rank
  return { leaders: podium ? [rows[1], rows[0], rows[2]] : [], rows: podium ? rows.slice(3) : rows, total: rows.length }
}

export function playerRanks(players: PlayerValue[], player: PlayerValue) {
  const ahead = players.filter(p => p.market_value_eur > player.market_value_eur)
  return [
    { label: '中超', rank: ahead.length + 1 },
    { label: '队内', rank: ahead.filter(p => p.team_id === player.team_id).length + 1 },
    ...(player.position ? [{ label: '同位置', rank: ahead.filter(p => p.position === player.position).length + 1 }] : []),
  ]
}
