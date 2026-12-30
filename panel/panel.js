'use strict'
/* The panel beside Krillion: which prompt is on the page, and its answers. reader.js in the game's tab says what's there. */
const $ = s => document.querySelector(s)
const B = KrillBook; const { norm, key } = B
const LIMIT = 25000; const HOST = 'com.krilldeck.host'
const store = { get: (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or } catch { return or } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
function el (tag, props, ...kids) {
  const n = document.createElement(tag)
  for (const [k, v] of Object.entries(props || {})) if (v != null && v !== false) k.startsWith('on') ? n[k] = v : k === 'className' ? n.className = v : n.setAttribute(k, v === true ? '' : v)
  n.append(...kids.flat().filter(k => k != null && k !== false)); return n
}

/* ---- the book, and each day's answers ---- */
let base = []; let days = store.get('days', {}); let dayWhy = ''; let tried = 0; let fetching = false
const dayET = (back = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now() - back * 864e5)
const numberOf = day => Math.round((Date.parse(day) - Date.parse('2026-07-16')) / 864e5)
let around = [] // the prompts that are likely now: today's, and those of the day you're playing from the archive
const today = () => days[dayET()] || []
function fillBook () { B.load([...base, ...Object.entries(days).flatMap(([d, l]) => l.map(b => ({ ...b, t: numberOf(d) })))]); likely(now.t) }
function likely (t) { const n = numberOf(dayET()); around = B.all().filter(e => e.t === n || (t >= 0 && e.t === t)) }
const known = (text, typing) => B.find(text) || (typing ? B.soon(around, text) : B.among(around, text))
async function getDays (force) {
  const day = dayET(); if (fetching || (days[day] && !force) || (!force && Date.now() - tried < 3 * 60e3)) return
  fetching = true; tried = Date.now()
  try {
    const { got, why } = await KrillDays.get(day); dayWhy = got.length ? '' : why
    if (got.length) keepDay(day, got)
    status(); if (view === 'today') draw()
    const last = Math.max(...base.map(b => b.t)) // days you missed, a few at a time and not all at once
    for (let back = 1; back <= 10; back++) { const d = dayET(back); if (days[d] || numberOf(d) <= last) continue; await new Promise(resolve => setTimeout(resolve, 1500)); const r = await KrillDays.get(d); if (r.got.length) keepDay(d, r.got) }
  } finally { fetching = false }
}
function keepDay (day, got) {
  days[day] = got; store.set('days', days); fillBook()
  if (now.prompt && now.from !== 'book') { const b = known(now.prompt); if (b) start(now.prompt, b, now.since) } // its answers came after the prompt did
}

/* ---- the prompt you're on ---- */
const blank = () => ({ prompt: '', pool: [], said: new Map(), mine: new Set(), from: '', near: '', t: -1, since: 0, why: '', asks: 0, put: '' })
let now = blank(); let page = { texts: [], names: [], box: false, typed: '' }; const past = []; let port = null
const free = () => { const s = new Set(); return now.pool.filter(p => { const n = norm(p.a); return n && !now.said.has(n) && !s.has(n) && s.add(n) }) }
const five = () => { const f = free(); const g = f.find(p => p.t === 'k') || f[0]; return g ? [g, ...f.filter(p => p !== g).slice(0, 4)] : [] }
function start (text, b, since = Date.now()) {
  stopClaude(); if (now.prompt && !past.includes(now)) { past.push(now); if (past.length > 20) past.shift() }
  const old = !b && past.find(p => key(p.prompt) === key(text)); /* Claude's answers are kept, but it's a new round */ if (old) { now = old; now.since = since; now.put = ''; now.inBox = false; now.said = new Map() } else {
    now = { ...blank(), prompt: text, since, from: b ? 'book' : 'new' }
    if (b) { now.near = b.near; now.t = b.t ?? -1; now.pool = [...b.k.map((a, i) => ({ a, t: 'k', w: i ? 'Listed as the winner elsewhere' : b.n || '' })), ...b.d.map(a => ({ a, t: 'd', w: '' }))]; likely(now.t) }
  }
  say(''); scan(); if (now.from === 'new' && !now.pool.length) askClaude()
}
// Answers other players have used make room for the next ones.
function scan () {
  if (now.put && page.box) { const typed = norm(page.typed); if (typed === norm(now.put)) now.inBox = true; else if (now.inBox && !typed) { now.said.set(norm(now.put), now.put); now.mine.delete(norm(now.put)); now.put = ''; now.inBox = false } } // it left the box while the prompt stayed: you sent it
  if (now.prompt && now.pool.length) { const list = free().filter(p => !now.mine.has(norm(p.a))).map(p => p.a); for (const a of B.onPage(list, page.texts, now.prompt)) now.said.set(norm(a), a) }
  if (now.prompt && now.pool.length && now.said.size && free().length < 3 && page.box && now.asks < 3) askClaude()
  render()
}

let wait = null; let waitText = ''
function onSeen (seen) {
  page = seen; const names = [...seen.names].sort((a, b) => b.size - a.size)
  const hits = new Map(); for (const n of names) { const b = B.find(n.t); if (b && !hits.has(b.p)) hits.set(b.p, n.t) }
  const sure = [...hits.values()][0]
  if (hits.size > 1 && !seen.box) return scan() // a list of them, such as the results
  const text = sure || names[0]?.t || B.lead(seen.texts)
  if (!text || key(text) === key(now.prompt)) { clearTimeout(wait); waitText = ''; return scan() }
  const b = sure || !names.length ? B.find(text) : B.soon(around, text); if (b) { clearTimeout(wait); waitText = ''; if (key(b.p) !== key(now.prompt)) start(sure || b.p, b); else scan(); return }
  if (now.prompt && now.from === 'book' && key(now.prompt).startsWith(key(text))) return scan() // still being typed out
  if (text !== waitText) { waitText = text; clearTimeout(wait); wait = setTimeout(() => { waitText = ''; const b = known(text); if (b || page.box) start(text, b) }, 450) } // new: it has to stay the same for a moment
  scan()
}

/* ---- Claude, through the helper on this PC, on your own plan ---- */
let helper = null // null: not looked yet, false: isn't there, else what it can do
let askText = ''
function stopClaude () { const p = port; port = null; now.asking = false; try { p?.disconnect() } catch {} }
function askClaude (again) {
  if (!now.prompt || port || (helper === false && !again) || (now.asks >= 3 && !again)) return render()
  const me = now; let kept = []; let p; me.asks++; me.why = ''
  try { p = chrome.runtime.connectNative(HOST) } catch { helper = false; return render() }
  port = p; me.asking = true; kept = [...me.pool]
  const end = why => { if (port !== p) return; port = null; clearTimeout(late); me.asking = false; me.why = why || ''; try { p.disconnect() } catch {} if (now === me) scan() }
  const late = setTimeout(() => end('slow'), 45000)
  p.onMessage.addListener(m => {
    if (port !== p) return
    helper ||= {}
    if (m.text) { me.pool = [...kept, ...B.parse(m.text)]; if (now === me) scan() }
    if (m.done) end(m.error || (B.parse(m.text || '').length || me.pool.length > kept.length ? '' : 'other'))
  })
  p.onDisconnect.addListener(() => { const gone = chrome.runtime.lastError?.message || ''; if (/not found|forbidden/i.test(gone)) helper = false; end(helper === false ? 'helper' : 'other') })
  const said = [...new Set([...me.said.values(), ...kept.map(x => x.a)])].join(', ') || 'nothing yet'
  p.postMessage({ do: 'ask', text: askText.replace('{{PROMPT}}', () => me.prompt).replace('{{SAID}}', () => said).replace('{{EXAMPLES}}', () => B.examples(me.prompt, 8)) })
  render()
}
// Without the helper: Claude in a window of its own, with the question ready.
function openClaude () {
  const q = `Krillion trivia. Prompt: "${now.prompt}". Rarer correct answers score more. Give the best "One in a Krillion" pick (real, a literal fit, with a surprising story behind it), then 4 safe Deep Cuts (correct, specific, hardly ever typed). Standard names of 1 to 4 words, one per line, best first, with a few words on what each is. Be quick.\n\nReal winners from similar prompts:\n${B.examples(now.prompt, 5)}`
  navigator.clipboard.writeText(q).catch(() => {}); chrome.windows.create({ url: 'https://claude.ai/new?q=' + encodeURIComponent(q), type: 'popup', width: 560, height: 720 }); say('If Claude’s box is empty, paste: the question is copied.')
}
const WHY = { helper: '', login: 'Claude Code needs you to sign in once.', missing: 'Claude Code isn’t on this PC.', limit: 'Your Claude limit is reached for now.', slow: 'Claude took too long.', other: 'Claude didn’t answer.' }

/* ---- updates: the helper puts new files in place, and the panel restarts when you're not using it ---- */
async function checkUpdate (force) {
  if (!force && Date.now() - store.get('checked', 0) < 60 * 60e3) return
  const r = await chrome.runtime.sendNativeMessage(HOST, { do: 'update' }).catch(e => ({ gone: String(e.message) }))
  if (r.gone) { if (/not found|forbidden/i.test(r.gone)) helper = false; if (view === 'more') draw(); return r }
  helper = r; if (!r.error) store.set('checked', Date.now())
  if (r.version && r.version !== chrome.runtime.getManifest().version) { $('#update').hidden = false; chrome.runtime.sendMessage({ ready: r.version }).catch(() => {}) }
  if (view === 'more') draw(); return r
}
chrome.runtime.connect({ name: 'panel' }) // lets background.js know when the panel closes

/* ---- the game's tab ---- */
const ours = url => /^https:\/\/(www\.)?krillion\.io\//.test(url || ''); let tab = null; let myWindow = null
async function findTab () {
  myWindow ??= (await chrome.windows.getCurrent()).id
  const all = (await chrome.tabs.query({})).filter(t => ours(t.url)); const best = all.find(t => t.active && t.windowId === myWindow) || all.find(t => t.id === tab) || all.find(t => t.windowId === myWindow) || all[0]
  tab = best?.id ?? null; if (tab == null) { page = { texts: [], names: [], box: false }; return render() }
  const m = await chrome.tabs.sendMessage(tab, { hello: true }).catch(() => null)
  if (m?.seen) onSeen(m.seen); else { if (!m) chrome.scripting.executeScript({ target: { tabId: tab }, files: ['reader.js'] }).catch(() => {}); render() } // open since before it was added
}
chrome.runtime.onMessage.addListener((m, from) => { if (m?.seen && from.tab && ours(from.url)) { if (tab == null || (from.tab.active && from.tab.windowId === myWindow)) tab = from.tab.id; if (from.tab.id === tab) onSeen(m.seen) } })
chrome.tabs.onActivated.addListener(findTab); chrome.tabs.onRemoved.addListener(findTab); chrome.tabs.onUpdated.addListener((id, c) => { if (c.status === 'complete') findTab() })
async function openGame () { if (tab != null) return chrome.tabs.update(tab, { active: true }); const [t] = await chrome.tabs.query({ active: true, windowId: myWindow }); /^(chrome|edge):\/\/newtab|^about:blank/.test(t?.url || t?.pendingUrl || '') ? chrome.tabs.update(t.id, { url: 'https://krillion.io/' }) : chrome.tabs.create({ url: 'https://krillion.io/' }) }

/* ---- drawing: only when something is different, so a button is never swapped under your pointer ---- */
let view = 'play'; let drawn = ''; let note = ''; let saidTimer = null
function say (t) { clearTimeout(saidTimer); note = t; if (t) saidTimer = setTimeout(() => { note = ''; render() }, 6000); render() }
async function press (p) {
  now.mine.add(norm(p.a)); navigator.clipboard.writeText(p.a).catch(() => {})
  const put = tab != null && (await chrome.tabs.sendMessage(tab, { fill: p.a }).catch(() => null))?.ok; if (put) { now.put = p.a; now.inBox = true }
  say(put ? `${p.a} is in the box. Send it in the game.` : `Copied ${p.a}`)
}
const used = p => { now.said.set(norm(p.a), p.a); now.mine.delete(norm(p.a)); scan() }
function render () {
  const f = five(); const g = f[0]; const book = now.from === 'book'; const real = g?.t === 'k' && book; const none = !g && now.prompt; const thinking = !!now.asking
  const s = {
    prompt: now.prompt || (tab == null ? 'Open Krillion to begin.' : 'Start a dive and the answers show here.'),
    kind: !now.prompt ? 'One in a Krillion' : real ? now.near ? 'The winner, worded a little differently' : 'The real winner' : book ? g ? 'Next best' : 'All used' : g ? 'Claude’s best guess' : 'A new prompt',
    gem: g ? g.a : !now.prompt ? tab == null ? 'Open Krillion' : 'Ready' : thinking ? 'Asking Claude…' : 'Ask Claude',
    why: g ? now.near && real ? `Listed as: ${now.near}` : g.w : none && !thinking ? WHY[now.why] || (helper === false ? 'Opens Claude with the question ready.' : '') : none ? 'It isn’t in the answer book. Takes about 5 seconds.' : '',
    off: !g && (thinking || (!now.prompt && tab != null)), deep: f.slice(1).map(p => [p.a, p.w]), more: thinking && f.length > 0 && f.length < 5,
    like: none ? B.similar(now.prompt, 4).map(b => [b.k[0], b.p.replace(/^Name /, '')]) : [], said: [...now.said], note: note || (g ? 'Press one to use it' : ''), next: !!g, idle: !now.prompt
  }
  status(); const sig = JSON.stringify(s); if (sig === drawn) return
  const fresh = !drawn || JSON.parse(drawn).gem !== s.gem; drawn = sig
  $('#prompt').textContent = s.prompt; $('#prompt').classList.toggle('muted', s.idle); $('#gemKind').textContent = s.kind; $('#gemA').textContent = s.gem; $('#gemA').disabled = s.off; $('#gemW').textContent = s.why; $('#gemSaid').hidden = !g; $('#gem').classList.toggle('busy', thinking && !g)
  if (fresh) { $('#gem').classList.remove('pop'); void $('#gem').offsetWidth; $('#gem').classList.add('pop') }
  const have = [...$('#deep').querySelectorAll('.item[data-a]')]; const want = s.deep.map(d => d.join('\n'))
  if (have.map(n => n.dataset.a).join('|') !== want.join('|') || s.like.length || s.more || s.idle || $('#deep .off,#deep .near')) {
    const old = new Map(have.map(n => [n.dataset.a, n])) // rows that stay are the same buttons
    $('#deep').replaceChildren(...f.slice(1).map((p, i) => old.get(want[i]) || el('div', { className: 'item', 'data-a': want[i] }, el('button', { title: 'Put it in the box', onclick: () => press(p) }, p.a, p.w && el('small', {}, p.w)), el('button', { className: 'chip', onclick: () => used(p) }, 'Said'))),
      ...(s.idle ? [el('div', { className: 'item off' }, 'Deep Cuts go here')] : s.more ? [el('div', { className: 'item off' }, 'More on the way…')] : []),
      ...(s.like.length ? [el('div', { className: 'near' }, 'Winners from similar prompts. They may not fit this one:', ...s.like.map(([a, p]) => el('span', {}, el('b', {}, a), ' for ', p)))] : []))
  }
  $('#skipped').replaceChildren(...(s.said.length ? ['Said: ', ...s.said.map(([n, a]) => el('button', { title: 'Put it back', onclick: () => { now.said.delete(n); now.mine.add(n); render() } }, a))] : []))
  $('#note').textContent = s.note; $('#more').hidden = !s.next
}
$('#gemA').onclick = () => { const g = five()[0]; if (g) return press(g); if (!now.prompt) return openGame(); helper === false ? openClaude() : now.why === 'login' ? chrome.runtime.sendNativeMessage(HOST, { do: 'signin' }).then(() => { now.why = ''; now.asks = 0; render() }).catch(() => openClaude()) : askClaude(true) }
$('#gemSaid').onclick = () => { const g = five()[0]; if (g) used(g) }
$('#more').onclick = () => { for (const p of five()) now.said.set(norm(p.a), p.a); if (free().length < 1) askClaude(true); render() }
function status () { const t = now.asking ? 'Asking Claude' : now.prompt ? now.from === 'book' ? 'From the answer book' : 'New to the answer book' : today().length ? 'Today’s 7 are ready' : dayWhy ? 'Today isn’t listed yet' : 'Getting today’s answers'; if ($('#status').textContent !== t) $('#status').textContent = t }

const line = b => el('div', { className: 'line' }, el('div', {}, el('div', { className: 'q' }, b.p), el('div', { className: 'a' }, b.k.join(' or ') || 'No winner listed'), b.n && el('div', { className: 'w' }, b.n), b.d.length > 0 && el('div', { className: 'd' }, 'Deep Cuts: ' + b.d.slice(0, 5).join(', '))), b.k[0] && el('button', { className: 'small', onclick: e => { navigator.clipboard.writeText(b.k[0]); e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy' }, 1200) } }, 'Copy'))
function draw () {
  $('#nav').replaceChildren(...[['play', 'Play'], ['today', 'Today'], ['book', 'Book'], ['more', 'More']].map(([id, label]) => el('button', { 'aria-current': view === id ? 'page' : null, onclick: () => { view = id; draw() } }, label)))
  const m = $('#main'); const play = view === 'play'; $('#now').hidden = $('footer').hidden = !play; m.hidden = play; if (play) return render()
  if (view === 'today') {
    const l = today(); const day = new Date(dayET() + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    m.replaceChildren(el('span', { className: 'pill' + (l.length ? ' ok' : '') }, day), l.length ? el('div', { className: 'card' }, l.map(line)) : el('div', { className: 'empty' }, el('h2', {}, 'Not here yet'), el('p', {}, `Nobody has listed them so far (${dayWhy || 'still loading'}). It looks again every few minutes.`), el('button', { className: 'primary', onclick: () => getDays(true) }, 'Try now')))
  } else if (view === 'book') {
    const out = el('div', { className: 'card' }); const count = el('span', { className: 'muted small' }); const field = el('input', { type: 'search', placeholder: 'Search a prompt or an answer', 'aria-label': 'Search the answer book' })
    const all = B.all().map(b => [norm(b.p + ' ' + b.k.join(' ')), b]); let t = null
    const show = () => { const q = norm(field.value).split(' ').filter(Boolean); const hit = all.filter(([s]) => q.every(w => s.includes(w))).map(x => x[1]).sort((a, b) => b.t - a.t); count.textContent = hit.length === 1 ? '1 prompt' : `${hit.length.toLocaleString('en')} prompts`; out.replaceChildren(...(hit.length ? hit.slice(0, 50).map(line) : [el('div', { className: 'empty' }, 'Nothing with those words.')])) }
    field.oninput = () => { clearTimeout(t); t = setTimeout(show, 80) }; m.replaceChildren(field, count, out); show(); field.focus()
  } else {
    const v = chrome.runtime.getManifest().version; const h = helper
    m.replaceChildren(el('div', { className: 'card rows' },
      el('div', {}, el('b', {}, 'Version ' + v), el('p', {}, h === false ? 'The helper isn’t set up, so it can’t update by itself. Run Install.bat from the Krill Deck folder.' : h?.error ? `Couldn’t check for updates (${h.error}).` : h?.version && h.version !== v ? `Version ${h.version} is ready.` : h ? 'This is the newest one. It checks by itself.' : 'Checking for updates…')), el('button', { className: 'small', onclick: e => { e.target.disabled = true; helper = null; checkUpdate(true).then(draw) } }, 'Check now')),
    el('div', { className: 'card rows' }, el('div', {}, el('b', {}, 'Claude, for new prompts'), el('p', {}, h === false ? 'Needs the helper too. Until then Ask Claude opens a window.' : h?.claude === false ? 'Claude Code isn’t on this PC.' : 'Answers by itself through Claude Code, on your own plan. No API key.')), h !== false && el('button', { className: 'small', onclick: () => chrome.runtime.sendNativeMessage(HOST, { do: 'signin' }).catch(() => {}) }, h?.claude === false ? 'Get it' : 'Sign in')),
    el('div', { className: 'card rows' }, el('div', {}, el('b', {}, 'Look'), el('p', {}, 'Dark or light')), el('button', { className: 'small', onclick: () => { theme = theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = theme; store.set('look', theme) } }, 'Switch')),
    el('p', { className: 'muted small' }, 'The panel reads the words on krillion.io and nothing else you have open. Each day’s answers come from minutecryptic.today, or krillionanswersguide.com when that one is down.'))
  }
  m.scrollTop = 0
}
let theme = store.get('look', 'dark'); document.documentElement.dataset.theme = theme
$('#update').onclick = () => chrome.runtime.reload()

let clock = ''
setInterval(() => {
  const left = now.since ? Math.max(0, LIMIT - (Date.now() - now.since)) : 0; const s = left ? Math.ceil(left / 1000) + ' s' : ''; if (s === clock) return
  clock = s; $('#left').textContent = s; $('#clock i').style.transform = `scaleX(${Math.max(0, left - 1000) / LIMIT})`; $('#clock').classList.toggle('low', left < 8000)
}, 200)
setInterval(getDays, 30000)

;(async () => {
  draw(); findTab()
  const j = f => fetch(f).then(r => r.json()).catch(() => null); const [bank, notes, ask] = await Promise.all([j('bank.json'), j('notes.json'), fetch('ask.txt').then(r => r.text())])
  askText = ask.trim(); base = (bank || []).map(b => ({ ...b, n: notes?.[key(b.p)] || '' })); fillBook(); getDays(); checkUpdate(true); if (page.names.length) onSeen(page)
})()
