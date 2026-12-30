'use strict'
/* For a prompt that isn't in the book: works answers out from facts, and checks each one against every part of the prompt.
   When there's a part it can't check, it gives nothing. No answer is better than one the game won't take. */
const KrillRules = (() => {
  let F = { same: {}, pools: {}, countries: [], elements: [], cities: [], words: [] }; let byName = new Map(); let wordSet = null
  const plain = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  const az = s => plain(s).toLowerCase().replace(/[^a-z]/g, '')
  const load = f => {
    F = { ...F, ...f, elements: (f.elements || []).map(([n, s, pts], i) => ({ n, s, pts, z: i + 1 })), countries: (f.countries || []).map(c => ({ ...c })), cities: (f.cities || []).map(([n, cc, pop, south]) => ({ n, cc, pop, south })) }
    F.pools = Object.fromEntries(Object.entries(F.pools).map(([k, v]) => [k, typeof v === 'string' ? v.split(';;').flatMap(g => { const i = g.indexOf(':'); return g.slice(i + 1).split('|').map(a => [a, +g.slice(0, i)]) }) : v]))
    byName = new Map(); for (const c of F.countries) for (const n of [c.n, ...(c.a || [])]) byName.set(az(n), c)
    if (typeof f.words === 'string') { let last = ''; F.words = f.words.split('\n').map(l => (last = last.slice(0, parseInt(l[0], 36)) + l.slice(1))) } // each word keeps the start it shares with the one before
    wordSet = new Set(F.words)
  }

  /* ---- letters: these can be checked on any name ---- */
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }
  const num = s => NUM[s] ?? +String(s).replace(/,/g, ''); const N = '(\\d[\\d,]*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)'
  const Q = '["“”\'‘’]?'; const V = /[aeiou]/; const listOf = s => s.toLowerCase().replace(/\b(the|letters?|word|either|both|a|an) (?=["“‘'\w])/g, (m, w) => w === 'a' ? m : '').split(/\s*,\s*(?:or|and)?\s*|\s+(?:or|and)\s+/).map(x => x.replace(/[^a-z]/g, '')).filter(Boolean)
  const SUBJ = '(?:(?:whose|with an?|with|that has an?|and|and whose|which|that) )?(?:(?:its|the|english|one-word|short|common|full|first) )*(?:names?|titles?|words?|spellings?)?(?: (?:that|which|in english))? ?'
  const L = `${Q}-?([a-z]+(?:-)?${Q}(?:(?:\\s*,\\s*(?:or |and )?|\\s+(?:or|and)\\s+)(?:the letters? |an? )?${Q}-?[a-z]+-?${Q})*)`
  const rule = []
  const add = (rx, make) => rule.push([new RegExp('^' + rx + '(?=$|[ ,.])', 'i'), make])
  add(SUBJ + '(?:starts?|starting|begins?|beginning) and (?:ends?|ending) with (?:an? )?(vowel|consonant|(?:the )?same letter)', m => /vowel/i.test(m[1]) ? w => V.test(w[0]) && V.test(w.at(-1)) : /cons/i.test(m[1]) ? w => !V.test(w[0]) && !V.test(w.at(-1)) : w => w[0] === w.at(-1))
  add(SUBJ + '(starts?|starting|begins?|beginning|ends?|ending) (?:with|in|on) (?:an? )?(vowel|consonant)', m => { const v = /vowel/i.test(m[2]); const e = /^end/i.test(m[1]); return w => V.test(e ? w.at(-1) : w[0]) === v })
  add(SUBJ + `(?:starts?|starting|begins?|beginning) with (?:the )?(?:letters? )?(?:an? )?${L}`, m => { const l = listOf(m[1]); return l.length && (w => l.some(x => w.startsWith(x))) })
  add(SUBJ + `(?:ends?|ending) (?:in|with|on) (?:the )?(?:letters? )?(?:an? )?${L}(?! (?:sound|letter))`, m => { const l = listOf(m[1]); return l.length && (w => l.some(x => w.endsWith(x) && w.length > x.length)) })
  add(`(?:(?:with|that has|that have|having) )(?:the letters? |an? )?${Q}([a-z])${Q} (?:anywhere )?in (?:its|the|their) (?:english )?(?:name|title)`, m => w => w.includes(m[1].toLowerCase()))
  add(`(?:with|that has) both an? ${Q}([a-z])${Q} and an? ${Q}([a-z])${Q} in (?:its|the) (?:english )?name`, m => w => w.includes(m[1].toLowerCase()) && w.includes(m[2].toLowerCase()))
  add(`(?:with|that has) an? ((?:[a-z], )+(?:or )?[a-z]) in (?:its|the) (?:english )?name`, m => { const l = listOf(m[1].replace(/\ba\b/g, 'a')); return w => l.some(x => w.includes(x)) })
  add(`without (?:the letter |an? )?${Q}([a-z])${Q} in (?:its|the) (?:english )?name`, m => w => !w.includes(m[1].toLowerCase()))
  add(`(?:whose (?:english )?name )?(?:contains|containing|that contains|with) (?:the letters? )?${Q}([a-z]{2,})${Q}(?: in (?:its|the) (?:english )?name)?`, m => w => w.includes(m[1].toLowerCase()))
  add(`(?:whose (?:english )?name )(?:contains|includes) (?:the letters? |an? )?${L}`, m => { const l = listOf(m[1]); return w => l.some(x => w.includes(x)) })
  add(`(?:whose (?:english )?name (?:has|is|contains) |with |that has )(?:an? |exactly )?${N}[- ]?(?:letters?)(?: (?:in (?:its|the) )?(?:english )?(?:name|long))?`, m => { const n = num(m[1]); return w => w.length === n })
  add(`(?:whose (?:english )?name (?:has|is) |with |that has )${N} or (more|fewer|less) letters(?: (?:in (?:its|the) (?:english )?name|long))?`, m => { const n = num(m[1]); return /more/i.test(m[2]) ? w => w.length >= n : w => w.length <= n })
  add(`(?:whose (?:english )?name (?:has|is) |with |that has )(?:at least|over|more than) ${N} letters(?: (?:in (?:its|the) (?:english )?name|long))?`, (m, t) => { const n = num(m[1]) + (/least/i.test(t) ? 0 : 1); return w => w.length >= n })
  add('(?:with|whose name has) (?:no|zero) repeat(?:ed|ing) letters(?: in (?:its|the) name)?', () => w => new Set(w).size === w.length)
  add('(?:with|whose name has|whose name contains) (?:an? )?(?:double letters?|two of the same letter in a row)(?: in (?:its|the) name)?', () => w => /(.)\1/.test(w))
  add(`(?:whose name has|that has|with) an? ${Q}([a-z])${Q} as its (second|third|last) letter`, m => { const i = { second: 1, third: 2, last: -1 }[m[2].toLowerCase()]; return w => w.at(i) === m[1].toLowerCase() })
  add(`whose (second|third|last) letter is (?:an? )?${Q}([a-z])${Q}`, m => { const i = { second: 1, third: 2, last: -1 }[m[1].toLowerCase()]; return w => w.at(i) === m[2].toLowerCase() })
  add(`with exactly ${N} ([a-z])[’']?s in its name`, m => { const n = num(m[1]); return w => w.split(m[2].toLowerCase()).length - 1 === n })
  add(`with ${N} or more ([a-z])[’']?s(?: in its name)?`, m => { const n = num(m[1]); return w => w.split(m[2].toLowerCase()).length - 1 >= n })
  const words = []
  words.push([/^(?:besides|other than|except(?: for)?|excluding) (?:an? |the )?([a-z' -]+?(?:(?:,| or| and) (?:an? |the )?[a-z' -]+?)*)$/i, m => { const l = m[1].split(/,| or | and /).map(x => az(x.replace(/^\s*(?:an?|the) /i, ''))).filter(Boolean); return s => !l.some(x => az(s).includes(x)) }])
  words.push([/^(?:whose name is |with a |with an? )?(?:exactly )?(one|two|three)[- ]words?(?: long| name)?(?=$|[ ,.])/i, m => { const n = num(m[1].toLowerCase()); return s => !s.includes('-') && s.trim().split(/\s+/).length === n }])

  /* ---- countries ---- */
  const PLACE = { africa: c => c.r === 'Africa', asia: c => c.r === 'Asia', europe: c => c.r === 'Europe', oceania: c => c.r === 'Oceania', 'the americas': c => c.r === 'Americas', 'south america': c => c.s === 'South America', 'north america': c => c.r === 'Americas' && c.s !== 'South America', 'central america': c => c.s === 'Central America', 'the caribbean': c => c.s === 'Caribbean', 'the european union': c => !!c.eu, 'the eu': c => !!c.eu }
  const land = s => byName.get(az(s.replace(/^the /i, ''))); const landsIn = s => { const l = s.split(/\s*,\s*(?:or |and )?|\s+(?:or|and)\s+/i).filter(Boolean).map(land); return l.length && l.every(Boolean) ? l : null }
  const C = []; const cadd = (rx, make) => C.push([new RegExp('^' + rx + '(?=$|[ ,.])', 'i'), make]); const NAMES = '((?:the )?[A-Z][\\w.’\'-]*(?:(?: |, | or |, or | and )(?:the |of |and )?[A-Z][\\w.’\'-]*)*)'
  cadd('(?:that is |which is |that’s |and is )?(?:located )?in (africa|asia|europe|oceania|the americas|south america|north america|central america|the caribbean|the european union|the eu)', m => PLACE[m[1].toLowerCase()])
  cadd('(?:that (?:is|’s|\'s) )?landlocked', () => c => c.l); cadd('(?:that (?:has|have) a |with a |with )(?:sea |ocean )?coast(?:line)?', () => c => !c.l)
  cadd('(?:that|which|and) (?:isn[’\']?t|is not) an island(?: (?:nation|country))?', () => c => c.b.length > 0 && !c.i); cadd('(?:that|which) (?:is an island|(?:shares|has) no land borders?)(?: (?:nation|country|with any other country))?', () => c => c.i && !c.b.length)
  cadd(`(?:that |which )?(?:shares? a land border with|borders?|bordering|with a land border with) ${NAMES}(?: by land)?`, m => { const l = landsIn(m[1]); return l && (c => l.some(x => x.b.includes(c.n))) })
  const count = '(at least|more than|over|exactly|only|fewer than|less than)? ?' + N
  cadd(`(?:that |which )?(?:shares? a land border with|borders?) ${count}(?: or two| or (more|fewer))? (?:other )?countr(?:y|ies)(?: by land)?`, (m, t) => { const n = num(m[2].toLowerCase()); const k = (m[1] || '').toLowerCase(); if (/ or two /.test(t)) return c => c.b.length === 1 || c.b.length === 2; return /least/.test(k) || m[3] === 'more' ? c => c.b.length >= n : /more|over/.test(k) ? c => c.b.length > n : /fewer|less/.test(k) ? c => c.b.length < n : m[3] === 'fewer' ? c => c.b.length <= n : c => c.b.length === n })
  cadd(`(?:that is |that’s |but )?(bigger|larger|smaller) than ${NAMES}`, m => { const x = land(m[2]); const big = !/small/i.test(m[1]); return x && (c => big ? c.k > x.k * 1.06 : c.k < x.k * 0.94) })
  cadd('(?:,? ?(?:by|in) (?:total |land )?area)', () => () => true)
  cadd(`(?:with|that has) (more than|over|at least|under|fewer than|less than) ${N} (million|billion)(?: people| inhabitants)?`, m => { const n = num(m[2].toLowerCase()) * (/b/i.test(m[3][0]) ? 1e9 : 1e6); return /more|over|least/i.test(m[1]) ? c => c.p > n * 1.2 : c => c.p && c.p < n * 0.8 })
  cadd('(?:where|in which) ([a-z]+) is (?:an|the) official language', m => { const l = m[1].toLowerCase(); return F.countries.some(c => c.g.includes(l)) && (c => c.g.includes(l)) })
  cadd('(?:that|which) uses? the (euro|dollar)(?: as (?:its|a|an) (?:official )?currency)?', m => c => c.m === m[1].toLowerCase())

  const EL = []; const eadd = (rx, make) => EL.push([new RegExp('^' + rx + '(?=$|[ ,.])', 'i'), make])
  eadd('(?:that is |that’s )?(lighter|heavier) than ([a-z]+)', m => { const x = F.elements.find(e => az(e.n) === az(m[2])); return x && (/light/i.test(m[1]) ? e => e.z < x.z : e => e.z > x.z) })
  eadd(`(?:whose|with an?) (?:chemical )?symbol (?:is|has|of) (?:only |just |exactly |an? )?${N}[- ]letters?(?: long)?`, m => { const n = num(m[1].toLowerCase()); return e => e.s.length === n })
  eadd(`whose symbol (?:doesn[’']?t|does not) start with the same letter as its name`, () => e => e.s[0] !== e.n[0])
  eadd(`with an atomic number (?:of )?(over|above|under|below|greater than|less than) ${N}`, m => { const n = num(m[2]); return /over|above|great/i.test(m[1]) ? e => e.z > n : e => e.z < n })

  const cc = c => c.c; const CT = []; const tadd = (rx, make) => CT.push([new RegExp('^' + rx + '(?=$|[ ,.])', 'i'), make])
  tadd(`in ${NAMES}`, m => { const l = landsIn(m[1]); return l && (t => l.some(c => cc(c) === t.cc)) })
  tadd('in (africa|asia|europe|oceania|the americas|south america|north america|central america|the caribbean|the european union|the eu)', m => { const s = new Set(F.countries.filter(PLACE[m[1].toLowerCase()]).map(cc)); return t => s.has(t.cc) })
  tadd('(south|north) of the equator', m => t => !!t.south === /south/i.test(m[1]))
  tadd(`with (?:over|more than|at least) ${N}(?: (million|thousand))?(?: people| residents| inhabitants)?`, m => { const n = num(m[1].toLowerCase()) * (/million/i.test(m[2] || '') ? 1e6 : /thousand/i.test(m[2] || '') ? 1e3 : 1); return n >= 1000 && (t => t.pop > n * 1.35) })

  /* ---- reading a prompt: a kind of thing, and what has to be true of it ---- */
  const ASIDE = /\s*\((?:[^()]*\b(?:count(?:s|ries)?|too|pronunciation|like|by (?:total |land )?area|within city limits|by metro area|towns?|ok|okay|allowed|ignore|only)\b[^()]*|\d\+? ?letters?)\)/gi
  const RISKY = /\((?:[^()]*\b(?:only|don[’']?t|doesn[’']?t|not|must|ignore|no)\b[^()]*)\)/i
  function parse (rest, sets) {
    const tests = []; let t = rest.trim(); let guard = 0
    while (t && guard++ < 8) {
      t = t.replace(/^(?:[,.;]\s*|(?:and|but)\s+(?=that|whose|with|which|in|isn|is |bigger|smaller|larger|starts?|ends?))+/i, '').trim(); if (!t || t === '.') break
      let hit = null; for (const [set, on] of sets) { for (const [rx, make] of set) { const m = rx.exec(t); if (!m) continue; const f = make(m, m[0]); if (f) { hit = [m[0].length, x => f(on(x))]; break } } if (hit) break }
      if (!hit) return null
      tests.push(hit[1]); t = t.slice(hit[0]).trim()
    }
    return tests
  }
  const letters = get => [[rule, x => az(get(x))], [words, x => get(x)]]
  function solve (text, max = 16) {
    let s = text.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, ''); if (!/^name (?:an?|the|one|any|some) /i.test(s)) return null
    if (RISKY.test(s) && !/\([^()]*(?:constituent countries|accessor)[^()]*\)/i.test(s)) return null
    s = s.replace(ASIDE, '').replace(/^name (?:an?|the|one|any|some) (?:of the )?/i, ''); if (/[()]/.test(s)) return null
    const pick = (list, name, pts) => { const seen = new Set(); return list.map(x => ({ a: name(x), pts: pts(x) })).filter(x => { const k = az(x.a); return k && !seen.has(k) && seen.add(k) }).sort((a, b) => b.pts - a.pts).slice(0, max).map(x => x.a) }
    let m
    facts: {
    if ((m = /^(landlocked |island |african |asian |european |south american |north american |central american |caribbean )?(?:sovereign |present-day |modern )?(?:country|nation)\b(?: name)?(.*)$/i.exec(s))) {
      const t = parse(m[2], [[C, x => x], ...letters(x => x.n)]); if (!t || (!t.length && !m[1] && m[2].trim())) break facts
      const w = (m[1] || '').trim().toLowerCase(); const at = { african: 'africa', asian: 'asia', european: 'europe', 'south american': 'south america', 'north american': 'north america', 'central american': 'central america', caribbean: 'the caribbean' }[w]; if (at) t.push(PLACE[at]); if (/landl/.test(w)) t.push(c => c.l); if (/island/i.test(m[1] || '')) t.push(c => c.i)
      return pick(F.countries.filter(c => t.every(f => f(c))), c => c.n, c => c.pts)
    }
    if ((m = /^(?:national |world |the )?capital(?: city)?(?: of (?:an? )?(.*?)(?:country|nation))?\b(.*)$/i.exec(s)) && !/state|province/i.test(s)) {
      const adj = (m[1] || '').trim().toLowerCase(); const where = { '': () => true, any: () => true, african: PLACE.africa, asian: PLACE.asia, european: PLACE.europe, 'south american': PLACE['south america'], 'north american': PLACE['north america'] }[adj]; if (!where) break facts
      const t = parse(m[2], [[C.slice(0, 1), x => x], ...letters(x => x.q)]); if (!t) break facts
      return pick(F.countries.filter(c => c.q && where(c) && t.every(f => f(c))), c => c.q, c => c.pts)
    }
    if ((m = /^(?:chemical )?element\b(.*)$/i.exec(s))) { const t = parse(m[1], [[EL, x => x], ...letters(x => x.n)]); if (t) return pick(F.elements.filter(e => t.every(f => f(e))), e => e.n, e => e.pts) }
    if ((m = /^(?:city|city or town|town or city|town)\b(.*)$/i.exec(s))) { const t = parse(m[1], [[CT, x => x], ...letters(x => x.n)]); if (!t || !t.length) break facts; const l = F.cities.filter(c => t.every(f => f(c))).sort((a, b) => b.pop - a.pop); const mid = l.slice(Math.min(3, Math.floor(l.length / 5))).slice(0, 48); return pick(spread(mid, max), c => c.n, c => c.pop) }
    if ((m = /^(?:english |one-word |single )*(compound )?word\b(.*)$/i.exec(s)) && F.words.length) {
      const rest = m[2].replace(/^ (starting|ending|beginning|containing|with)/i, ' that $1').replace(/that (starting|ending|beginning|containing|with)/i, '$1')
      const t = parse(rest, [[rule, x => x]]); if (!t || !t.length) break facts; let l = F.words.filter(w => t.every(f => f(w)))
      if (m[1]) { const q = /[“"‘'-]([a-z]{3,})/i.exec(rest)?.[1].toLowerCase(); if (!q) break facts; l = l.filter(w => { const o = w.startsWith(q) ? w.slice(q.length) : w.slice(0, -q.length); return o.length > 3 && wordSet.has(o) }) }
      return spread(l.filter(w => w.length > 3), max)
    }
    }
    // Anything else: what the game took before for the same kind of thing, or for a narrower one, checked on its letters.
    for (const head of heads(s)) { const pool = F.pools[head.key] || F.pools[F.same[head.key]]; if (!pool) continue; const t = parse(head.rest, letters(x => x[0])); if (!t) continue; const one = /^one-word /i.test(s); const l = pool.filter(x => t.every(f => f(x)) && (!one || !/[\s-]/.test(x[0]))); if (l.length) { const rare = l.filter(x => x[1] >= 84); return pick(rare.length > max ? [...rare.filter(x => x[1] > 90).slice(0, 4), ...spread(rare.filter(x => x[1] <= 90), max)] : l, x => x[0], x => x[1]) } }
    return null
  }
  const spread = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.floor(i * l.length / n)])
  const kind = s => s.toLowerCase().replace(/^(?:one-word|living|real|real-life|real-world|specific|common|famous|well-known) /, '').replace(/[^a-z0-9àâäçéèêëîïôöùûü]+/g, ' ').trim().replace(/^(?:type|kind|species|breed|variety|style|form) of (?:an? )?/, '').replace(/ (?:species|breed)$/, '')
  function heads (s) { const w = s.replace(/^one-word /i, '').split(' '); const out = []; for (let i = w.length; i > 0; i--) out.push({ key: kind(w.slice(0, i).join(' ')), rest: w.slice(i).join(' ') }); return out }
  return { load, solve, kind, az, size: () => ({ countries: F.countries.length, cities: F.cities.length, words: F.words.length, pools: Object.keys(F.pools).length }) }
})()
if (typeof module !== 'undefined') module.exports = KrillRules
