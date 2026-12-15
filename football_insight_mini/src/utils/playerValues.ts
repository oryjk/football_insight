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
  return lead + ' · ' + formatValue(top.market_value_eur) + ' 万欧'
}
