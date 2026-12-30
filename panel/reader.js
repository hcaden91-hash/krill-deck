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
  let best = ''
  for (let up = 0; p && p !== document.body && up < 6; p = p.parentElement, up++) {
    if (up && p.querySelector(BOX + ',button')) break
    const t = wordsOf(p).replace(/^\W+/, ''); if (t.length > 320 || !/^name/i.test(t)) break
    best = t; if (t.split(' ').length > 3 && !cut.test(t)) break
  }
  return best
}

function look () {
  if (!document.body) return null
  const all = new Set(); const names = new Map(); let n = 0; const known = new Map()
  const see = el => { let v = known.get(el); if (v === undefined) known.set(el, v = shown(el)); return v }
  for (const node of texts(document.body)) {
    const el = node.parentElement || node.parentNode?.host; if (!el || ++n > 1200 || !see(el)) continue
    const t = tidy(node.data); if (t.length < 90 && !/^[\W\d]*s?$/.test(t)) all.add(t)
    const up = el.parentElement; if (up && up.childElementCount > 1 && up.childElementCount < 5 && up.textContent.length < 70) all.add(tidy(up.textContent)) // an answer in two pieces
    if (names.size < 14 && /^\W*n/i.test(node.data)) { const s = sentence(el); if (s.length > 8 && !names.has(s)) names.set(s, parseFloat(getComputedStyle(el).fontSize) || 0) }
  }
  return { texts: [...all].slice(0, 600), names: [...names].map(([t, size]) => ({ t, size })), box: boxes().length > 0, typed: (boxes()[0]?.value ?? boxes()[0]?.textContent ?? '').slice(0, 120) }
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
