import {expect,test} from 'bun:test'
import type {PlayerValue} from '../../types/playerValue'
import {makeRound,parseCode,sharePath,stats,submission,correctIndex} from './helpers'
import {drawChallenge,presets} from './poster'
const pool = Array.from({length:62},(_,i)=>({
  player_id:i, player_name:'球员'+i,team_id:i%2+1,team_name:'队伍'+i%2,
  country:i<24?'巴西':i===24?'中国香港':'中国',market_value_eur:Math.floor(i/3)*10000,
} as PlayerValue))
test('random modes exclude missing values, equal values and repeated players',()=>{
  for(const mode of ['league','domestic','foreign','club'] as const){
    for(const seed of [0,0.5,0.999]){
      const {pairs}=makeRound(pool,mode,1,()=>seed)
      expect(pairs.length).toBe(10)
      expect(new Set(pairs.flat().map(p=>p.player_id)).size).toBe(20)
      for(const [a,b] of pairs)expect(a.market_value_eur !== b.market_value_eur).toBe(true)
      for(const p of pairs.flat()){
        expect(p.market_value_eur > 0).toBe(true)
        if(mode==='club')expect(p.team_id).toBe(1)
        if(mode==='domestic')expect(p.country?.startsWith('中国')).toBe(true)
        if(mode==='foreign')expect(p.country).toBe('巴西')
      }
    }
  }
  expect(makeRound(pool.slice(0,6),'league',0).pairs).toEqual([])
})
test('card and scene route to same challenge, invalid never starts an unrelated round',()=>{
  const code='0123456789abcdef'
  expect(sharePath(code)).toBe('/pages/value-challenge/index?code='+code+'&src=share&cid=value_challenge')
  expect(parseCode({code})).toBe(code)
  expect(parseCode({scene:encodeURIComponent('s=share&c=quiz_'+code)})).toBe(code)
  expect(parseCode({scene:'%'})).toBeNull()
  expect(parseCode({code:'xx'})).toBeNull()
  expect(parseCode({})).toBe('')
})
test('re-share uses new answers, same order, score and streak',()=>{
  const round=makeRound(pool,'league',0)
  const answers:number[]=round.pairs.map(correctIndex)
  answers[3]=1-answers[3]
  const payload=submission(round,answers,'0123456789abcdef')
  expect(stats(round,answers)).toEqual({score:9,longest:6})
  expect(payload.parent).toBe('0123456789abcdef')
  expect(payload.pairs[0][0][0]).toBe(round.pairs[0][0].player_id)
  answers.length=0
  expect(payload.answers.length).toBe(10)
})
test('every poster includes code, card does not, missing code blocks export',()=>{
  const game={...makeRound(pool,'league',0),score:9,longest:5}
  const art={path:"art.jpg",width:1024,height:1536}
  const calls:string[]=[]
  const ctx=new Proxy({}, {get:(_,key)=> (path:string)=>{if(key==="drawImage"&&path!==art.path)calls.push(path);return {width:80,addColorStop:()=>{}}}}) as UniApp.CanvasContext
  expect(()=>drawChallenge(ctx,game,0,[],'poster',"",art)).toThrow()
  presets.forEach((_,i)=>{
    drawChallenge(ctx,game,i,[],'card',"",art)
    drawChallenge(ctx,game,i,[],'poster','code.png',art)
  })
  expect(calls).toEqual(presets.map(()=>'code.png'))
})
