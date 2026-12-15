import type { SupportProfile } from '../../types/support'

export const DEFAULT_FAN_ENTRY_TEAM_ID = 77680
export const DEFAULT_FAN_ENTRY_TEAM_NAME = '成都蓉城'

export interface HomeFanTeamResolution {
  teamId: number
  teamName: string
  ready: boolean
}

export function resolveHomeFanTeam(options: {
  hasAuthToken: boolean
  supportLoading: boolean
  profile: SupportProfile | null
}): HomeFanTeamResolution {
  const favorite = options.profile?.favorite_team ?? null
  return {
    teamId: favorite?.team_id ?? DEFAULT_FAN_ENTRY_TEAM_ID,
    teamName: favorite?.team_name ?? DEFAULT_FAN_ENTRY_TEAM_NAME,
    ready: !options.hasAuthToken || options.profile !== null || !options.supportLoading,
  }
}
