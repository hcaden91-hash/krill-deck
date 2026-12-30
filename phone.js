'use strict'
/* Krill Deck on a phone: today's winners, and the answer book. It can't see the game, so you copy an answer and paste it there. */
const $ = s => document.querySelector(s); const B = KrillBook
const LIVE = 'https://raw.githubusercontent.com/hcaden91-hash/krill-deck/main/days.json'
const dayET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now())
const dive = day => Math.round((Date.parse(day) - Date.parse('2026-07-16')) / 864e5) + 1
const saved = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)) } catch { return null } }
function el (tag, props, ...kids) { const n = document.createElement(tag); for (const [k, v] of Object.entries(props || {})) k.startsWith('on') ? n[k] = v : k === 'className' ? n.className = v : n.setAttribute(k, v); n.append(...kids.flat().filter(x => x != null && x !== false)); return n }

let days = saved('days') || {}; let bank = []; let at = 0; let busy = false; let shown = ''
let toastTimer = null
function toast (t) { clearTimeout(toastTimer); $('#toast').textContent = t; $('#toast').classList.add('on'); toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 1600) }
async function copy (text, card) {
  let ok = true; try { await navigator.clipboard.writeText(text) } catch { const t = el('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove() }
  toast(ok ? `Copied ${text}` : `Couldn’t copy. Type: ${text}`); if (ok && card) card.classList.add('did')
}
function card (b, i) {
  const c = el('article', {}, el('p', { className: 'q' }, i != null && el('b', {}, `${i + 1}.`), ' ' + b.p))
  c.append(b.k[0] ? el('button', { className: 'win', onclick: () => copy(b.k[0], i != null && c) }, el('span', {}, b.k[0]), el('small', {}, 'Copy')) : el('div', { className: 'win none' }, 'No winner is listed for this one'))
  const more = [...b.k.slice(1), ...B.plainFirst(b.d).slice(0, i != null ? 5 : b.k.length ? 4 : 12)]; if (more.length) c.append(el('div', { className: 'deep' }, more.map(d => el('button', { onclick: () => copy(d) }, d))))
  return c
}
function drawToday () {
  const day = dayET(); const l = days[day]; $('#day').textContent = `Dive #${dive(day)}, ${new Date(day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`
  const sig = day + JSON.stringify(l || 0) + (l ? '' : at + busy); if (sig === shown) return; shown = sig // not redrawn while you read it
  $('#today').replaceChildren(...(l?.length ? l.map(card) : [el('div', { className: 'empty' }, el('h2', {}, busy ? 'Getting today’s answers' : 'Not up yet'), el('p', {}, busy ? 'One moment.' : `A new dive starts at midnight in New York, and its answers can take a while to be listed.${at ? ` Last looked at ${new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : ''}`), !busy && el('button', { onclick: () => load() }, 'Look again'))]))
}
async function load () {
  if (busy) return; busy = true; drawToday()
  for (const url of [LIVE + '?t=' + Math.floor(Date.now() / 6e4), 'days.json?t=' + Math.floor(Date.now() / 6e4)]) {
    try { const got = await fetch(url, { signal: AbortSignal.timeout(9000) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json() }); days = { ...days, ...got }; saved('days', days); if (days[dayET()]) break } catch {}
  }
  at = Date.now(); busy = false; fill(); drawToday(); getFloat()
}
const fill = () => B.load([...bank, ...Object.entries(days).flatMap(([d, l]) => l.map(b => ({ ...b, t: dive(d) - 1 })))])
let index = null
function search () {
  const text = $('#q').value.trim(); if (!bank.length) { $('#count').textContent = 'Opening the book…'; return }
  index ||= B.all().map(b => [` ${B.norm(b.p)} ${B.norm(b.k.join(' '))} `, b])
  const sure = text.length > 7 && B.find(/^name\b/i.test(text) ? text : 'Name ' + text); const q = B.norm(text).split(' ').filter(w => w && w !== 'name')
  let hit = index.filter(([s]) => q.every(w => s.includes(' ' + w))).map(x => x[1]).sort((a, b) => b.t - a.t); let note = `${hit.length.toLocaleString('en')} ${hit.length === 1 ? 'prompt' : 'prompts'}`
  if (sure) hit = [sure, ...hit.filter(b => b.p !== sure.p)]
  else { const p = /^name\b/i.test(text) ? text : 'Name ' + (/^(an?|the|one|any|some) /i.test(text) ? '' : /^[aeiou]/i.test(text) ? 'an ' : 'a ') + text; const r = text.length > 2 && KrillRules.solve(p); if (r?.length) { hit = [{ p, k: [], d: r, t: -1 }, ...hit]; note = 'Worked out from facts, not from the book' } else if (!hit.length) note = 'I don’t know this one, so no answers. Wrong ones only cost you time.' }
  $('#count').textContent = text ? note : `${index.length.toLocaleString('en')} prompts, newest first`; $('#hits').replaceChildren(...hit.slice(0, 30).map(b => card(b)))
}

/* ---- the floating window: a video of today's answers, because a video is the only thing a phone keeps on top of other apps ---- */
const pip = $('#pip'); let floatDay = ''; let floatTry = 0
const canFloat = () => !!(pip.webkitSupportsPresentationMode?.('picture-in-picture') || document.pictureInPictureEnabled)
const floating = () => pip.webkitPresentationMode === 'picture-in-picture' || document.pictureInPictureElement === pip
async function getFloat () {
  const day = dayET(); if (!days[day] || floatDay === day || Date.now() - floatTry < 45e3) return; floatTry = Date.now()
  for (const base of ['https://raw.githubusercontent.com/hcaden91-hash/krill-deck/main/', '']) {
    try { const r = await fetch(`${base}float/${day}.mp4`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) continue; const old = pip.src; pip.src = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })); if (old) URL.revokeObjectURL(old); floatDay = day; pip.load(); drawFloat(); return } catch {}
  }
}
function drawFloat () {
  $('#floater').hidden = !floatDay || floatDay !== dayET(); const on = floating(); const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches
  $('#float').textContent = on ? 'Stop' : 'Float'; $('#float').hidden = !canFloat(); $('#play').hidden = !on
  $('#how').textContent = on ? 'It’s floating. Pinch it bigger, or drag it out of the way.' : canFloat() ? 'The 7 answers float on top while you play.' : app ? 'Open this page in Safari to use this. It doesn’t work from the home screen here.' : 'This browser can’t do it. Try Safari on iPhone, or Chrome on Android.'
}
$('#float').onclick = () => { // everything in one go: a phone only allows it straight from a tap
  if (floating()) { pip.webkitSetPresentationMode ? pip.webkitSetPresentationMode('inline') : document.exitPictureInPicture(); return }
  const fail = e => toast(e?.name === 'NotAllowedError' ? 'Tap Float once more' : 'It didn’t start. Tap the small picture first, then Float.')
  const go = () => { try { if (pip.webkitSupportsPresentationMode?.('picture-in-picture')) pip.webkitSetPresentationMode('picture-in-picture'); else pip.requestPictureInPicture().then(drawFloat, fail) } catch (e) { fail(e) } }
  const p = pip.play(); if (pip.readyState >= 1) go(); else p?.then(go, fail); p?.catch(() => {})
}
pip.onclick = () => pip.play().catch(() => {}); pip.addEventListener('loadedmetadata', drawFloat)
for (const e of ['webkitpresentationmodechanged', 'enterpictureinpicture', 'leavepictureinpicture']) pip.addEventListener(e, drawFloat)

let typing = null; $('#q').oninput = () => { clearTimeout(typing); typing = setTimeout(search, 90) }; $('#q').onkeydown = e => { if (e.key === 'Enter') e.target.blur() }
function show (v) { for (const b of document.querySelectorAll('nav button')) b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); $('#today').hidden = v !== 'today'; for (const id of ['#floater', '#inside']) $(id).classList.toggle('away', v !== 'today'); $('#book').hidden = v !== 'book'; scrollTo(0, 0); if (v === 'book') { index = null; search() } }
for (const b of document.querySelectorAll('nav button')) b.onclick = () => { show(b.dataset.v); if (b.dataset.v === 'book') $('#q').focus() }
// Back from the game, or a new day: look again when today isn't here.
const wake = () => { if (document.hidden) return; drawToday(); drawFloat(); getFloat(); if (!days[dayET()] && Date.now() - at > 60e3) load() }
document.addEventListener('visibilitychange', wake); setInterval(wake, 30000)
show('today'); drawToday(); load()
fetch('panel/facts.json').then(r => r.json()).then(f => { KrillRules.load(f); if (!$('#book').hidden) search() }).catch(() => {})
fetch('panel/bank.json').then(r => r.json()).then(b => { bank = b; fill(); if (!$('#book').hidden) { index = null; search() } }).catch(() => {})
