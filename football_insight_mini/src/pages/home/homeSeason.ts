import type { MatchCard, RoundReference, StandingsTableEntry } from '../../types/insight'
import type { SupportMatchDetail } from '../../types/support'

// 中超双循环。只有完整赛程或完整积分榜能证明收官，缺少下一场助力不代表休赛。
export function seasonFinished(
  season: number, teamCount: number, rounds: RoundReference[],
  standings: StandingsTableEntry[], matches: MatchCard[], next: SupportMatchDetail | null,
) {
  if (next || matches.some(m => m.status !== 'finished')) return false
  const count = teamCount || standings.length
  if (count < 2) return false
  const games = (count - 1) * 2
  const schedule = rounds.filter(r => r.season === season)
  if (schedule.some(r => r.status !== 'completed' || r.total_matches !== r.completed_matches)) return false
  if (standings.length === count && standings.every(t => t.played === games)) return true
  return new Set(schedule.map(r => r.round_number)).size === games
    && schedule.reduce((total, r) => total + r.completed_matches, 0) === games * count / 2
}

export function homeStandingsTable(tables: {slug:string; entries:StandingsTableEntry[]}[]) {
  return tables.find(t => t.slug === 'standings_with_penalty')?.entries
    ?? tables.find(t => t.slug === 'standings')?.entries ?? []
}
