const $ = selector => document.querySelector(selector)
const modal = $('dialog')
const [data, round] = await Promise.all(['../player-value/snapshot.json', 'round.json'].map(async url => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(url)
  return response.json()
})).catch(error => {
  $('main').innerHTML='<div class="feed" style="margin-top:20px">预览数据加载失败，<a href="./">点击重新加载</a></div>'
  throw error
})
const {teams, players, tables} = data
const matches = round.matches
const positions = {FW:'CF',MF:'CMF',DF:'CB',GK:'GK'}
const stories = [
  ['国内','据报道朱炯即将执教中甲宁波 FC'],
  ['国际','据报道曼联接触奥斯梅恩经纪人'],
  ['留洋','魏祥鑫代表欧塞尔 B 队首发出战 68 分钟'],
]
const headlines = stories.map(([tag,text]) => `<div class="headline"><b>${tag}</b><span>${text}</span></div>`).join('')
$('#headlines').innerHTML = stories.map(([tag,text]) => `<button class="headline" data-do="news"><b>${tag}</b><span>${text}</span></button>`).join('')
// 记分牌使用斜体球衣数字。该轮比分最高为 6。
const digits = [
  'M6 0H29L35 6V50L29 56H6L0 50V6ZM12 10V46H23V10Z',
  'M6 7L17 0H26V56H14V14L6 18Z',
  'M0 6L6 0H29L35 6V25L29 31L12 36V46H35V56H0V33L6 27L23 22V10H12V18H0Z',
  'M0 6L6 0H29L35 6V23L30 28L35 33V50L29 56H6L0 50V38H12V46H23V33H11V23H23V10H12V18H0Z',
  'M2 0H14V29H22V9H33V29H37V40H33V56H22V40H2Z',
  'M0 0H35V10H12V21H29L35 27V50L29 56H6L0 50V39H12V46H23V31H0Z',
  'M6 0H29L35 6V15H23V10H12V21H29L35 27V50L29 56H6L0 50V6ZM12 31V46H23V31Z'
]
const numeral = n => `<svg viewBox="0 0 37 56" aria-hidden="true"><path fill-rule="evenodd" d="${digits[n]}"/></svg>`
function sprite(i,cls) {
  return `<span class="${cls}" style="background-image:url(../player-value/sheet-${Math.floor(i/100)}.webp);background-position:${i%10*100/9}% ${Math.floor(i/10)%10*100/9}%"></span>`
}
const crest = id => sprite(data.crests[id],'crest')
const face = p => sprite(p.sprite,'face')
const pos = p => `<span class="pos ${p.position}">${positions[p.position] || '–'}</span>`
const go = (label,where)=>`<button class="cta" style="width:100%" data-do="${where}">${label}</button>`
const matchFor = id => matches.findIndex(m => m.home===id || m.away===id)
let club=Number(sessionStorage.getItem('previewClub'))
if(matchFor(club)<0) club=77680

function renderClub(){
  const {home,away,score}=matches[matchFor(club)]
  const side = id => `<span class="team">${crest(id)}<span class="team-name">${club===id?'<span class="star">★</span>':''}${teams[id]}</span></span>`
  $('#score').innerHTML = side(home)+`<span class="tally"><span class="digits" aria-label="${score.join(' 比 ')}">${score.map(numeral).join('<i></i>')}</span><small>已结束</small></span>`+side(away)
  $('#club').innerHTML=crest(club)+teams[club]
  $('#recap').innerHTML = matches.map(matchRow).filter((_,i)=>i!==matchFor(club)).slice(0,3).join('')
}

function matchRow(m,i){
  return `<button class="result" data-do="stats:${i}"><span>${teams[m.home]}${crest(m.home)}</span><b>${m.score.join('<i>:</i>')}</b><span>${crest(m.away)}${teams[m.away]}</span></button>`
}
function showSheet(title,html){
  $('#sheet-title').textContent=title
  $('#body').innerHTML=html
  if(!modal.open)modal.showModal()
  $('#body').scrollTop=0
  if(parent!==window)parent.postMessage({view:({'切换主队':'pick','比赛数据':'stats'})[title]||'home'},location.origin)
}
function showGame(index){
  const m=matches[index]
  const stats=Object.entries({possession:'控球率',attacks:'进攻',target:'射正',corners:'角球'}).map(([field,label])=>{
    const [a,b]=m[field], unit=field==='possession'?'%':''
    return `<div><b>${a}${unit}</b>${label}<b>${b}${unit}</b></div><aside><i style="flex:${a}"></i><i style="flex:${b}"></i></aside>`
  }).join('')
  showSheet('比赛数据',`<small>中超 · 第 ${round.round} 轮　${round.date}　已结束</small>${matchRow(m,index)}<div class="stats">${stats}</div>${go('查看本轮全部比赛','round')}`)
}
function table(goals=false) {
  $('.tabs [data-do=table]').setAttribute('aria-pressed',!goals)
  $('.tabs [data-do=goals]').setAttribute('aria-pressed',goals)
  const rows=goals?data.stats['进球']:tables[0].rows
  $('#standings').innerHTML=rows.slice(0,5).map(([id,value],i)=>{
    const p=goals&&players.find(x=>x.id===id)
    const name=goals?face(p)+pos(p)+p.name:crest(id)+teams[id]
    return `<button class="row" data-do="${goals?'player:'+id:'stats:'+matchFor(id)}"><em>${i+1}</em>${name}<b>${value} <small>${goals?'球':'分'}</small></b></button>`
  }).join('')
}
function listen(){
  if(!window.speechSynthesis || !window.SpeechSynthesisUtterance) return showSheet('每日电报','<p>当前浏览器不支持语音朗读。</p>'+headlines)
  const button=$('.listen')
  if(button.classList.contains('playing')) return stopAudio()
  const utterance=new SpeechSynthesisUtterance(stories.map(s=>s.join('，')).join('。'))
  utterance.lang='zh-CN'
  utterance.onend=stopAudio
  utterance.onerror=e=>{
    stopAudio()
    if(!['interrupted','canceled'].includes(e.error))showSheet('每日电报','<p>此设备暂无可用的中文朗读语音。</p>'+headlines)
  }
  button.classList.add('playing')
  $('.listen span').textContent='停止'
  speechSynthesis.speak(utterance)
}
function stopAudio(){
  $('.listen').classList.remove('playing')
  $('.listen span').textContent='听电报'
  window.speechSynthesis?.cancel()
}
function action(key){
  const [name,arg]=key.split(':')
  const squad=players.filter(p=>p.team===club)
  switch(name){
    case 'home': modal.close(); $('main').scrollTop=0;break
    case 'close':modal.close();break
    case 'pick':
      showSheet('切换主队','<div class="choices">'+tables[0].rows.map(([id])=>`<button data-do="choose:${id}" aria-pressed="${club===id}">${crest(id)}${teams[id]}</button>`).join('')+'</div>')
      break
    case 'choose':
      club=Number(arg)
      sessionStorage.setItem('previewClub',club)
      renderClub()
      modal.close()
      break
    case 'stats':showGame(arg===undefined?matchFor(club):Number(arg));break
    case 'news':showSheet('每日电报','<small>12 月 15 日 · 星期二　/　今日焦点</small>'+headlines+go('返回首页','close'));break
    case 'listen':listen();break
    case 'round':showSheet('本轮战报',matches.map(matchRow).join(''));break
    case 'goals':case 'table':table(name==='goals');break
    case 'player': {
      const p=players.find(x=>x.id===Number(arg))
      showSheet(p.name,`<div class="row">${face(p)}${pos(p)}${teams[p.team]}<b>${p.value?p.value/10000+' 万欧':'暂无估值'}</b></div><a class="cta" href="../player-value/?from=home">查看身价榜</a>`)
      break
    }
    case 'fans':case 'lineup':case 'director':{
      const title={fans:'球员点赞',lineup:'排阵容',director:'我来当总监'}[name]
      const roster=squad.filter(p=>name!=='director'||p.country!=='中国')
      showSheet(title,`<small>${teams[club]} · ${name==='director'?'外援':'球队'}名单预览</small>`+roster.map(p=>`<button class="row" data-do="player:${p.id}">${face(p)}${pos(p)}${p.name}<b>${p.number?'#'+p.number:''}</b></button>`).join(''))
      break
    }
    case 'insight':showGame(matchFor(club));break
    case 'user':showSheet('我的主队','<div class="row">'+crest(club)+teams[club]+'</div>'+go('切换主队','pick'));break
    case 'seat':showSheet('换座','<p>本轮比赛已经结束，暂无可换座的场次。</p>');break
  }
}
document.addEventListener('click',event=>{
  if(event.target===modal)modal.close()
  const key=event.target.closest('[data-do]')?.dataset.do
  if(key)action(key)
})
window.addEventListener('pagehide',stopAudio)
modal.addEventListener('close',()=>{
  if(parent!==window)parent.postMessage({view:'home'},location.origin)
})
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent)return
  if(['home','pick','stats'].includes(e.data?.view))action(e.data.view)
})
renderClub()
table()
if(parent!==window)parent.postMessage({view:'home'},location.origin)
if(['#pick','#stats'].includes(location.hash))action(location.hash.slice(1))
