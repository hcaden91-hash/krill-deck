(() => {
'use strict'
if (globalThis.krillReader) return
globalThis.krillReader = true
// Runs next to the game's page and reads the words on it. Nothing on the page is changed, and what it reads only goes to the panel.
// It measures nothing and waits for a quiet moment, so the game keeps its frames.
const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|TITLE)$/
const BOX = 'input:not([type]),input[type=text],input[type=search],textarea,[contenteditable=""],[contenteditable=true]'
const tidy = s => s.replace(/\s+/g, ' ').trim()
const shown = el => el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : !!el.getClientRects().length
const boxes = () => [...document.querySelectorAll(BOX)].filter(b => !b.disabled && !b.readOnly && shown(b))

function * texts (root) { // every piece of text, also inside web components
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && SKIP.test(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT })
  while (walk.nextNode()) { const n = walk.currentNode; if (n.nodeType === 3) { if (n.data.trim()) yield n } else if (n.shadowRoot) yield * texts(n.shadowRoot) }
}
const inline = el => /^(inline|contents)$/.test(getComputedStyle(el).display)
// The words in an element. Letters that are each their own element become words again; words that are get their spaces back.
function wordsOf (el) {
  const parts = []; const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (walk.nextNode() && parts.length < 400) if (!SKIP.test(walk.currentNode.parentElement?.tagName)) parts.push(walk.currentNode)
  const full = parts.filter(p => p.data.trim()); if (full.length < 2) return tidy(el.textContent)
  if (full.filter(p => p.data.trim().length === 1).length > full.length * 0.6) return tidy(parts.map(p => p.data).join(''))
  let out = ''
  for (const p of parts) out += (out && !/\s$/.test(out) && !/^\s/.test(p.data) && p.parentElement !== el && !inline(p.parentElement) ? ' ' : '') + p.data
  return tidy(out)
}
const cut = /(?:^| )(?:a|an|the|of|in|on|at|to|for|with|from|by|and|or|that|which|you|your|is|are|has|have|as|not|name|something)$/i
// The whole sentence that starts in this text: the nearest block around it, or more when that's only its first words.
function sentence (el) {
  let p = el; while (p.parentElement && p !== document.body && inline(p)) p = p.parentElement
  let best = null
  for (let up = 0; p && p !== document.body && up < 6; p = p.parentElement, up++) {
    if (up && p.querySelector(BOX + ',button')) break
    const t = wordsOf(p).replace(/^\W+/, ''); if (t.length > 320 || !/^name/i.test(t)) break
    best = { t, el: p }; if (t.split(' ').length > 3 && !cut.test(t)) break
  }
  return best
}
// How much it looks like the prompt you're being asked: big, on the screen, nothing in front of it, and just above the answer box.
function rank (el, size, box) {
  const r = el.getBoundingClientRect(); if (!r.width || !r.height) return -99
  const de = document.documentElement; const W = Math.min(innerWidth, de.clientWidth || innerWidth); const H = Math.min(innerHeight, de.clientHeight || innerHeight) // on a phone the inner sizes grow when something on the page is too wide
  let n = Math.min(size, 60); if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) n -= 40
  else { const x = Math.min(W - 2, Math.max(1, r.left + r.width / 2)); const y = Math.min(H - 2, Math.max(1, r.top + r.height / 2)); const top = document.elementFromPoint(x, y); if (top && top.localName !== 'krill-deck' && !el.contains(top) && !top.contains(el)) n -= 35 }
  if (box) { const gap = box.top - r.bottom; n += gap > -12 ? Math.max(0, 14 - gap / 25) : -10 }
  if (el.closest('nav,aside,footer,li,table,[role=log],[role=list],details')) n -= 12
  return Math.round(n)
}

function look () {
  if (!document.body) return null
  const all = new Set(); const found = new Map(); let n = 0; const known = new Map(); const list = boxes(); const box = list[0]?.getBoundingClientRect() || null
  const see = el => { let v = known.get(el); if (v === undefined) known.set(el, v = shown(el)); return v }
  const add = (t, el, lead) => { if (found.size < 30 && !found.has(t)) found.set(t, { t, el, lead, size: parseFloat(getComputedStyle(el).fontSize) || 0 }) }
  for (const node of texts(document.body)) {
    const el = node.parentElement || node.parentNode?.host; if (!el || ++n > 1200 || !see(el)) continue
    const t = tidy(node.data); if (t.length < 90 && !/^[\W\d]*s?$/.test(t)) all.add(t)
    const up = el.parentElement; if (up && up.childElementCount > 1 && up.childElementCount < 5 && up.textContent.length < 70) all.add(tidy(up.textContent)) // an answer in two pieces
    if (/^\W*n/i.test(node.data)) { const s = sentence(el); if (s && s.t.length > 8) { add(s.t, node.parentElement && s.el.contains(el) ? s.el : el, false); found.get(s.t).size = Math.max(found.get(s.t).size, parseFloat(getComputedStyle(el).fontSize) || 0) } }
    else if (t.length > 6 && t.length < 150 && t.includes(' ') && !el.closest('button,a,label,nav,footer,[role=button]') && parseFloat(getComputedStyle(el).fontSize) >= 17) { let p = el; while (p.parentElement && p !== document.body && inline(p)) p = p.parentElement; const w = wordsOf(p); if (w.length < 160 && !p.querySelector(BOX + ',button')) add(w, p, true) } // it may leave out "Name"
  }
  for (const el of document.querySelectorAll('[aria-label^="Name " i]')) if (see(el) && !el.matches(BOX)) add(tidy(el.getAttribute('aria-label')), el, false) // letters drawn one by one often carry the sentence as a label
  const names = [...found.values()].map(({ t, el, lead, size }) => ({ t, lead, size: Math.round(size), rank: rank(el, size, box) })).sort((a, b) => b.rank - a.rank).slice(0, 14)
  return { texts: [...all].slice(0, 600), names, box: list.length > 0, typed: (list[0]?.value ?? list[0]?.textContent ?? '').slice(0, 120) }
}

const send = seen => { try { chrome.runtime.sendMessage({ seen }).catch(() => {}) } catch { stop() } } // nobody listens while the panel is closed
let last = ''; let latest = null; let busy = 0; let waiting = false
function tell () {
  waiting = false; busy = Date.now()
  let now; try { now = look() } catch { return }
  const sig = now && JSON.stringify(now); if (!now || sig === last) return
  last = sig; latest = now; send(now)
}
const quiet = globalThis.requestIdleCallback ? fn => requestIdleCallback(fn, { timeout: 150 }) : fn => setTimeout(fn, 0)
const soon = () => { if (!waiting && !document.hidden) { waiting = true; setTimeout(() => quiet(tell), Math.max(20, busy + 120 - Date.now())) } }
const watch = new MutationObserver(soon)
const begin = () => { watch.observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled'] }); soon() } // not style: that changes on every frame of an animation
document.readyState === 'loading' ? window.addEventListener('DOMContentLoaded', begin) : begin()
document.addEventListener('visibilitychange', soon)
const timer = setInterval(soon, 1000)
function stop () { clearInterval(timer); watch.disconnect(); globalThis.krillReader = false } // the panel was updated: its new reader takes over

// You pressed an answer in the panel: it goes in the game's answer box, and you send it yourself.
function fill (text) {
  const b = boxes().sort((a, c) => (c === document.activeElement) - (a === document.activeElement) || c.offsetWidth - a.offsetWidth)[0]
  if (!b) return false
  b.focus(); if (b.select) b.select(); else getSelection().selectAllChildren(b)
  const has = () => (b.value ?? b.textContent) === text
  if (!has()) document.execCommand('insertText', false, text)
  if (!has() && 'value' in b) { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(b), 'value').set.call(b, text); b.dispatchEvent(new Event('input', { bubbles: true })) }
  return has()
}
chrome.runtime.onMessage.addListener((m, _from, answer) => {
  if (m.hello) { last = ''; tell(); answer({ seen: latest }) }
  if (typeof m.fill === 'string') { answer({ ok: fill(m.fill.slice(0, 120)) }); last = ''; soon() } // so it's noticed too when you send it at once
})
})()
