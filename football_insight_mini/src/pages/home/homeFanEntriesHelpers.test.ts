import { describe, expect, test } from 'bun:test'
import type { SupportProfile } from '../../types/support'
import {
  DEFAULT_FAN_ENTRY_TEAM_ID,
  DEFAULT_FAN_ENTRY_TEAM_NAME,
  resolveHomeFanTeam,
} from './homeFanEntriesHelpers'

describe('resolveHomeFanTeam', () => {
  test('uses default team immediately for guests and waits for profile when logged in', () => {
    expect(resolveHomeFanTeam({ hasAuthToken: false, supportLoading: true, profile: null })).toEqual({
      teamId: DEFAULT_FAN_ENTRY_TEAM_ID,
      teamName: DEFAULT_FAN_ENTRY_TEAM_NAME,
      ready: true,
    })

    expect(resolveHomeFanTeam({ hasAuthToken: true, supportLoading: true, profile: null })).toEqual({
      teamId: DEFAULT_FAN_ENTRY_TEAM_ID,
      teamName: DEFAULT_FAN_ENTRY_TEAM_NAME,
      ready: false,
    })

    const profile = {
      favorite_team: { team_id: 101, team_name: '上海申花', avatar_storage_url: null, rank_no: 2 },
      next_match: null,
    } as SupportProfile
    expect(resolveHomeFanTeam({ hasAuthToken: true, supportLoading: false, profile })).toEqual({
      teamId: 101,
      teamName: '上海申花',
      ready: true,
    })
  })
})
