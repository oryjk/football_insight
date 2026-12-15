import type { PlayerValue } from '../../types/playerValue'
import type { ChallengeMode, Pair, Round, Submission } from '../../types/valueChallenge'
import { playerGroup } from '../../utils/playerValues'
import { buildSharePath } from '../../utils/shareSource'

export const labels = { league:'中超大乱斗', club:'主队挑战', domestic:'本土挑战', foreign:'外援挑战' }
export const entry = '/pages/value-challenge/index'
export const validCode = (s:unknown): s is string => typeof s==='string' && /^[0-9a-f]{16}$/.test(s)
export function parseCode(query: Record<string,unknown>): string | null {
  if ('code' in query) return validCode(query.code) ? query.code : null
  if (!('scene' in query)) return ''
  try {
    return /^s=share&c=quiz_([0-9a-f]{16})$/.exec(decodeURIComponent(String(query.scene)))?.[1] ?? null
  } catch { return null }
}
export function sharePath(code: string) {
  return buildSharePath(validCode(code) ? entry + '?code=' + code : entry, 'value_challenge')
}
export function makeRound(players: PlayerValue[], mode: ChallengeMode, team: number, rand=Math.random): Round {
  const pool = players.filter(p=>p.market_value_eur>0 && (mode==='club' ? p.team_id===team
    : mode==='league' || playerGroup(p.country)===(mode==='domestic'?'本土':'外援')))
  const groups = new Map<number, PlayerValue[]>()
  for (const player of pool) {
    const value=player.market_value_eur
    if (!groups.has(value)) groups.set(value,[])
    groups.get(value)!.push(player)
  }
  const pairs:Pair[]=[]
  function draw(group:PlayerValue[]) { return group.splice(Math.floor(rand()*group.length),1)[0] }
  // 从不同估值组取人。若某组占剩余人数一半以上，先消耗该组，避免末尾只能配同价。
  while (pairs.length<10) {
    const buckets=Array.from(groups.values()).filter(g=>g.length)
    if (buckets.length<2) break
    const remaining=buckets.reduce((n,g)=>n+g.length,0)
    const first=buckets.findIndex(g=>g.length*2>=remaining)
    const a=draw(buckets.splice(first<0?Math.floor(rand()*buckets.length):first,1)[0])
    const b=draw(buckets[Math.floor(rand()*buckets.length)])
    pairs.push(rand()<0.5 ? [a,b] : [b,a])
  }
  // 差距大的题先出，最后留给难分高下的对决。
  const gap=([a,b]:Pair)=>Math.abs(Math.log(a.market_value_eur/b.market_value_eur))
  pairs.sort((a,b)=>gap(b)-gap(a))
  return {mode,pairs}
}
export function correctIndex(pair:Pair) {
  return pair[0].market_value_eur>pair[1].market_value_eur?0:1
}
export function stats(round:Round, answers:number[]) {
  let score=0, streak=0, longest=0
  answers.forEach((choice,i)=>{
    if (correctIndex(round.pairs[i])===choice) {score++; streak++; longest=Math.max(longest,streak)}
    else streak=0
  })
  return {score,longest}
}
export function submission(round:Round,answers:number[],parent:string):Submission {
  return {mode:round.mode,pairs:round.pairs.map(pair=>pair.map(p=>[p.player_id,p.market_value_eur])),
    answers:[...answers],...(parent?{parent}:{})}
}
