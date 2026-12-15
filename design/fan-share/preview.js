const root = document.querySelector('main')
const data = await fetch('../player-value/snapshot.json')
  .then(r => r.json())
  .catch(() => { root.textContent = '没能读到榜单快照，请刷新重试。' })
export const date = data?.synced
export function player(id) {
  const p = data.players.find(row => row.id === id)
  return { ...p, club: data.teams[p.team] }
}
export function face({sprite}) {
  const path = '../player-value/sheet-' + Math.floor(sprite / 100) + '.webp'
  const x = sprite % 10, y = Math.floor(sprite/10) % 10
  return `<span class="face" aria-hidden="true" style="background-image:url(${path});background-position:${x*100/9}% ${y*100/9}%"></span>`
}
export function action(text, disabled=false) {
  return `<button class="action" ${disabled?'disabled':''}>${text}</button>`
}
export function compare(me, friend) {
  return `<div class="score"><span>我</span><i>${me}</i>∶<i>${friend}</i><span>好友</span></div>`
}
export function show(content) {
  root.innerHTML = content
  window.scrollTo(0,0)
}
export function reset(start) {
  if (!data) return
  document.querySelector('#reset').onclick=start
  start()
}
export function sendCard({mine,title,people,label,text,start,back}) {
  show(`<header>${mine?'我的分享预览':'球迷群 · 好友发来一张卡片'}<i>DEMO</i></header>
    <button class="message">
      <span class="brand"><img src="../assets/logo.png" alt=""> 足球洞察</span>
      <b>${title}</b>
      <span class="poster">
        <small>${label}</small><strong>${text}</strong>
        <span class="people">${people.map(p=>`<span>${face(p)}${p.name}</span>`).join('')}</span>
      </span>
      <small>小程序　·　${mine?'好友可以从这张卡片参与':'点开直接玩'}</small>
    </button>
    ${action(mine?'模拟下一位好友打开':'打开群聊卡片')}
    ${back?'<button class="more">返回我的结果</button>':''}
    <footer>交互原型 · 使用示例好友记录，不会发送消息</footer>`)
  document.querySelector('.message').onclick=start
  document.querySelector('.action').onclick=start
  if (back) document.querySelector('.more').onclick=back
}
