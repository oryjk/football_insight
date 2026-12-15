import type { PlayerValue } from './playerValue'

export type ChallengeMode = 'league' | 'club' | 'domestic' | 'foreign'
export type Pair = [PlayerValue, PlayerValue]
export interface Round {
  mode: ChallengeMode
  pairs: Pair[]
}
export interface SharedRound extends Round {
  score: number
}
export interface Submission {
  mode: ChallengeMode
  pairs: [number, number][][]
  answers: number[]
  parent?: string
}
