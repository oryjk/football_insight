import type { PlayerValue } from '../types/playerValue'

export const VALUE_SLUG = 'market_value'
export function formatValue(eur: number): string {
  return String(eur / 10000)
}

// switchTab 不支持参数，目标页只消费一次首页跳转意图。
let pending = false
export function openPlayerValues() {
  pending = true
  uni.switchTab({
    url: '/pages/rankings/index',
    fail: () => {
      pending = false
      uni.showToast({ title: '打开身价榜失败', icon: 'none' })
    },
  })
}
export function takePlayerValueIntent() {
  const requested = pending
  pending = false
  return requested
}

export function previewLabel(rows: PlayerValue[]) {
  if (!rows.length) return '查看中超球员身价排名'
  const top = rows[0]
  const lead = rows[1]?.market_value_eur === top.market_value_eur ? '并列榜首' : top.player_name + '领跑'
  return lead
}

export function playerRanks(players: PlayerValue[], player: PlayerValue) {
  const ahead = players.filter(p => p.market_value_eur > player.market_value_eur)
  return [
    { label: '中超', rank: ahead.length + 1 },
    { label: '队内', rank: ahead.filter(p => p.team_id === player.team_id).length + 1 },
    ...(player.position ? [{ label: '同位置', rank: ahead.filter(p => p.position === player.position).length + 1 }] : []),
  ]
}

export function playerGroup(country: string | null) {
  const name = country?.trim()
  if (!name) return null
  return ['中国', '中国香港', '香港', '中国澳门', '澳门', '中国台湾', '中国台北', '中华台北', '台湾'].includes(name)
    ? '本土' : '外援'
}
