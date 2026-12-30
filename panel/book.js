'use strict'
/* The answer book: finds a prompt's entry, and past prompts that are like a new one. No page, no network. */
const KrillBook = (() => {
  const plainText = s => String(s ?? '').replace(/['‘’‛ʼ`´]/g, '').replace(/ß/g, 'ss').replace(/[æÆ]/g, 'ae').replace(/[œŒ]/g, 'oe').replace(/[øØ]/g, 'o').replace(/[đĐð]/g, 'd').replace(/[łŁ]/g, 'l').replace(/ı/g, 'i').replace(/þ/g, 'th').normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
  const norm = s => plainText(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(?:(?:a|an|the) )+(?=\S)/, '')
  const key = s => plainText(s).replace(/[^\p{L}\p{N}]+/gu, '') // also right when a page has no spaces between its words
  const bare = s => key(String(s).replace(/\([^)]*\)/g, ' ')) // without what's in brackets, where sites differ most
  const STOP = /^(name|a|an|the|of|in|on|or|and|to|that|with|you|your|is|it|for|at|by|from|as|any|something|someone|like|can|has|have|its|dont|count|counts|least|one|word|type|kind|used|are|be|not|no|other|than|which|who|where|when|imdb|votes|1000|first|only|but|still)$/
  const stem = w => w.length > 4 ? w.replace(/ies$/, 'y').replace(/(ch|sh|x|s)es$/, '$1').replace(/([^su])s$/, '$1') : w
  const words = s => [...new Set(norm(String(s).replace(/\([^)]*\)/g, ' ')).split(' ').filter(w => w && !STOP.test(w)).map(stem))]
  const strict = s => norm(String(s).replace(/\([^)]*\)/g, ' ')).split(' ').filter(w => (w.length === 1 && w !== 'a') || /\d/.test(w)).sort().join(' ') // a letter or a number makes it another prompt

  let rows = []; let byKey = new Map(); let byBare = new Map(); let byWord = new Map()
  function load (list) {
    rows = []; byKey = new Map(); byBare = new Map(); byWord = new Map()
    for (const r of list) {
      const k = key(r.p); if (byKey.has(k)) { const old = byKey.get(k); if (old.k.length || !r.k.length) continue; rows[old.i] = null }
      const e = { ...r, i: rows.length, w: words(r.p) }; rows.push(e); byKey.set(k, e)
      const b = bare(r.p); byBare.set(b, byBare.has(b) ? null : e) // null: more than one prompt looks like this without its brackets
      for (const w of e.w) byWord.has(w) ? byWord.get(w).push(e) : byWord.set(w, [e])
    }
    rows = rows.filter(Boolean)
  }
  const same = (e, near) => ({ ...e, near })
  // Exactly this prompt, or the same one with other brackets.
  function find (text) { const e = byKey.get(key(text)); if (e) return same(e, ''); const b = byBare.get(bare(text)); return b ? same(b, b.p) : null }
  // One of a few prompts that are likely now, in other words. Too much alike to choose between: none.
  function among (list, text) {
    const q = words(text); if (q.length < 2) return null; const own = strict(text)
    const s = list.map(e => { const w = e.w || words(e.p); const both = q.filter(x => w.includes(x)).length; return { e, s: strict(e.p) === own ? both / new Set([...q, ...w]).size : 0 } }).sort((a, b) => b.s - a.s)
    return s[0]?.s >= 0.6 && s[0].s - (s[1]?.s || 0) > 0.2 ? same(s[0].e, s[0].e.p) : null
  }
  // A page may show only what to name: "A country in Africa". Looks for a book prompt among short pieces of text, longest first.
  function lead (texts) {
    for (const t of texts.filter(t => t.length > 6 && t.length < 160 && t.includes(' ')).sort((a, b) => b.length - a.length)) { const k = key(t); for (const p of ['name', 'namea', 'namean', 'namesomething']) { const e = byKey.get(p + k); if (e) return e.p } }
    return ''
  }
  // Which of the sentences on the page is the prompt? The one that stands out most, whether it's in the book or not.
  function choose (seen, likely) {
    const all = seen.names.filter(n => !n.lead); const front = all.filter(n => n.rank > 0); const names = front.length ? front : all
    if (!seen.box && new Set(names.map(n => find(n.t)?.p).filter(Boolean)).size > 1) return null // a list of them, such as the results
    if (names.length) {
      const top = names[0]; const near = names.find(n => n.rank > top.rank - 8 && likely.some(e => key(e.p) === key(n.t))) || top // as big, and one of today's: that one
      return { text: near.t, b: find(near.t) || soon(likely, near.t) }
    }
    for (const n of seen.names) { if (n.rank < 1) break; const p = lead([n.t]); if (p) return { text: p, b: find(p) } }
    return null
  }
  // The prompt is still being typed out: the only one of these it can become.
  function soon (list, text) { const k = key(text); if (k.length < 14) return null; const hit = list.filter(e => key(e.p).startsWith(k)); return hit.length === 1 ? same(hit[0], '') : null }
  const idf = w => Math.log((rows.length + 1) / ((byWord.get(w)?.length || 0) + 1))
  function similar (text, n) {
    const own = key(text); const score = new Map()
    for (const w of words(text)) for (const e of byWord.get(w) || []) if (e.k.length && key(e.p) !== own) score.set(e, (score.get(e) || 0) + idf(w) ** 2)
    return [...score].map(([e, s]) => [e, s / Math.sqrt(e.w.reduce((t, w) => t + idf(w) ** 2, 0) || 1)]).filter(x => x[1] > 0.6).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0])
  }
  function examples (text, n) {
    const list = similar(text, n); const good = rows.filter(r => r.k.length && r.n); for (let i = 0; list.length < n && i < good.length; i += Math.ceil(good.length / n)) if (!list.includes(good[i])) list.push(good[i])
    return list.map(r => `- ${r.p.replace(/^Name /, '')} => ${r.k[0]}${r.n ? ` (${r.n})` : ''}${r.d.length ? ` | Deep Cuts: ${r.d.slice(0, 3).join(', ')}` : ''}`).join('\n')
  }
  // Which of these answers can be read on the page? texts: short pieces of text. Whole words only, and not inside a long sentence.
  const plainFirst = l => [...l].sort((a, b) => /^\W*\d/.test(a) - /^\W*\d/.test(b)) // "1 Aquarii" is right, but not what you want to see first
  function onPage (answers, texts, prompt) {
    const own = norm(prompt); const T = texts.map(norm).filter(t => t && !(t.length > 5 && own.includes(t))).map(t => [` ${t} `, t.split(' ').length]); const out = []
    for (const a of answers) { const n = norm(a); if (n.length < 2) continue; const len = n.split(' ').length; const forms = [n, n + 's', n.replace(/s$/, '')].filter(f => f.length > 1).map(f => ` ${f} `); if (T.some(([t, w]) => w <= len + 3 && forms.some(f => t.includes(f)))) out.push(a) }
    return out
  }
  // Claude answers with one small object on each line, and the last one may be half there.
  function parse (text) {
    const out = []; const seen = new Set()
    for (const l of String(text || '').split('\n')) { const m = /\{.*\}/.exec(l); if (!m) continue; let o; try { o = JSON.parse(m[0]) } catch { continue } const a = typeof o.a === 'string' ? o.a.trim() : ''; const n = norm(a); if (n && a.length < 80 && !seen.has(n)) { seen.add(n); out.push({ a, t: o.t === 'k' ? 'k' : 'd', w: typeof o.w === 'string' ? o.w.trim().slice(0, 120) : '' }) } }
    return out
  }
  return { norm, key, load, find, among, soon, lead, choose, similar, examples, plainFirst, onPage, parse, size: () => rows.length, all: () => rows }
})()
if (typeof module !== 'undefined') module.exports = KrillBook
