import type { SharedRound, Submission } from '../types/valueChallenge'
import type { ShareCodeImage } from '../types/shareCode'
import { request } from '../utils/request'

const path = '/value-challenges'
export function loadChallenge(code: string) {
  return request<SharedRound>({ url: path + '/' + code })
}
export function publishChallenge(data: Submission) {
  return request<{code: string}>({ url: path, method: 'POST', data })
}
export function getChallengeCode(code: string, env: 'trial'|'release'|'develop') {
  return request<ShareCodeImage>({ url: path + '/' + code + '/wxacode?env=' + env, method: 'POST', silentNetworkError: true })
}
