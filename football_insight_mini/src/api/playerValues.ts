import type { PlayerValue } from '../types/playerValue'
import { request } from '../utils/request'

export function getPlayerValues(preview = false, silentNetworkError = preview): Promise<PlayerValue[]> {
  return request<PlayerValue[]>({
    url: preview ? '/live/player-values?preview=true' : '/live/player-values',
    silentNetworkError,
  })
}
