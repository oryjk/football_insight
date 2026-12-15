import type { DirectorPosition } from './director'

export interface PlayerValue {
  player_id: number
  player_name: string
  team_id: number
  team_name: string
  position: DirectorPosition | null
  country: string | null
  shirt_number: number | null
  market_value_eur: number
  avatar_url: string | null
  age: number | null
  synced_on: string | null
}
