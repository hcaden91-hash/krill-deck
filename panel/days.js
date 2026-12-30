'use strict'
/* One day's published answers, from either of two sites or the copy this repository keeps. Their pages are only used as words. */
const KrillDays = (() => {
  const FIRST = 'https://minutecryptic.today/krillion-answers/'; const SECOND = 'https://krillionanswersguide.com/answers/'; const COPY = 'https://raw.githubusercontent.com/hcaden91-hash/krill-deck/main/days.json'
  const easy = a => /^[\p{L}\p{N}][\p{L}\p{N} '’&.-]{2,34}$/u.test(a) && a.split(' ').length <= 4 && !/ answers\b/.test(a)
  const some = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.floor(i * l.length / n)])
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', middot: '·', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', times: '×' }
  function lines (html) {
    if (typeof DOMParser === 'undefined') return html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '\n').replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, x, d, n) => x ? String.fromCodePoint(parseInt(x, 16)) : d ? String.fromCodePoint(+d) : NAMED[n] ?? m).split('\n').map(x => x.trim()).filter(Boolean) // where there is no browser: tools/day.js
    const doc = new DOMParser().parseFromString(html, 'text/html'); const out = []; doc.querySelectorAll('script,style').forEach(e => e.remove())
    const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT); while (walk.nextNode()) for (const x of walk.currentNode.data.split('\n')) if (x.trim()) out.push(x.trim())
    return out
  }
  function readFirst (html) {
    const L = lines(html); const out = []
    for (let i = 0; i < L.length; i++) {
      if (L[i] !== 'Prompt' || L[i + 2] !== 'of') continue
      const j = L.indexOf('Check', i) + 1; if (!j || j > i + 7) continue
      let e = L.indexOf('Full prompt breakdown', j); if (e < 0) e = L.length
      const at = t => { for (let k = j; k < e; k++) if (L[k] === t && L[k + 1] === 'pts') return k; return e }
      const gem = L.slice(at('100'), at('85')); const k = gem.filter((_x, q) => gem[q - 1] === 'Copy'); const f = gem.find(x => x.startsWith('Featured note: '))
      const tier = (a, b) => L.slice(at(a) + 7, at(b)).filter(x => easy(x) && !k.includes(x)); const deep = tier('85', '60'); const word = deep.filter(x => /^\p{L}/u.test(x))
      const d = some(word, 16); if (d.length < 8) d.push(...some(tier('60', '30').filter(x => /^\p{L}/u.test(x)), 10 - d.length)); if (d.length < 12) d.push(...some(deep.filter(x => !word.includes(x)), 14 - d.length)); if (d.length < 8) d.push(...some(tier('30', '10'), 8 - d.length)) // names first, "1 Ceti" after them
      if (/^Name /i.test(L[j]) && (k.length || d.length)) out.push({ p: L[j], k, n: f ? f.slice(15, 185) : '', d })
    }
    return out
  }
  function readSecond (html) {
    const L = lines(html); const out = []
    for (let i = 0; i < L.length; i++) {
      if (!/^PROMPT \d \/ 7$/i.test(L[i]) || !/^Name /i.test(L[i + 1] || '')) continue
      let e = L.findIndex((x, q) => q > i && /^View all /.test(x)); if (e < 0) e = L.length
      const by = t => { for (let q = i + 2; q < e; q++) if (L[q] === t) return L[q - 1]; return '' }
      const k = by('One in a Krillion'); const d = [by('Deep Cut'), by('Rare')].filter(x => x && easy(x)); if (k || d.length) out.push({ p: L[i + 1], k: k ? [k] : [], n: '', d })
    }
    return out
  }
  const page = url => fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(12000) }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text() })
  async function get (day) {
    let why = ''
    for (const [url, read] of [[FIRST + day, readFirst], [SECOND + day + '/', readSecond]]) try { const got = read(await page(url)); if (got.length > 3) return { got }; why ||= 'not up yet' } catch (e) { why ||= e.message }
    try { const got = JSON.parse(await page(COPY + '?d=' + day + Math.floor(Date.now() / 6e5)))[day]; if (got?.length > 3) return { got: got.map(b => ({ p: b.p, k: b.k, d: b.d, n: '' })) } } catch {}
    return { got: [], why }
  }
  return { get, readFirst, readSecond, FIRST, SECOND }
})()
if (typeof module !== 'undefined') module.exports = KrillDays
