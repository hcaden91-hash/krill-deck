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
  const more = [...b.k.slice(1), ...b.d.slice(0, i != null ? 5 : 4)]; if (more.length) c.append(el('div', { className: 'deep' }, more.map(d => el('button', { onclick: () => copy(d) }, d))))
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
  at = Date.now(); busy = false; fill(); drawToday()
}
const fill = () => B.load([...bank, ...Object.entries(days).flatMap(([d, l]) => l.map(b => ({ ...b, t: dive(d) - 1 })))])
let index = null
function search () {
  const text = $('#q').value.trim(); if (!bank.length) { $('#count').textContent = 'Opening the book…'; return }
  index ||= B.all().map(b => [` ${B.norm(b.p)} ${B.norm(b.k.join(' '))} `, b])
  const sure = text.length > 7 && B.find(/^name\b/i.test(text) ? text : 'Name ' + text); const q = B.norm(text).split(' ').filter(w => w && w !== 'name')
  let hit = index.filter(([s]) => q.every(w => s.includes(' ' + w))).map(x => x[1]).sort((a, b) => b.t - a.t); let note = `${hit.length.toLocaleString('en')} ${hit.length === 1 ? 'prompt' : 'prompts'}`
  if (sure) hit = [sure, ...hit.filter(b => b.p !== sure.p)]
  else if (!hit.length) { hit = B.similar(text, 6); note = hit.length ? 'Not in the book. These are the most alike, and may not fit:' : 'Nothing like that in the book.' }
  $('#count').textContent = text ? note : `${index.length.toLocaleString('en')} prompts, newest first`; $('#hits').replaceChildren(...hit.slice(0, 30).map(b => card(b)))
}
let typing = null; $('#q').oninput = () => { clearTimeout(typing); typing = setTimeout(search, 90) }; $('#q').onkeydown = e => { if (e.key === 'Enter') e.target.blur() }
function show (v) { for (const b of document.querySelectorAll('nav button')) b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); $('#today').hidden = v !== 'today'; $('#book').hidden = v !== 'book'; scrollTo(0, 0); if (v === 'book') { index = null; search() } }
for (const b of document.querySelectorAll('nav button')) b.onclick = () => { show(b.dataset.v); if (b.dataset.v === 'book') $('#q').focus() }
// Back from the game, or a new day: look again when today isn't here.
const wake = () => { if (document.hidden) return; drawToday(); if (!days[dayET()] && Date.now() - at > 60e3) load() }
document.addEventListener('visibilitychange', wake); setInterval(wake, 30000)
show('today'); drawToday(); load()
fetch('panel/bank.json').then(r => r.json()).then(b => { bank = b; fill(); if (!$('#book').hidden) { index = null; search() } }).catch(() => {})
