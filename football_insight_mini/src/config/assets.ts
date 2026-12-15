import { publicAssetOrigin } from './publicAssetOrigin'

export const PHOENIX_STADIUM_BG_IMAGE_URL =
  `${publicAssetOrigin}/minio/football-insight/static/user/phoenix-stadium-bg.webp`

export const CHENGDU_RONGCHENG_CREST_IMAGE_URL =
  `${publicAssetOrigin}/minio/football-insight/summary/teams/77680-hd-09aae1f314de.png`

export const SEASON_RECAP_POSTER_BG_IMAGE_URL =
  `${publicAssetOrigin}/minio/football-insight/static/season-recap/poster-bg-v1.jpg`

export const MEMBER_STADIUM_BG_IMAGE_URL =
  `${publicAssetOrigin}/minio/football-insight/static/user/member-stadium-v2.jpg`

export const MEMBERSHIP_TIER_IMAGE_BASE_URL =
  `${publicAssetOrigin}/minio/football-insight/static/user/membership`

// 独立版本对象，更新素材不覆盖已发布海报背景。
export const SEASON_RECAP_POSTER_BACKGROUNDS = {
  dark: `${publicAssetOrigin}/minio/football-insight/static/season-recap/poster-dark-v2.jpg`,
  light: `${publicAssetOrigin}/minio/football-insight/static/season-recap/poster-light-v2.jpg`,
} as const

// 与挑战分享面板的「凌空、锦城、破浪」一一对应。仅在用户选择该款时加载。
export const CHALLENGE_BACKGROUNDS = [
  `${publicAssetOrigin}/minio/football-insight/static/value-challenge/volley-e1adb437c7ff.jpg`,
  `${publicAssetOrigin}/minio/football-insight/static/value-challenge/phoenix-333119d04f83.jpg`,
  `${publicAssetOrigin}/minio/football-insight/static/value-challenge/wave-30a1b2af35fb.jpg`,
] as const
