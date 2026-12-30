/* Krill Deck inside the game's own page, for a phone: a small bar with the answers, which stays above the keyboard. */
const LIVE = 'https://raw.githubusercontent.com/hcaden91-hash/krill-deck/main/days.json'
const gm = typeof GM === 'undefined' ? {} : GM
const get = async (k, or) => { try { return (await gm.getValue(k)) ?? or } catch { return or } }; const put = (k, v) => { try { gm.setValue(k, v) } catch {} }
const load = async url => { try { const r = await gm.xmlHttpRequest({ method: 'GET', url, timeout: 12000 }); if (r.status === 200) return r.responseText } catch {} return fetch(url).then(r => r.ok ? r.text() : Promise.reject(new Error(r.status))) }
const { norm, key } = B
const dayET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now())
const numberOf = day => Math.round((Date.parse(day) - Date.parse('2026-07-16')) / 864e5)
let days = {}; let around = []; let tried = 0
const likely = t => { const n = numberOf(dayET()); around = B.all().filter(e => e.t === n || (t >= 0 && e.t === t)) }
const fillBook = () => { B.load([...BANK, ...Object.entries(days).flatMap(([d, l]) => l.map(b => ({ ...b, t: numberOf(d) })))]); likely(now.t) }
async function getDays () {
  if (days[dayET()] || Date.now() - tried < 60e3) return; tried = Date.now()
  try { days = { ...days, ...JSON.parse(await load(LIVE + '?t=' + Math.floor(Date.now() / 6e4))) }; put('days', JSON.stringify(days)); fillBook(); const b = now.prompt && !now.book && B.find(now.prompt); if (b) start(now.prompt, b); tick() } catch {}
}

/* ---- the prompt you're on ---- */
const blank = () => ({ prompt: '', pool: [], said: new Map(), t: -1, near: '', book: false, put: '', inBox: false })
let now = blank(); let page = { texts: [], names: [], box: false, typed: '' }
const free = () => { const s = new Set(); return now.pool.filter(p => { const n = norm(p.a); return n && !now.said.has(n) && !s.has(n) && s.add(n) }) }
function start (text, b) {
  { now = { ...blank(), prompt: text, book: !!b }; // also when it was here before: that's a new round, and everything can be said again
    if (b) { now.near = b.near; now.t = b.t ?? -1; now.pool = [...b.k.map(a => ({ a, k: true })), ...b.d.map(a => ({ a }))]; likely(now.t) } else now.pool = B.similar(text, 6).map(e => ({ a: e.k[0], maybe: true })) }
  scan()
}
function scan () {
  if (now.put && page.box) { const typed = norm(page.typed); if (typed === norm(now.put)) now.inBox = true; else if (now.inBox && !typed) { now.said.set(norm(now.put), now.put); now.put = ''; now.inBox = false } } // it left the box while the prompt stayed: you sent it
  if (now.prompt) for (const a of B.onPage(free().filter(p => p.a !== now.put).map(p => p.a), page.texts, now.prompt)) now.said.set(norm(a), a) // others have used it
  render()
}
let wait = null; let waitText = ''
function onSeen (seen) {
  page = seen; const names = [...seen.names].sort((a, b) => b.size - a.size); const hits = new Map(); for (const n of names) { const b = B.find(n.t); if (b && !hits.has(b.p)) hits.set(b.p, n.t) }
  const sure = [...hits.values()][0]; if (hits.size > 1 && !seen.box) return scan()
  const text = sure || names[0]?.t || B.lead(seen.texts); if (!text || key(text) === key(now.prompt)) { clearTimeout(wait); waitText = ''; return scan() }
  const b = sure || !names.length ? B.find(text) : B.soon(around, text); if (b) { clearTimeout(wait); waitText = ''; if (key(b.p) !== key(now.prompt)) start(sure || b.p, b); else scan(); return }
  if (now.book && key(now.prompt).startsWith(key(text))) return scan()
  if (text !== waitText) { waitText = text; clearTimeout(wait); wait = setTimeout(() => { waitText = ''; const b = B.find(text) || B.among(around, text); if (b || page.box) start(text, b) }, 450) }
  scan()
}

/* ---- the bar ---- */
const host = document.createElement('krill-deck'); const root = host.attachShadow({ mode: 'closed' }); host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:100%;z-index:2147483647;pointer-events:none'
const CSS = `
*{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}[hidden]{display:none!important}
#bar{pointer-events:auto;position:relative;margin:0 auto;width:calc(100% - 12px);max-width:560px;background:#151718f2;color:#eceeed;border:1px solid #363c3c;border-radius:16px;padding:6px;font:15px/1.25 -apple-system,system-ui,sans-serif;box-shadow:0 6px 24px #0007}
.row{display:flex;gap:6px;align-items:stretch}button{font:inherit;color:inherit;border:0;margin:0;cursor:pointer;-webkit-appearance:none;appearance:none}
#krill{flex:none;width:44px;min-height:46px;border-radius:11px;background:#0d2a35;color:#ff8069;display:grid;place-items:center;touch-action:none}#krill svg{width:32px}
#win{flex:1;min-width:0;min-height:46px;border-radius:11px;background:#ff8069;color:#33080f;padding:5px 12px;text-align:left;touch-action:manipulation}#win b{display:block;font-size:19px;line-height:1.12;font-weight:700;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#win small{display:block;font-size:11.5px;opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#win.off{background:#2b3131;color:#a3aca9}#win.maybe{background:#4a3a36;color:#ffd9d0}
#said{flex:none;border-radius:11px;background:#2f3535;padding:0 13px;font-weight:600;touch-action:manipulation}
#more{display:flex;gap:6px;overflow-x:auto;margin-top:6px;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}#more::-webkit-scrollbar{display:none}#more button{flex:none;min-height:40px;border-radius:99px;background:#2f3535;padding:0 14px;font-weight:550;white-space:nowrap;touch-action:pan-x}
#bar.small{width:58px;margin:0 6px 0 auto}#bar.small #win,#bar.small #said,#bar.small #more{display:none}
`
root.innerHTML = `<div id="bar" role="region" aria-label="Krill Deck"><div class="row"><button id="krill" aria-label="Krill Deck: tap to fold, drag to move"><svg viewBox="0 0 200 130" aria-hidden="true">KRILL</svg></button><button id="win"><small id="kind"></small><b id="gem"></b></button><button id="said">Said</button></div><div id="more"></div></div>`
try { const c = new CSSStyleSheet(); c.replaceSync(CSS); root.adoptedStyleSheets = [c] } catch { const c = document.createElement('style'); c.textContent = CSS; root.prepend(c) } // the first way also works where a site forbids styles from outside
const $ = id => root.getElementById(id); let open = true; let spot = 1; let sig = '' // spot: 0 is the top of what you see, 1 the bottom
// A tap that doesn't take the keyboard away from the game's box.
function onTap (n, fn) {
  let x = 0; let y = 0; let at = 0
  n.addEventListener('touchstart', e => { const t = e.touches[0]; x = t.clientX; y = t.clientY }, { passive: true })
  n.addEventListener('touchend', e => { const t = e.changedTouches[0]; if (Math.hypot(t.clientX - x, t.clientY - y) > 9) return; e.preventDefault(); at = Date.now(); fn() })
  n.addEventListener('mousedown', e => e.preventDefault()); n.addEventListener('click', e => { e.stopPropagation(); if (Date.now() - at > 500) fn() })
}
// last: look again, also when it's sent before the next look
function use (p) { if (!p) return; if (fill(p.a)) { now.put = p.a; now.inBox = true; last = ''; say('In the box. Send it.') } else { navigator.clipboard?.writeText(p.a).catch(() => {}); say('Copied') } }
let note = ''; let noteTimer = null; function say (t) { note = t; clearTimeout(noteTimer); noteTimer = setTimeout(() => { note = ''; render() }, 2200); render() }
function render () {
  const f = free(); const g = f.find(p => p.k) || f[0]; const rest = f.filter(p => p !== g).slice(0, 14)
  const kind = note || (!now.prompt ? days[dayET()] ? 'Today’s answers are ready' : 'Krill Deck' : !g ? 'All of them are used' : g.maybe ? 'Not in the book, so it may not fit' : g.k ? now.near ? 'The winner, worded a little differently' : 'The real winner' : 'Next best')
  const s = JSON.stringify([open, kind, g, rest]); if (s === sig) return; sig = s
  $('bar').className = open ? '' : 'small'; $('kind').textContent = kind; $('gem').textContent = g ? g.a : now.prompt ? 'No more answers' : 'Start a dive or a party'; $('win').className = !g ? 'off' : g.maybe ? 'maybe' : ''; $('said').hidden = !g
  const old = new Map([...$('more').children].map(b => [b.textContent, b])); $('more').replaceChildren(...rest.map(p => { let b = old.get(p.a); if (!b) { b = document.createElement('button'); b.textContent = p.a; onTap(b, () => use(free().find(x => x.a === p.a))) } return b })); $('more').hidden = !rest.length
  position()
}
const first = () => { const f = free(); return f.find(p => p.k) || f[0] }
onTap($('win'), () => use(first())); onTap($('said'), () => { const g = first(); if (g) { now.said.set(norm(g.a), g.a); $('more').scrollLeft = 0; render() } })
// Its place is measured in what you can see, so the keyboard pushes it up instead of covering it.
function position () { const v = window.visualViewport; const h = v ? v.height : innerHeight; const room = Math.max(0, h - $('bar').offsetHeight - 12); host.style.transform = `translate(${v ? v.offsetLeft : 0}px,${Math.round((v ? v.offsetTop : 0) + 6 + room * spot)}px)`; host.style.width = (v ? v.width : innerWidth) + 'px' }
for (const e of ['resize', 'scroll']) window.visualViewport?.addEventListener(e, position); addEventListener('resize', position)
{ let from = null; const k = $('krill')
  k.addEventListener('mousedown', e => e.preventDefault())
  k.addEventListener('pointerdown', e => { from = { y: e.clientY, spot, moved: false }; try { k.setPointerCapture(e.pointerId) } catch {} })
  k.addEventListener('pointermove', e => { if (!from) return; const d = e.clientY - from.y; if (Math.abs(d) > 7) from.moved = true; if (from.moved) { const room = Math.max(1, (window.visualViewport?.height || innerHeight) - $('bar').offsetHeight - 12); spot = Math.min(1, Math.max(0, from.spot + d / room)); position() } })
  const end = () => { if (!from) return; if (from.moved) put('spot', spot); else { open = !open; render() } from = null }
  k.addEventListener('pointerup', end); k.addEventListener('pointercancel', () => { from = null }); k.addEventListener('touchend', e => e.preventDefault()) }

/* ---- look at the page soon after it changes ---- */
let last = ''; let busy = 0; let waiting = false
function tick () { waiting = false; busy = Date.now(); let s; try { s = look() } catch { return } const j = JSON.stringify(s); if (!s || j === last) return; last = j; onSeen(s) }
const quiet = window.requestIdleCallback ? fn => requestIdleCallback(fn, { timeout: 150 }) : fn => setTimeout(fn, 0)
const soon = () => { if (!waiting && !document.hidden) { waiting = true; setTimeout(() => quiet(tick), Math.max(20, busy + 140 - Date.now())) } }
;(async () => {
  document.documentElement.append(host); spot = +(await get('spot', 1)); try { days = JSON.parse(await get('days', '{}')) } catch {}
  days = Object.fromEntries(Object.entries(days).sort(([a], [b]) => b.localeCompare(a)).slice(0, 40)); fillBook(); render(); getDays(); soon()
  new MutationObserver(soon).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled'] })
  setInterval(() => { soon(); getDays(); if (!host.isConnected) document.documentElement.append(host) }, 1000); document.addEventListener('visibilitychange', soon)
})()
