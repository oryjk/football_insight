import type { DirectorPosition } from '../types/director'

export type PesPositionZone = 'gk' | 'df' | 'mf' | 'fw'

export interface PesPositionBadge {
  code: string
  zone: PesPositionZone
}

export function resolvePesPositionBadge(
  position: DirectorPosition | string,
  tags: readonly string[] = [],
): PesPositionBadge {
  const joined = tags.join(' ')
  const pos = position.trim().toUpperCase()

  if (pos === 'GK') {
    return { code: 'GK', zone: 'gk' }
  }
  if (pos === 'DF') {
    if (/左后卫|左路/.test(joined)) return { code: 'LB', zone: 'df' }
    if (/右后卫|边卫|翼卫/.test(joined)) return { code: 'RB', zone: 'df' }
    return { code: 'CB', zone: 'df' }
  }
  if (pos === 'MF') {
    if (/后腰|铁闸|拦截/.test(joined)) return { code: 'DMF', zone: 'mf' }
    if (/前腰|组织|大脑|节拍器/.test(joined)) return { code: 'AMF', zone: 'mf' }
    if (/边锋|边路/.test(joined)) return { code: 'RMF', zone: 'mf' }
    return { code: 'CMF', zone: 'mf' }
  }
  if (/边锋|内切|边路/.test(joined)) return { code: 'LWF', zone: 'fw' }
  if (/影锋|传射/.test(joined)) return { code: 'SS', zone: 'fw' }
  return { code: 'CF', zone: 'fw' }
}
