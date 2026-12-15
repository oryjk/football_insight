const $ = selector => document.querySelector(selector)
const fromHome = new URLSearchParams(location.search).get('from') === 'home'
const sheet = $('dialog')
const main = $('main')
const content = $('#content')
// Match the director's resolvePesPositionBadge for active squad members (no candidate tags).
const positions = { FW: 'CF', MF: 'CMF', DF: 'CB', GK: 'GK' }
const badge = key => `<span class="pes-pos ${key}">${positions[key]}</span>`
const domestic = ['中国', '中国香港', '中国台北']
const groups = ['全部', '本土', '外援']
const valueTab = '身价'
const limit = 30
let scope = 'player'
let metric = valueTab
let filter = { group: '全部', team: '', position: '' }
let visible = limit
let tableIndex = 0
let currentPlayer
let data
try {
  const response = await fetch('snapshot.json')
  data = await response.json()
} catch {
  content.textContent = '榜单加载失败，请刷新重试'
  throw new Error('无法读取榜单快照')
}

const { teams, players, stats, tables, synced, season } = data
const byId = new Map(players.map(p => [p.id, p]))
const valued = players.filter(p => p.value > 0).sort((a,b) => b.value - a.value)
const amount = p => p.value / 10000
const rank = (p, pool) => pool.filter(item => item.value > p.value).length + 1
const metricTabs = Object.keys(stats)
metricTabs.splice(2, 0, valueTab)
const teamTabs = ['球队排名', ...Object.keys(data.teamStats)]
const arrow = '<img class="arrow" src="../assets/chevron-right.svg" alt="">'
// Each snapshot sheet holds 10 × 10 square thumbnails, numbered in row order.
function sprite(index,kind) {
  const x = index % 10
  const y = Math.floor(index / 10) % 10
  const image = 'sheet-' + Math.floor(index / 100) + '.webp'
  return `<span class="${kind}" aria-hidden="true" style="background-image:url(${image});background-position:${x*100/9}% ${y*100/9}%"></span>`
}
const crest = team => sprite(data.crests[team],'crest')
const avatar = p => sprite(p.sprite,'face')
const action = (key, label, selected) => `<button data-action="${key}" aria-pressed="${selected}">${label}</button>`
const playerName = p => `<span class="player-name">${badge(p.position)}${p.name}</span>`
function announce(scene) {
  if (window.parent !== window) window.parent.postMessage({ scene }, location.origin)
}

function launchers() {
  $('#leader').innerHTML = `${valued[0].name}领跑 · <b>${amount(valued[0])} 万欧</b>`
  $('.stack').innerHTML = valued.slice(0,3).map(avatar).join('')
  $('.support').insertAdjacentHTML('beforeend',crest(77680))
  $('#launchers').innerHTML = tables.map((table,i) => `
    <button class="launch" data-action="table:${i}">
      <b><img src="../assets/standings-${i ? 'theory' : 'penalty'}.svg" alt="">${table.label}${arrow}</b>
      <span class="podium">${table.rows.slice(0,3).map(([team],j) =>
        `<span><i>${j+1}</i>${crest(team)}${teams[team]}</span>`).join('')}</span>
    </button>`).join('')
}

function renderTabs() {
  $('#scope').innerHTML = ['team','player'].map(key => {
    const selected = scope === key
    const icon = `<img src="../assets/scope-${key}-${selected ? 'active' : 'idle'}.svg" alt="">`
    return action('scope:'+key, icon + (key==='team' ? '球队榜' : '球员榜'), selected)
  }).join('')
  const tabs = $('#categories')
  tabs.innerHTML = (scope === 'team' ? teamTabs : metricTabs)
    .map(key => action('metric:'+key, key, key === metric)).join('')
  const selected = tabs.querySelector('[aria-pressed=true]')
  tabs.scrollLeft = selected.offsetLeft - (tabs.clientWidth - selected.offsetWidth) / 2
}

function leaders(top) {
  const crown = '<svg class="crown" viewBox="0 0 30 19" aria-hidden="true"><path d="M2 4l7 5 6-8 6 8 7-5-3 12H5zM5 17h20v2H5z" fill="currentColor"/></svg>'
  return `<div class="leaders">${[1,0,2].map(i => {
    const p = top[i]
    const no = rank(p,top)
    return `<button class="star place-${no}" data-action="player:${p.id}">
      <span class="portrait">${no===1 ? crown : ''}${avatar(p)}<i>${no}</i></span>
      <strong>${p.name}</strong><small>${badge(p.position)}${teams[p.team]}</small>
      <b>${amount(p)}<em>万欧</em></b></button>`
  }).join('')}</div>`
}

function playerRow(p, no, score, unit) {
  return `<button class="row" data-action="player:${p.id}">
    <i>${no}</i>${avatar(p)}<span>${playerName(p)}<small>${teams[p.team]}</small></span>
    <b>${score}<em>${unit}</em></b>${arrow}</button>`
}

function renderValues() {
  const list = valued.filter(p =>
    (filter.group === '全部' || (domestic.includes(p.country) ? '本土' : '外援') === filter.group) &&
    (!filter.team || p.team === Number(filter.team)) &&
    (!filter.position || p.position === filter.position))
  // Use a podium only when there is one winner and the third place isn't split by the cut.
  const showTop = list.length >= 3 && list[0].value > list[1].value && list[2].value !== list[3]?.value
  const start = showTop ? 3 : 0
  const dropdown = (key, label) => `<button class="select" data-action="filter:${key}" aria-pressed="${!!filter[key]}">${label}</button>`
  const rows = list.slice(start, visible).map(p => playerRow(p,rank(p,list),amount(p),'万欧')).join('')
  content.innerHTML = `
    <div class="heading"><h1>中超球员身价榜</h1>
      <button data-action="rules" aria-label="排名规则">i</button>
      <small>德转 · ${synced.slice(5).replace('-','/')} 同步</small>
    </div>
    <div class="filters">
      ${groups.map(key => action('group:'+key, key, filter.group === key)).join('')}
      ${dropdown('team', teams[filter.team] || '球队')}
      ${dropdown('position', filter.position ? badge(filter.position) : '位置')}
    </div>
    ${showTop ? leaders(list) : ''}
    ${rows ? `<div class="labels"><span>排名</span><span>球员 · ${list.length} 人</span><span>身价 ↓</span></div>${rows}` : ''}
    ${!list.length ? '<div class="empty">没有符合条件的球员</div>' : ''}
    ${list.length > visible ? '<button class="more" data-action="more">查看更多</button>' :
      list.length < valued.length ? '<button class="more" data-action="reset">重置筛选</button>' : ''}`
}

function tableRows(rows,unit) {
  return rows.map(([team, score],i) =>
    `<div class="row"><i>${i+1}</i>${crest(team)}<span>${teams[team]}</span><b>${score}<em>${unit}</em></b></div>`).join('')
}

function showSurface(scroll = true) {
  renderTabs()
  if (metric === valueTab) renderValues()
  else if (metric === '球队排名') {
    const toggle = ['含罚分','无罚分'].map((label,i) => action('penalty:'+i,label,tableIndex === i)).join('')
    content.innerHTML = `<div class="heading"><h1>球队排名</h1><div class="toggle">${toggle}</div></div>
      ${tableRows(tables[tableIndex].rows,'分')}`
  }
  else {
    const rows = scope === 'team' ? tableRows(data.teamStats[metric],metric.endsWith('率') ? '%' : '') :
      stats[metric].map(([id, score],i) => playerRow(byId.get(id),i+1,score,'')).join('')
    content.innerHTML = `<div class="heading"><h1>${metric}</h1><small>${season} 中超</small></div>${rows}`
  }
  if (scroll) main.scrollTop = $('#surface').offsetTop - 8
  announce(metric === valueTab ? 'rank' : 'boards')
}

function openSheet(title,body) {
  $('#sheet-title').textContent = title
  $('#sheet-body').innerHTML = body
  sheet.showModal()
  $('#sheet-body').scrollTop = 0
}

function openPlayer(p) {
  currentPlayer = p
  const groupRank = (pool, label) => `<div><small>${label}</small><b>第 ${rank(p,pool)} 名</b></div>`
  const summary = p.value ? `
    <div class="worth">德转身价<b>${amount(p)}<em>万欧</em></b></div>
    <div class="ranks">
      ${groupRank(valued,'中超')}
      ${groupRank(valued.filter(t => t.team === p.team),'队内')}
      ${groupRank(valued.filter(t => t.position === p.position),'同位置')}
    </div>
    <p>按全部有估值的中超球员排名，同身价并列。</p>
    <button class="primary" data-action="club:${p.team}">查看${teams[p.team]}身价榜</button>` : '<p>暂无德转身价</p>'
  openSheet('球员详情', `
    <div class="profile">${avatar(p)}<div><h2>${playerName(p)}</h2><small>${teams[p.team]}${p.number ? ' · '+p.number+' 号' : ''}${p.age ? ' · '+p.age+' 岁' : ''}</small></div></div>
    ${summary}`)
  announce('detail')
}

function pick(key) {
  const items = key === 'team' ? teams : positions
  const label = key === 'team' ? '球队' : '位置'
  openSheet('选择'+label, `<div class="options">` +
    [['','全部'+label], ...Object.entries(items)].map(([id,name]) =>
      action('set:'+key+':'+id, !id ? name : key === 'team' ? crest(id)+name : badge(id), filter[key] === id)
    ).join('') + '</div>')
}

function scene(name,team = '') {
  if (name === 'entry' && fromHome) return location.replace(new URLSearchParams(location.search).get('mode')==='season' ? '../home/?mode=season' : '../home/')
  sheet.close()
  const home = name === 'entry'
  $('#home').hidden = !home
  $('#launchers').hidden = $('#surface').hidden = home
  for (const [key,icon] of [['entry','home'],['boards','rankings']]) {
    const tab = $('footer [data-action="'+key+'"]')
    const active = (key === 'entry') === home
    tab.setAttribute('aria-current',String(active))
    tab.querySelector('img').src = '../assets/'+icon+(active ? '-active' : '')+'.png'
  }
  main.scrollTop = 0
  if (home) return announce('entry')
  scope = name === 'boards' ? 'team' : 'player'
  metric = name === 'boards' ? teamTabs[0] : valueTab
  filter = {group:'全部', team, position:''}
  visible = limit
  showSurface(name !== 'boards')
  if (name === 'detail') openPlayer(currentPlayer?.value ? currentPlayer : valued[0])
}

document.addEventListener('click', event => {
  if (event.target === sheet) sheet.close()
  const button = event.target.closest('button[data-action]')
  if (!button) return
  const [key, a, b] = button.dataset.action.split(':')
  switch(key) {
    case 'entry': case 'boards': case 'rank': case 'reset': return scene(key)
    case 'close': return sheet.close()
    case 'club': return scene('rank',a)
    case 'table': return openSheet(tables[a].label,tableRows(tables[a].rows,'分'))
    case 'penalty':
      tableIndex = Number(a)
      return showSurface(false)
    case 'player': return openPlayer(byId.get(Number(a)))
    case 'filter': return pick(a)
    case 'rules': return openSheet('排名规则',`
      <p>统计 ${season} 赛季中超现役名单中有德转估值的 ${valued.length} 名球员。身价是市场估值，不代表实际转会费。</p>
      <p>按身价从高到低排序，同价并列，后续名次顺延。筛选后重新计算名次，球员详情保留全联赛、队内及同位置排名。</p>
      <p>位置沿用「我来当总监」的现役名单分组，${Object.keys(positions).map(badge).join(' ')} 代表四个大类。</p>
      <p>本土与外援按名单的国家或地区字段区分，港澳台球员归入本土。以实际注册资格为准。</p>
      <p>数据来自 Transfermarkt（德转）<br>同步于 ${synced}</p>`)
    case 'scope':
      if (scope === a) return
      scope = a
      metric = a === 'team' ? teamTabs[0] : metricTabs[0]
      return showSurface(false)
    case 'metric':
      metric = a
      return showSurface()
    case 'more':
      visible += limit
      return renderValues()
    case 'group': filter.group = a; break
    case 'set': filter[a] = b; sheet.close(); break
    default: return
  }
  visible = limit
  showSurface()
})

sheet.onclose = () => {
  if (!sheet.open) announce(!$('#home').hidden ? 'entry' : metric === valueTab ? 'rank' : 'boards')
}
window.addEventListener('message',event => {
  if (event.source === window.parent && event.origin === location.origin &&
      ['entry','rank','detail'].includes(event.data?.scene)) scene(event.data.scene)
})
launchers()
scene(location.hash === '#home' ? 'entry' : location.hash === '#boards' ? 'boards' : 'rank')
