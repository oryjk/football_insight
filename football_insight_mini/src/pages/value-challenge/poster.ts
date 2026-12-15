import type { Round } from '../../types/valueChallenge'
import { labels } from './helpers'

// 海报画布只负责可变的文字、球员和微信码。原画按索引从 MinIO 加载。
export const presets = [
  { name:'凌空', bg:'#05101b', accent:'#cbff39', soft:'#bed0d4' },
  { name:'锦城', bg:'#150e1d', accent:'#ffcf80', soft:'#ebcfc4' },
  { name:'破浪', bg:'#020f26', accent:'#83e6ff', soft:'#bad5ee' },
]
export const poster = { canvasId:'challenge-poster', width:750, height:1120 }
export const card = { canvasId:'challenge-card', width:750, height:600 }
export type Result = Round & { score:number; longest:number }
export interface Artwork { path:string; width:number; height:number }

export function drawChallenge(ctx:UniApp.CanvasContext, game:Result, style:number,
  faces:string[], kind:'card'|'poster', codePath:string, art:Artwork) {
  if (kind==='poster' && !codePath) throw Error('缺少小程序码')
  if (!art?.path || !art.width || !art.height) throw Error('底图未就绪')
  const theme=presets[style]
  const full=kind==='poster'
  const h=full?poster.height:card.height
  const white='#ffffff'
  const text=(value:string,x:number,y:number,size:number,color=white,bold=true,limit=690)=>{
    ctx.font=(bold?'bold ':'')+size+'px sans-serif'
    let width=ctx.measureText(value).width
    if(width>limit) {
      ctx.font=(bold?'bold ':'')+Math.floor(size*limit/width)+'px sans-serif'
      width=ctx.measureText(value).width
    }
    ctx.setTextAlign('left')
    ctx.setFillStyle(color)
    ctx.fillText(value,x,y)
    return width
  }
  const tilted=(s:string,x:number,y:number,size:number,color:string)=>{
    ctx.save()
    ctx.setTransform(1,0,-0.13,1,x,y)
    const width=text(s,0,0,size,color)
    ctx.restore()
    return width
  }
  const veil=(start:number,end:number,from:string,to:string)=>{
    const grad=ctx.createLinearGradient(0,start,0,end)
    grad.addColorStop(0,from);grad.addColorStop(1,to)
    ctx.setFillStyle(grad);ctx.fillRect(0,start,750,end-start)
  }
  const disc=(x:number,y:number,r:number)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
    ctx.setFillStyle(white);ctx.fill()
  }
  const scale=Math.max(750/art.width,1120/art.height)
  ctx.drawImage(art.path,(750-art.width*scale)/2,full||style===0?0:-86,art.width*scale,art.height*scale)
  veil(0,150,'rgba(1,6,16,0.72)','rgba(1,6,16,0)')
  veil(full?385:245,h,'rgba(2,7,17,0)',theme.bg)
  ctx.save()
  ctx.setTransform(1,0,-0.36,1,50,43)
  ctx.setFillStyle(theme.accent)
  for(let i=0;i<3;i++)ctx.fillRect(i*13,0,8,27)
  ctx.restore()
  tilted('足球洞察',94,70,31,white)
  if(full)text('懂 球 挑 战',558,68,26,white,true,150)
  const title=game.mode==='club'?game.pairs[0][0].team_name:labels[game.mode]
  if(!full){
    veil(320,600,"rgba(2,7,17,0)",theme.bg)
    text(title+'   /   中超身价挑战',42,436,32,theme.accent)
    const n=tilted(game.score+' / '+game.pairs.length,38,556,106,white)
    text('来答同一套题 ›',80+n,541,40,white,true,625-n)
    return
  }
  veil(465,810,"rgba(2,7,17,0)","rgba(2,7,17,0.65)")
  veil(810,h,"rgba(2,7,17,0.65)","rgba(2,7,17,0)")
  text('中 超 身 价 挑 战     /     '+title,43,622,31,white,true,660)
  const w=tilted(String(game.score).padStart(2,'0'),32,806,186,theme.accent)
  tilted('/ '+game.pairs.length,w+65,798,77,white)
  text('最长连对',535,714,29,theme.soft)
  text(game.longest+' 题',535,785,56,white,true,174)
  ctx.setFillStyle('rgba(255,255,255,0.28)');ctx.fillRect(43,849,664,2)
  text('第一题，谁的身价更高？',43,918,35,white,true,423)
  game.pairs[0].forEach((player,i)=>{
    const x=i?291:77,y=983
    ctx.save();disc(x,y,32);ctx.clip()
    if(faces[i])ctx.drawImage(faces[i],x-32,y-32,64,64)
    else text(player.player_name.slice(0,1),x-16,y+12,32,theme.bg)
    ctx.restore()
    const chars=Array.from(player.player_name)
    text(chars.length>5?chars.slice(0,4).join('')+'…':player.player_name,x+44,y+10,28,white,true,130)
  })
  text('长按识别小程序码，和我答同一套题',44,1070,25,theme.accent,true,435)
  // 保留完整方形白底，避免裁掉小程序码右下角标识。
  ctx.setFillStyle(white)
  ctx.fillRect(499,877,208,208)
  ctx.drawImage(codePath,505,883,196,196)
}
