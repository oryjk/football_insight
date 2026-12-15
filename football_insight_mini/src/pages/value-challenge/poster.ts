import type { Round } from '../../types/valueChallenge'
import { labels } from './helpers'

// Canvas artwork palettes, independent of page theme.
export const presets = [
  { name:'夜场绿茵', bg:'#061727', panel:'#14344b', ink:'#ffffff', accent:'#c1fc39', soft:'#bfd2e2' },
  { name:'蓉城红', bg:'#6e0b22', panel:'#9f1731', ink:'#fff9f0', accent:'#ffdc91', soft:'#ffe3db' },
  { name:'蓝白看台', bg:'#e1edff', panel:'#c9dcfc', ink:'#0b2145', accent:'#154eb9', soft:'#304d77' },
]
export const poster = { canvasId:'challenge-poster', width:750, height:1120 }
export const card = { canvasId:'challenge-card', width:750, height:600 }
export type Result = Round & { score:number; longest:number }

export function drawChallenge(ctx:UniApp.CanvasContext, game:Result, style:number,
  faces:string[], kind:'card'|'poster', codePath='') {
  if (kind==='poster' && !codePath) throw Error('缺少小程序码')
  const theme=presets[style]
  const full=kind==='poster'
  const h=full?poster.height:card.height
  function rect(x:number,y:number,w:number,height:number,fill:string) {
    ctx.setFillStyle(fill);ctx.fillRect(x,y,w,height)
  }
  function text(value:string,x:number,y:number,size:number,color=theme.ink,align:'left'|'center'|'right'='center') {
    ctx.setTextAlign(align);ctx.setFillStyle(color);ctx.setFontSize(size);ctx.fillText(value,x,y)
  }
  rect(0,0,750,h,theme.bg)
  ctx.save()
  ctx.translate(640,0);ctx.rotate(Math.PI/7)
  for(let i=0;i<3;i++)rect(i*54,-350,32,1250,theme.panel)
  ctx.restore()
  for(let i=0;i<3;i++) rect(42+13*i,41,7,28,theme.accent)
  text('足球洞察',94,68,30,theme.ink,'left')
  text(labels[game.mode],708,68,28,theme.soft,'right')
  text('中超身价挑战',375,full?163:138,full?61:48)
  text(game.score+' / '+game.pairs.length,375,full?325:262,full?146:110,theme.accent)
  if (full)text('我答对了 '+game.score+' 题　·　最长连对 '+game.longest+' 题',375,390,33,theme.soft)
  const cy=full?616:422
  text('第一题，谁的身价更高？',375,cy-(full?132:111),full?40:32)
  text('VS',375,cy+14,46,theme.accent)
  game.pairs[0].forEach((player,i)=>{
    const x=i?553:197,r=full?94:74
    ctx.save();ctx.beginPath();ctx.arc(x,cy,r,0,Math.PI*2);ctx.clip()
    rect(x-r,cy-r,2*r,2*r,'#ffffff')
    if(faces[i])ctx.drawImage(faces[i],x-r,cy-r,2*r,2*r)
    else text(player.player_name.slice(0,1),x,cy+24,72,'#061727')
    ctx.restore()
    const chars=Array.from(player.player_name)
    text(chars.length>8?chars.slice(0,7).join('')+'…':player.player_name,x,cy+r+48,34)
    if(full)text(player.team_name,x,cy+r+88,26,theme.soft)
  })
  if(!full) {text('点开卡片，和我答同一套题',375,582,27,theme.soft);return}
  rect(0,844,750,276,'#ffffff')
  text('微信扫码，挑战我的成绩',42,955,36,'#061727','left')
  text('长按识别小程序码 · 同题挑战',42,1010,27,'#536579','left')
  text('分享后 30 天内有效',42,1060,24,'#536579','left')
  ctx.drawImage(codePath,492,873,218,218)
}
