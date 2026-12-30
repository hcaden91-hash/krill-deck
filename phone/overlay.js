/* Krill Deck inside the game's own page, for a phone: a small bar with the answers, which stays above the keyboard. */
const LIVE = 'https://raw.githubusercontent.com/hcaden91-hash/krill-deck/main/days.json'
const gm = typeof GM === 'undefined' ? {} : GM
const get = async (k, or) => { try { return (await gm.getValue(k)) ?? or } catch { return or } }; const put = (k, v) => { try { gm.setValue(k, v)?.catch?.(() => {}) } catch {} }
const load = async url => { try { const r = await gm.xmlHttpRequest({ method: 'GET', url, timeout: 12000 }); if (r.status === 200) return r.responseText } catch {} return fetch(url).then(r => r.ok ? r.text() : Promise.reject(new Error(r.status))) }
const FACTS = 'https://raw.githubusercontent.com/hcaden91-hash/krill-deck/main/panel/facts.json'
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
// Facts for prompts that aren't in the book. They're big, so they're kept on the phone and looked for again after a few hours. New ones come without installing anything.
let factsIn = false; let factsTried = 0
async function getFacts () {
  if (Date.now() - factsTried < 60e3) return; factsTried = Date.now()
  const use = t => { R.load(JSON.parse(t)); factsIn = true; if (now.prompt && !now.pool.length) start(now.prompt, null); else { if (now.book) more(now.prompt); render() } }
  if (!factsIn) { try { const t = await get('facts', ''); if (t) use(t) } catch {} }
  if (factsIn && Date.now() - +(await get('factsAt', 0)) < 6 * 36e5) { factsTried = Date.now() + 36e5; return }
  try { const t = await load(FACTS + '?t=' + Math.floor(Date.now() / 6e5)); JSON.parse(t); use(t); put('facts', t); put('factsAt', Date.now()); factsTried = Date.now() + 36e5 } catch {}
}
// What the game told you: answers it didn't take, and prompts there was nothing for. Kept on the phone.
let refused = {}; let missed = []
const miss = text => { if (factsIn && !missed.some(m => key(m) === key(text))) { missed = [...missed, text.slice(0, 160)].slice(-60); put('missed', JSON.stringify(missed)) } }
function refuse (a) {
  const k = key(now.prompt); const n = norm(a); if (!n) return; now.said.set(n, a); if (now.put && norm(now.put) === n) { now.put = ''; now.inBox = false }
  if (!(refused[k] || []).includes(a)) { refused[k] = [...(refused[k] || []), a].slice(-40); const all = Object.keys(refused); if (all.length > 200) delete refused[all[0]]; put('refused', JSON.stringify(refused)) }
  say(`Not taken: ${a}. Try the next one.`)
}
const NO = /\bno echo\b/i; let sending = 0
function onSend () { // the game answers within a moment: did it say "no echo"?
  const b = boxes()[0]; const a = (b?.value ?? b?.textContent ?? '').trim(); const at = now; if (!a || a.length > 80 || !now.prompt) return
  const was = page.texts.some(t => NO.test(t)); const id = ++sending; let gone = !was
  for (const ms of [250, 500, 900, 1500, 2400, 3500]) setTimeout(() => { if (id !== sending || now !== at) return; let s; try { s = look() } catch { return } const no = s.texts.some(t => NO.test(t)); if (!no) gone = true; else if (gone || ms >= 1500) { sending++; refuse(a) } }, ms)
}
addEventListener('keydown', e => { if (e.key === 'Enter') onSend() }, true); addEventListener('submit', onSend, true)
addEventListener('click', e => { const b = e.target.closest?.('button,[role=button],input[type=submit]'); const box = boxes()[0]; if (!b || !box) return; const r = b.getBoundingClientRect(); const q = box.getBoundingClientRect(); if (r.top < q.bottom + 120 && r.bottom > q.top - 30) onSend() }, true)

const blank = () => ({ prompt: '', pool: [], said: new Map(), t: -1, near: '', book: false, put: '', inBox: false })
let now = blank(); let page = { texts: [], names: [], box: false, typed: '' }
const free = () => { const s = new Set(); return now.pool.filter(p => { const n = norm(p.a); return n && !now.said.has(n) && !s.has(n) && s.add(n) }) }
const more = p => { if (now.pool.length < 6) { const have = new Set(now.pool.map(x => norm(x.a))); now.pool.push(...(R.solve(p) || []).filter(a => !have.has(norm(a))).map(a => ({ a, calc: true }))) } } // a book prompt with few answers
function start (text, b) {
  note = ''; { now = { ...blank(), prompt: text, book: !!b }; // also when it was here before: that's a new round, and everything can be said again
    if (b) { now.near = b.near; now.t = b.t ?? -1; now.pool = [...b.k.map(a => ({ a, k: true })), ...b.d.map(a => ({ a }))]; more(b.p); likely(now.t) } else { now.pool = (R.solve(text) || []).map(a => ({ a, calc: true })); if (!now.pool.length) miss(text) }
    for (const a of refused[key(text)] || []) now.said.set(norm(a), a) }
  scan()
}
function scan () {
  if (now.put && page.box) { const typed = norm(page.typed); if (typed === norm(now.put)) now.inBox = true; else if (now.inBox && !typed) { now.said.set(norm(now.put), now.put); now.put = ''; now.inBox = false } } // it left the box while the prompt stayed: you sent it
  if (now.prompt) for (const a of B.onPage(free().filter(p => p.a !== now.put).map(p => p.a), page.texts, now.prompt)) now.said.set(norm(a), a) // others have used it
  render()
}
let wait = null; let waitText = ''
let picked = '' // the sentence you chose yourself, for as long as it's on the page
function onSeen (seen) {
  page = seen; if (picked && !seen.names.some(n => n.t === picked)) picked = ''
  const c = picked ? { text: picked, b: B.find(picked) || B.find(B.lead([picked])) } : B.choose(seen, around)
  if (!c || key(c.text) === key(now.prompt)) { clearTimeout(wait); waitText = ''; return scan() }
  if (c.b) { clearTimeout(wait); waitText = ''; if (key(c.b.p) !== key(now.prompt)) start(c.b.near ? c.text : c.b.p, c.b); else scan(); return }
  if (now.book && key(now.prompt).startsWith(key(c.text)) && !picked) return scan()
  if (c.text !== waitText) { const text = waitText = c.text; clearTimeout(wait); wait = setTimeout(() => { waitText = ''; const b = B.find(text) || B.among(around, text); if (b || page.box || picked) start(text, b) }, picked ? 0 : 450) }
  scan()
}

/* ---- the bar ---- */
const host = document.createElement('krill-deck'); const root = host.attachShadow({ mode: 'closed' }); host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:100%;z-index:2147483647;pointer-events:none'
const CSS = `
*{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}[hidden]{display:none!important}
#bar{pointer-events:auto;position:relative;margin:0 auto;width:calc(100% - 12px);max-width:560px;background:#151718f5;color:#eceeed;border:1px solid #363c3c;border-radius:14px;padding:5px;font:15px/1.25 -apple-system,system-ui,sans-serif;box-shadow:0 4px 18px #0007}
button{font:inherit;color:inherit;border:0;margin:0;cursor:pointer;-webkit-appearance:none;appearance:none;background:none}
.row{display:flex;gap:5px;align-items:stretch}
#krill{flex:none;width:38px;min-height:40px;border-radius:10px;background:#0d2a35;color:#ff8069;display:grid;place-items:center;touch-action:none}#krill svg{width:28px}
#strip{flex:1;min-width:0;display:flex;gap:5px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;border-radius:10px}#strip::-webkit-scrollbar{display:none}
#strip button{flex:none;min-height:40px;border-radius:10px;background:#2f3535;padding:0 12px;font-weight:570;white-space:nowrap;touch-action:pan-x}#strip .win{background:#ff8069;color:#33080f;font-size:17px;font-weight:700}#strip .calc{background:#1d4f55;color:#d6fbff;font-size:17px;font-weight:700}#strip p{align-self:center;padding:0 8px;color:#a3aca9;white-space:nowrap}
#read{display:flex;gap:6px;width:100%;padding:1px 6px 4px;font-size:12px;line-height:1.3;color:#a3aca9;text-align:left;touch-action:manipulation}#read span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#read b{flex:none;font-weight:600;color:#a3b0ff}
#pick{display:grid;gap:5px;padding:4px 2px 6px;max-height:46vh;overflow-y:auto}#pick p{font-size:13px;color:#a3aca9;padding:2px 6px}#pick button{text-align:left;background:#2f3535;border-radius:10px;min-height:42px;padding:7px 12px;font-size:14px;line-height:1.3;overflow-wrap:anywhere}#pick .send{background:#5469ec;color:#fff;text-align:center;font-weight:600}
#bar.small{width:50px;margin:0 6px 0 auto}#bar.small #strip,#bar.small #read,#bar.small #pick{display:none}
`
root.innerHTML = `<div id="bar" role="region" aria-label="Krill Deck"><button id="read"><span></span><b></b></button><div id="pick" hidden></div><div class="row"><button id="krill" aria-label="Krill Deck: tap to fold, drag to move"><svg viewBox="0 0 200 130" aria-hidden="true">KRILL</svg></button><div id="strip"></div></div></div>`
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
  const reads = note || (now.prompt ? (g?.calc ? 'Worked out: ' : !now.pool.length ? 'No answers for: ' : '') + now.prompt.replace(/^name /i, 'Name ') : days[dayET()] ? 'Today’s answers are ready' : 'Krill Deck')
  const s = JSON.stringify([open, reads, g, rest, picking && page.names]); if (s === sig) return; sig = s
  $('bar').className = open ? '' : 'small'; $('read').firstChild.textContent = reads; $('read').lastChild.textContent = note ? '' : picking ? 'Close' : 'Wrong?'
  const old = new Map([...$('strip').querySelectorAll('button')].map(b => [b.className + b.textContent, b]))
  const chip = (p, cls) => { let b = old.get(cls + p.a); if (!b) { b = document.createElement('button'); b.className = cls; b.textContent = p.a; onTap(b, () => use(free().find(x => x.a === p.a))) } return b }
  const empty = () => { const p = document.createElement('p'); p.textContent = !now.prompt ? 'Start a dive or a party' : now.pool.length ? 'No more answers' : factsIn ? 'I don’t know this one. Saved for Claude.' : 'Getting answers…'; return p }
  $('strip').replaceChildren(...(g ? [chip(g, g.calc ? 'calc' : 'win'), ...rest.map(p => chip(p, ''))] : [empty()]))
  $('pick').hidden = !picking; if (picking) {
    const t = x => { const p = document.createElement('p'); p.textContent = x; return p }; const btn = (x, fn, cls) => { const b = document.createElement('button'); b.textContent = x; if (cls) b.className = cls; onTap(b, fn); return b }
    $('pick').replaceChildren(t(page.names.length ? 'Which one is the prompt?' : 'I can’t find a prompt on this page.'), ...page.names.slice(0, 6).map(n => btn(n.t.slice(0, 140), () => { picked = n.t; picking = false; now = blank(); last = ''; tick(); render() })), btn('None of these: copy a report for Claude', () => copy(report()), 'send'), ...(missed.length || Object.keys(refused).length ? [btn(`Copy what I got wrong (${missed.length + Object.values(refused).flat().length})`, () => copy(wrong()))] : []))
  }
  position()
}
function copy (r) { const done = () => { picking = false; say('Copied. Paste it to Claude.') }; const old = () => { const a = document.createElement('textarea'); a.value = r; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); done() }; if (navigator.clipboard) navigator.clipboard.writeText(r).then(done, old); else old() }
const wrong = () => ['Krill Deck ' + VERSION, 'No answers for:', ...missed, '', 'Not taken by the game:', ...Object.entries(refused).map(([k, l]) => (B.all().find(e => key(e.p) === k)?.p || k) + ': ' + l.join(', '))].join('\n').slice(0, 9000)
let picking = false; onTap($('read'), () => { picking = !picking; render() })
// What the page is made of, for finding out why a prompt isn't read. Only made when you ask for it, and only copied.
function report () {
  const at = r => [r.x, r.y, r.width, r.height].map(Math.round).join(','); const path = e => { const o = []; for (let p = e, i = 0; p && p !== document.body && i < 4; p = p.parentElement, i++) o.push(p.localName + (p.id ? '#' + p.id : '') + (typeof p.className === 'string' && p.className ? '.' + p.className.trim().split(/\s+/).slice(0, 2).join('.') : '')); return o.join(' < ') }
  const big = []; const seen = new Set(); for (const n of texts(document.body)) { const e = n.parentElement; if (!e || seen.has(e) || !shown(e)) continue; seen.add(e); const z = parseFloat(getComputedStyle(e).fontSize); if (z >= 13) big.push([z, `${Math.round(z)}px [${at(e.getBoundingClientRect())}] "${tidy(e.textContent).slice(0, 80)}" ${path(e)}`]) }
  const v = window.visualViewport
  return ['Krill Deck report ' + VERSION, location.pathname, `screen ${innerWidth}x${innerHeight}, seen ${v ? [v.offsetTop, v.width, v.height].map(Math.round).join(',') : '-'}`, 'reads: ' + now.prompt, 'choices: ' + page.names.map(n => `${n.rank}${n.lead ? 'L' : ''} ${n.t.slice(0, 90)}`).join(' | '),
    'boxes: ' + ([...document.querySelectorAll('input,textarea,[contenteditable]')].map(e => `${e.type || e.localName}${e.disabled ? ' off' : ''}${e.readOnly ? ' readonly' : ''}${shown(e) ? '' : ' hidden'} [${at(e.getBoundingClientRect())}] ${path(e)}`).slice(0, 5).join(' | ') || 'none'), 'canvas: ' + [...document.querySelectorAll('canvas')].map(e => at(e.getBoundingClientRect())).slice(0, 5).join(' | '), 'frames: ' + document.querySelectorAll('iframe').length, 'big text:', ...big.sort((a, b) => b[0] - a[0]).slice(0, 28).map(x => x[1])].join('\n').slice(0, 6000)
}
// Its place is measured in what you can see. It never lies over the answer box, its send button or the prompt: it goes to the first place that's free.
function position () {
  const v = window.visualViewport; const h = v ? v.height : innerHeight; const top = v ? v.offsetTop : 0; const mine = $('bar').offsetHeight + 10; const room = Math.max(0, h - mine)
  const b = [...document.querySelectorAll(BOX)].find(shown); const busy = [] // also while it's off, between turns: the bar shouldn't jump when yours comes
  const keep = (r, w) => busy.push([r.top - top - 6, r.bottom - top + 6, w])
  if (b) {
    const q = b.getBoundingClientRect(); keep(q, 10); busy.push([q.top - top - 96, q.top - top - 6, 2]) // the box, and what stands right above it
    for (let p = b.parentElement, i = 0; p && i < 4; p = p.parentElement, i++) { const near = [...p.querySelectorAll('button,[role=button],input[type=submit]')].map(e => e.getBoundingClientRect()).filter(r => r.height && r.top < q.bottom + 90 && r.bottom > q.top - 20); if (near.length) { near.slice(0, 4).forEach(r => keep(r, 10)); break } } // and the button that sends it
  }
  const over = y => busy.reduce((t, [a, z, w]) => t + Math.max(0, Math.min(z, y + mine) - Math.max(a, y)) * w, 0)
  const want = room * spot; const tries = open ? [want, room, 0, ...busy.flatMap(([a, z]) => [a - mine, z])].filter(y => y >= 0 && y <= room) : [want]
  let y = tries[0] ?? want; for (const t of tries) if (over(t) < over(y)) y = t
  host.style.transform = `translate(${v ? v.offsetLeft : 0}px,${Math.round(top + 5 + y)}px)`; host.style.width = Math.min(v ? v.width : innerWidth, document.documentElement.clientWidth || innerWidth) + 'px'
}
for (const e of ['resize', 'scroll']) window.visualViewport?.addEventListener(e, position); addEventListener('resize', position); addEventListener('scroll', position, { passive: true, capture: true }); addEventListener('focusin', () => setTimeout(position, 350)); addEventListener('focusout', () => setTimeout(position, 350))
{ let from = null; const k = $('krill')
  k.addEventListener('mousedown', e => e.preventDefault())
  k.addEventListener('pointerdown', e => { from = { y: e.clientY, spot, moved: false }; try { k.setPointerCapture(e.pointerId) } catch {} })
  k.addEventListener('pointermove', e => { if (!from) return; const d = e.clientY - from.y; if (Math.abs(d) > 7) from.moved = true; if (from.moved) { const room = Math.max(1, (window.visualViewport?.height || innerHeight) - $('bar').offsetHeight - 12); spot = Math.min(1, Math.max(0, from.spot + d / room)); position() } })
  const end = () => { if (!from) return; if (from.moved) put('spot', spot); else { open = !open; render() } from = null }
  k.addEventListener('pointerup', end); k.addEventListener('pointercancel', () => { from = null }); k.addEventListener('touchend', e => e.preventDefault()) }

/* ---- look at the page soon after it changes ---- */
let last = ''; let busy = 0; let waiting = false
function tick () { waiting = false; busy = Date.now(); let s; try { s = look() } catch { return } const j = JSON.stringify(s); if (!s || j === last) return position(); last = j; onSeen(s) }
const quiet = window.requestIdleCallback ? fn => requestIdleCallback(fn, { timeout: 150 }) : fn => setTimeout(fn, 0)
const soon = () => { if (!waiting && !document.hidden) { waiting = true; setTimeout(() => quiet(tick), Math.max(20, busy + 140 - Date.now())) } }
;(async () => {
  document.documentElement.append(host); spot = +(await get('spot', 1)); try { days = JSON.parse(await get('days', '{}')) } catch {} try { refused = JSON.parse(await get('refused', '{}')); missed = JSON.parse(await get('missed', '[]')) } catch {}
  days = Object.fromEntries(Object.entries(days).sort(([a], [b]) => b.localeCompare(a)).slice(0, 40)); fillBook(); render(); getDays(); getFacts(); soon()
  new MutationObserver(soon).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled'] })
  setInterval(() => { soon(); getDays(); getFacts(); if (!host.isConnected) document.documentElement.append(host) }, 1000); document.addEventListener('visibilitychange', soon)
})()
