import type {
  DailyTopicAudio,
  DailyTopicEdition,
  DailyTopicEntry,
  DailyTopicImage,
  DailyTopicItem,
  DailyTopicSource,
  DailyTopicTag,
  TelegraphCategory,
  TelegraphComment,
  TelegraphCommentLikeSummary,
  TelegraphCommentThreadPage,
  TelegraphCommentsPage,
  TelegraphReactionSummary,
} from '../types/dailyTopic'

export const DAILY_TOPICS_TEAM_ID = 77680
export const DAILY_TOPICS_LIMIT = 5

export function isRongchengTopic(item: Pick<DailyTopicItem, 'teamTags'>): boolean {
  // The edition owner is shared by all clubs; only article tags identify Rongcheng.
  return item.teamTags?.some(tag => tag.teamId === DAILY_TOPICS_TEAM_ID) ?? false
}

export type TopicTag = 'rongcheng' | 'other'
export const TOPIC_TAGS: { value: TopicTag; label: string }[] = [
  { value: 'rongcheng', label: '成都蓉城' },
  { value: 'other', label: '其他' },
]
// Uses the same rule as the crest background, so a tag always matches what the card shows.
export function filterTopicsByTag<T extends Pick<DailyTopicItem, 'teamTags'>>(items: T[], tag: TopicTag | null): T[] {
  if (tag === null) return items
  return items.filter(item => isRongchengTopic(item) === (tag === 'rongcheng'))
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null
}
function text(value: unknown): string { return typeof value === 'string' ? value.trim() : '' }
function timestamp(value: unknown): string | null {
  const candidate = text(value)
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(candidate)
    && Number.isFinite(Date.parse(candidate)) ? candidate : null
}
function editionDate(value: unknown): string | null {
  const candidate = text(value)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return null
  const date = new Date(`${candidate}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === candidate ? candidate : null
}
export function isTopicSourceUrl(value: unknown): value is string {
  return typeof value === 'string'
    && /^https?:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(value)
}
function isAudioUrl(value: unknown): value is string {
  return isTopicSourceUrl(value) && /^https:\/\//i.test(value)
}
/** 固定北京时间，不受手机所在时区影响。 */
export function formatTopicTimestamp(value: string): string {
  const date = new Date(Date.parse(value) + 8 * 60 * 60 * 1000)
  const pad = (number: number) => String(number).padStart(2, '0')
  return `${date.getUTCFullYear()}/${pad(date.getUTCMonth() + 1)}/${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}
export function beijingParts(value: string) {
  const date = new Date(Date.parse(value) + 8 * 60 * 60 * 1000)
  const pad = (number: number) => String(number).padStart(2, '0')
  return { year: date.getUTCFullYear(), month: pad(date.getUTCMonth() + 1), day: pad(date.getUTCDate()),
    weekday: date.getUTCDay(), time: `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}` }
}
/** 每日电报的「那一天」：最后一次追加发生在当天 07–23 点，取发布时间的北京日期。 */
export function roundupDayLabel(publishedAt: string): string {
  const { year, month, day, weekday } = beijingParts(publishedAt)
  return `${year}年${month}月${day}日 周${'日一二三四五六'[weekday]}`
}
export function roundupEntryTimeLabel(entryAt: string, dayAt: string): string {
  const entry = beijingParts(entryAt), day = beijingParts(dayAt)
  const sameDay = entry.year === day.year && entry.month === day.month && entry.day === day.day
  return sameDay ? entry.time : `${entry.month}-${entry.day} ${entry.time}`
}
export const TELEGRAPH_CATEGORIES: { value: TelegraphCategory; label: string }[] = [
  { value: 'domestic', label: '国内' },
  { value: 'world', label: '国际' },
  { value: 'abroad', label: '留洋' },
]
export function telegraphCategoryLabel(category: TelegraphCategory): string {
  return TELEGRAPH_CATEGORIES.find(item => item.value === category)?.label ?? '国内'
}
function telegraphCategory(value: unknown): TelegraphCategory {
  return value === 'world' || value === 'abroad' ? value : 'domestic'
}
export function telegraphCategoryCounts(item: Pick<DailyTopicItem, 'entries'>): Record<TelegraphCategory, number> {
  const counts: Record<TelegraphCategory, number> = { domestic: 0, world: 0, abroad: 0 }
  for (const entry of item.entries) counts[entry.category] += 1
  return counts
}
/** 每个分类的条目 ID，播报某一类时用 `${item.id}-${category}` 作为播放 ID。 */
export function telegraphAudioId(itemId: string, category: TelegraphCategory | null): string {
  return category ? `${itemId}-${category}` : itemId
}
/**
 * 播放用的批次：整期一个，加上每个分类各一个派生条目（同一篇文字、各自的分类语音），
 * 这样播放器不用改就能分别播「全部」和「国际」。
 */
export function telegraphAudioEdition(item: DailyTopicItem | null): DailyTopicEdition {
  const edition = editionForTopic(item)
  if (!item || !isRoundupTopic(item)) return edition
  const derived = TELEGRAPH_CATEGORIES.flatMap(({ value, label }) => {
    const audio = item.categoryAudio[value]
    return audio ? [{ ...item, id: telegraphAudioId(item.id, value), title: `每日电报 · ${label}`, audio }] : []
  })
  return { ...edition, items: [item, ...derived] }
}
/** 卡片用：每个有内容的分类一行，带条数和这一类最新的一条。 */
export function telegraphCategoryLeads(item: Pick<DailyTopicItem, 'entries'>) {
  const counts = telegraphCategoryCounts(item)
  return TELEGRAPH_CATEGORIES.filter(({ value }) => counts[value] > 0).map(({ value, label }) => ({
    category: value, label, count: counts[value], entry: item.entries.find(entry => entry.category === value)!,
  }))
}
export function isRoundupTopic(item: Pick<DailyTopicItem, 'entries'>): boolean {
  return (item.entries?.length ?? 0) > 0
}
function nonNegativeInt(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}
function mapEntries(value: unknown, dayAt: string): DailyTopicEntry[] {
  if (!Array.isArray(value)) return []
  const entries: DailyTopicEntry[] = [], seen = new Set<string>()
  for (const candidate of value) {
    const entry = record(candidate)
    if (!entry) continue
    const id = text(entry.id), title = text(entry.title), body = text(entry.text), publishedAt = timestamp(entry.published_at)
    if (!id || !title || !body || !publishedAt || seen.has(id)) continue
    seen.add(id)
    const sources = Array.isArray(entry.sources) ? entry.sources.map(mapSource).filter((source): source is DailyTopicSource => source !== null) : []
    entries.push({
      id,
      category: telegraphCategory(entry.category),
      title,
      text: body,
      publishedAt,
      timeLabel: roundupEntryTimeLabel(publishedAt, dayAt),
      sources,
      likesCount: nonNegativeInt(entry.likes_count),
      dislikesCount: nonNegativeInt(entry.dislikes_count),
      commentsCount: nonNegativeInt(entry.comments_count),
      likedByMe: entry.liked_by_me === true,
      dislikedByMe: entry.disliked_by_me === true,
    })
  }
  return entries.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
}
export function emptyDailyTopicEdition(): DailyTopicEdition {
  return { teamId: DAILY_TOPICS_TEAM_ID, editionDate: null, updatedAt: null, dateLabel: '', updatedLabel: '', items: [] }
}
function mapSource(value: unknown): DailyTopicSource | null {
  const source = record(value)
  if (!source) return null
  const title = text(source.title), publisher = text(source.publisher), publishedAt = timestamp(source.published_at)
  if (!title || !publisher || !publishedAt || !isTopicSourceUrl(source.url)) return null
  return { title, publisher, publishedAt, url: source.url, dateLabel: formatTopicTimestamp(publishedAt) }
}
function mapImages(value: unknown, sources: DailyTopicSource[], paragraphs: number): DailyTopicImage[] {
  if (!Array.isArray(value)) return []
  const images: DailyTopicImage[] = [], seen = new Set<string>()
  for (const candidate of value) {
    const image = record(candidate)
    if (!image || !isAudioUrl(image.url) || seen.has(image.url)
      || !sources.some(source => source.url === image.source_url && source.publisher === image.publisher)
      || ![image.width, image.height, image.after_paragraph].every(n => typeof n === 'number' && Number.isSafeInteger(n) && n > 0)
      || (image.width as number) * (image.height as number) > 40000000
      || (image.after_paragraph as number) > paragraphs) continue
    seen.add(image.url)
    images.push({ url: image.url, width: image.width as number, height: image.height as number,
      sourceUrl: image.source_url as string, publisher: image.publisher as string, afterParagraph: image.after_paragraph as number })
    if (images.length === 4) break
  }
  return images
}

function mapTeamTags(value: unknown): DailyTopicTag[] {
  if (!Array.isArray(value)) return []
  const tags: DailyTopicTag[] = [], seen = new Set<number>()
  for (const candidate of value) {
    const tag = record(candidate)
    if (!tag || typeof tag.team_id !== 'number' || !Number.isSafeInteger(tag.team_id) || tag.team_id <= 0
      || !text(tag.name) || text(tag.name).length > 80 || /[<>\x00-\x1f]/.test(text(tag.name)) || seen.has(tag.team_id)) continue
    seen.add(tag.team_id)
    tags.push({ teamId: tag.team_id, name: text(tag.name) })
  }
  return tags
}
function mapAudio(value: unknown): DailyTopicAudio {
  const audio = record(value)
  const ready = audio?.status === 'ready' && audio.dialect === 'sichuan' && isAudioUrl(audio.url)
  return {
    status: ready ? 'ready' : audio?.status === 'pending' ? 'pending' : 'failed',
    url: ready ? audio!.url as string : null,
    durationSeconds: ready && typeof audio?.duration_seconds === 'number' && Number.isFinite(audio.duration_seconds) && audio.duration_seconds > 0
      ? audio.duration_seconds : null,
  }
}
function mapCategoryAudio(value: unknown): Partial<Record<TelegraphCategory, DailyTopicAudio>> {
  const audio = record(value), result: Partial<Record<TelegraphCategory, DailyTopicAudio>> = {}
  for (const { value: category } of TELEGRAPH_CATEGORIES) {
    const mapped = audio?.[category] ? mapAudio(audio[category]) : null
    if (mapped?.status === 'ready') result[category] = mapped
  }
  return result
}
export function mapDailyTopicItem(value: unknown): DailyTopicItem | null {
  const item = record(value)
  if (!item || item.team_id !== DAILY_TOPICS_TEAM_ID) return null
  const id = text(item.id), title = text(item.title), summary = text(item.summary), publishedAt = timestamp(item.published_at)
  const paragraphs = Array.isArray(item.paragraphs) ? item.paragraphs.map(text).filter(Boolean) : []
  const sources = Array.isArray(item.sources) ? item.sources.map(mapSource).filter((source): source is DailyTopicSource => source !== null) : []
  if (!id || !title || !summary || !publishedAt || !paragraphs.length || !sources.length) return null
  return {
    id, teamId: DAILY_TOPICS_TEAM_ID, title, summary, paragraphs, publishedAt,
    publishedLabel: formatTopicTimestamp(publishedAt), sources,
    images: mapImages(item.images, sources, paragraphs.length),
    teamTags: mapTeamTags(item.team_tags),
    sourceLabel: `${Array.from(new Set(sources.map(source => source.publisher))).join(' · ')} · ${sources.length} 个来源`,
    heat: nonNegativeInt(item.heat),
    commentsEnabled: typeof item.comments_enabled === 'boolean' ? item.comments_enabled : true,
    commentsCount: nonNegativeInt(item.comments_count),
    readMinutes: Math.max(1, Math.ceil(paragraphs.join('').length / 350)),
    audio: mapAudio(item.audio),
    entries: mapEntries(item.entries, publishedAt),
    categoryAudio: mapCategoryAudio(item.category_audio),
  }
}
export function mapDailyTopicEdition(value: unknown): DailyTopicEdition {
  const payload = record(value)
  if (!payload || payload.team_id !== DAILY_TOPICS_TEAM_ID || !Array.isArray(payload.items)) throw new Error('话题数据格式异常，请重试')
  const date = editionDate(payload.edition_date), updatedAt = timestamp(payload.updated_at)
  if (payload.items.length && (!date || !updatedAt)) throw new Error('话题发布日期缺失，请重试')
  const items: DailyTopicItem[] = [], seen = new Set<string>()
  for (const candidate of payload.items) {
    const item = mapDailyTopicItem(candidate)
    if (!item || seen.has(item.id)) continue
    seen.add(item.id)
    items.push(item)
    if (items.length === DAILY_TOPICS_LIMIT) break
  }
  if (payload.items.length && !items.length) throw new Error('话题内容暂时不可用，请重试')
  return { teamId: DAILY_TOPICS_TEAM_ID, editionDate: date, updatedAt, dateLabel: date?.replace(/-/g, '/') ?? '', updatedLabel: updatedAt ? `更新于 ${formatTopicTimestamp(updatedAt)} · 北京时间` : '', items }
}
/** 版本、文章正文或音频状态变更都必须销毁原播放，避免读到旧稿。 */
export function topicPlaybackSignature(edition: DailyTopicEdition, id: string): string {
  const item = edition.items.find(item => item.id === id)
  if (!item || item.audio.status !== 'ready' || !isAudioUrl(item.audio.url)) return ''
  return JSON.stringify([edition.updatedAt, item.id, item.publishedAt, item.title, item.summary, item.paragraphs, item.audio.url])
}
export function formatTopicAudioTime(seconds: number): string {
  const time = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`
}

export interface TopicHistoryPage { items: DailyTopicItem[]; nextCursor: string | null }
export function mapTopicHistory(value: unknown): TopicHistoryPage {
  const payload = record(value)
  if (!payload || payload.team_id !== DAILY_TOPICS_TEAM_ID || !Array.isArray(payload.items)
    || typeof payload.has_more !== 'boolean'
    || (payload.has_more ? typeof payload.next_cursor !== 'string' || !payload.next_cursor : payload.next_cursor !== null)) {
    throw new Error('话题加载失败，请重试')
  }
  const items = payload.items.map(mapDailyTopicItem)
  if (items.some(item => !item)) throw new Error('话题内容暂时不可用，请重试')
  if (payload.has_more && !items.length) throw new Error('话题加载失败，请重试')
  return { items: mergeTopicHistory([], items as DailyTopicItem[]), nextCursor: payload.next_cursor as string | null }
}

export function mapTopicTimeline(value: unknown, anchor: DailyTopicItem, tagTeamId: number): TopicHistoryPage {
  const payload = record(value)
  const tag = record(payload?.tag)
  if (!payload || payload.anchor_id !== anchor.id || tag?.team_id !== tagTeamId
    || !anchor.teamTags?.some(team => team.teamId === tagTeamId)) throw new Error('话题追踪数据异常，请重试')
  const page = mapTopicHistory(value)
  if (page.items.some(item => item.id === anchor.id || Date.parse(item.publishedAt) >= Date.parse(anchor.publishedAt)
    || !item.teamTags?.some(team => team.teamId === tagTeamId))) throw new Error('话题追踪数据异常，请重试')
  return page
}
export function mergeTopicHistory(previous: DailyTopicItem[], next: DailyTopicItem[]): DailyTopicItem[] {
  const items = new Map(previous.map(item => [item.id, item]))
  for (const item of next) items.set(item.id, item)
  return [...items.values()].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
export function mapTopicDetail(value: unknown): DailyTopicItem {
  const item = mapDailyTopicItem(value)
  if (!item) throw new Error('话题内容暂时不可用，请重试')
  return item
}
export function topicDetailUrl(id: string): string {
  return `/pages/topic-detail/index?id=${encodeURIComponent(id)}`
}

export function telegraphEntryUrl(topicId: string, entryId: string, focusComment = false): string {
  return `/pages/telegraph-entry/index?topicId=${encodeURIComponent(topicId)}&entryId=${encodeURIComponent(entryId)}${focusComment ? '&focus=1' : ''}`
}

export function telegraphCommentUrl(
  topicId: string,
  entryId: string,
  commentId: string,
  focusReply = false,
): string {
  return `/pages/telegraph-entry/comment?topicId=${encodeURIComponent(topicId)}&entryId=${encodeURIComponent(entryId)}&commentId=${encodeURIComponent(commentId)}${focusReply ? '&focus=1' : ''}`
}
export function editionForTopic(item: DailyTopicItem | null): DailyTopicEdition {
  return item ? { ...emptyDailyTopicEdition(), updatedAt: item.publishedAt, items: [item] } : emptyDailyTopicEdition()
}

export function formatTopicHeat(value: number): string {
  const heat = Number.isSafeInteger(value) && value >= 0 ? value : 0
  if (heat >= 100000000) return `${Math.floor(heat / 10000000) / 10}亿`
  if (heat >= 10000) return `${Math.floor(heat / 1000) / 10}万`
  return String(heat)
}

export function formatCommentTimestamp(value: string): string {
  if (!timestamp(value)) return ''
  const parts = beijingParts(value)
  return `${parts.month}-${parts.day} ${parts.time}`
}

export function formatXTimelineAge(value: string, nowMs = Date.now()): string {
  if (!timestamp(value)) return ''
  const diffSec = Math.max(0, Math.floor((nowMs - Date.parse(value)) / 1000))
  if (diffSec < 60) return '刚刚'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`
  if (diffSec < 7 * 86400) return `${Math.floor(diffSec / 86400)}d`
  const parts = beijingParts(value)
  const nowParts = beijingParts(new Date(nowMs).toISOString())
  return parts.year === nowParts.year ? `${parts.month}-${parts.day}` : `${parts.year}-${parts.month}-${parts.day}`
}

export function mapTelegraphReactionSummary(value: unknown): TelegraphReactionSummary {
  const payload = record(value)
  const entryId = text(payload?.entry_id)
  if (!payload || !entryId) throw new Error('赞踩状态异常，请重试')
  return {
    entryId,
    likesCount: nonNegativeInt(payload.likes_count),
    dislikesCount: nonNegativeInt(payload.dislikes_count),
    likedByMe: payload.liked_by_me === true,
    dislikedByMe: payload.disliked_by_me === true,
  }
}

export function mapTelegraphCommentLikeSummary(value: unknown): TelegraphCommentLikeSummary {
  const payload = record(value)
  const commentId = text(payload?.comment_id)
  if (!payload || !commentId) throw new Error('评论点赞状态异常，请重试')
  return {
    commentId,
    likesCount: nonNegativeInt(payload.likes_count),
    likedByMe: payload.liked_by_me === true,
  }
}

export function mapTelegraphComment(value: unknown): TelegraphComment | null {
  const item = record(value)
  const author = record(item?.author)
  if (!item || !author) return null
  const id = text(item.id)
  const topicId = text(item.topic_id)
  const entryId = text(item.entry_id)
  const content = typeof item.content === 'string' ? item.content.trim() : ''
  const createdAt = timestamp(item.created_at)
  const displayName = text(author.display_name) || '球迷'
  if (!id || !topicId || !entryId || !content || !createdAt) return null
  const replyRaw = record(item.reply_to)
  const replyId = text(replyRaw?.comment_id)
  const replyAuthor = text(replyRaw?.author_display_name)
  return {
    id,
    topicId,
    entryId,
    author: {
      displayName,
      avatarUrl: typeof author.avatar_url === 'string' && author.avatar_url.trim() ? author.avatar_url.trim() : null,
    },
    replyTo: replyId && replyAuthor ? { commentId: replyId, authorDisplayName: replyAuthor } : null,
    content,
    likesCount: nonNegativeInt(item.likes_count),
    likedByMe: item.liked_by_me === true,
    repliesCount: nonNegativeInt(item.replies_count),
    isMine: item.is_mine === true,
    createdAt,
    createdLabel: formatCommentTimestamp(createdAt),
    relativeTimeLabel: formatXTimelineAge(createdAt),
  }
}

export function mapTelegraphCommentsPage(value: unknown): TelegraphCommentsPage {
  const payload = record(value)
  if (!payload || !Array.isArray(payload.items)) {
    throw new Error('评论加载失败，请重试')
  }
  const items = payload.items
    .map(mapTelegraphComment)
    .filter((comment): comment is TelegraphComment => comment !== null)
  const nextCursor = typeof payload.next_cursor === 'string' && payload.next_cursor ? payload.next_cursor : null
  return {
    commentsEnabled: typeof payload.comments_enabled === 'boolean' ? payload.comments_enabled : true,
    totalCount: nonNegativeInt(payload.total_count),
    items,
    nextCursor,
    hasMore: payload.has_more === true && nextCursor !== null,
  }
}

export function mapTelegraphCommentThreadPage(value: unknown): TelegraphCommentThreadPage {
  const payload = record(value)
  const comment = mapTelegraphComment(payload?.comment)
  if (!payload || !comment || !Array.isArray(payload.ancestors) || !Array.isArray(payload.items)) {
    throw new Error('评论线程加载失败，请重试')
  }
  const ancestors = payload.ancestors
    .map(mapTelegraphComment)
    .filter((item): item is TelegraphComment => item !== null)
  const items = payload.items
    .map(mapTelegraphComment)
    .filter((item): item is TelegraphComment => item !== null)
  const nextCursor = typeof payload.next_cursor === 'string' && payload.next_cursor ? payload.next_cursor : null
  return {
    commentsEnabled: typeof payload.comments_enabled === 'boolean' ? payload.comments_enabled : true,
    entryCommentsCount: nonNegativeInt(payload.entry_comments_count),
    ancestors,
    comment,
    repliesTotalCount: nonNegativeInt(payload.replies_total_count),
    items,
    nextCursor,
    hasMore: payload.has_more === true && nextCursor !== null,
  }
}
