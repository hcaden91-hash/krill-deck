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

  /* ---- a prompt from the book, in other words ---- */
  let index = null; let indexed = null
  const body = s => kind(s.replace(/\s*\([^()]*\)/g, ' ').replace(/^\s*name /i, '')) + '|' + (/\b(?:not|no|without|except|besides|isn|aren|don|doesn|can)[’']?t?\b/i.test(s) ? s.toLowerCase().match(/\b(?:not|no|without|except|besides)\b|n[’']t\b/g)?.join() || '' : '')
  function reword (text, rows) {
    if (indexed !== rows || index.n !== rows.length) { index = new Map(); index.n = rows.length; indexed = rows; for (const e of rows) { const k = body(e.p); index.set(k, index.has(k) ? null : e) } } // two that come out the same: neither
    const e = index.get(body(text)); return e ? { ...e, near: e.p } : null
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
  add(`(?:whose (?:english )?name )?(?:contains|containing|that contains|with) (?:the letters? )?(?!(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|exactly|only|more|fewer|less|over|under|at|an|no|the|its) )${Q}([a-z]{2,})${Q}(?: in (?:its|the) (?:english )?name)?`, m => w => w.includes(m[1].toLowerCase()))
  add(`(?:whose (?:english )?name )(?:contains|includes) (?:the letters? |an? )?${L}`, m => { const l = listOf(m[1]); return w => l.some(x => w.includes(x)) })
  add(`(?:whose (?:english )?name (?:has|is|contains) |with |that has )(?:an? |exactly )?${N}[- ]?(?:letters?)(?: (?:in (?:its|the) )?(?:english )?(?:name|long))?`, m => { const n = num(m[1]); return w => w.length === n })
  add(`(?:whose (?:english )?name (?:has|is) |with |that has )(?:an? )?${N}-? or ${N}[- ]letters?(?: (?:english )?name)?`, m => { const l = [num(m[1]), num(m[2])]; return w => l.includes(w.length) })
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
  const HUE = '(red|white|blue|green|yellow|black|orange|gold)'; const hue = (c, k) => (c.f?.[k.toLowerCase() === 'gold' ? 'yellow' : k.toLowerCase()] || 0) >= 4
  cadd(`(?:whose (?:national )?flag (?:has|contains|includes|features|uses)|with) (?:both |the colou?rs? )?${HUE}(?:(?:,| and|, and| or|, or) ${HUE})?(?:(?:,| and|, and| or|, or) ${HUE})?(?: (?:in|on) (?:its|the) (?:national )?flag| (?:in|on) it)?`, (m, t) => { if (!/flag/i.test(t)) return null; const l = m.slice(1, 4).filter(Boolean); const any = / or /i.test(t); return c => any ? l.some(k => hue(c, k)) : l.every(k => hue(c, k)) })
  cadd(`(?:whose (?:national )?flag (?:has|contains|includes|uses) no|without) ${HUE}(?: (?:in|on) (?:its|the) (?:national )?flag| (?:in|on) it)?`, (m, t) => /flag/i.test(t) && (c => c.f && !c.f[m[1].toLowerCase()]))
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
    let s = text.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, ''); if (!/^name /i.test(s)) return null
    s = s.replace(/\s*\((?:[^()]*\b(?:imdb|votes?|ratings?|non-extinct|not extinct|living or extinct|real or fictional|documented|any (?:era|country|language|year)|past or present|current or former|women[’']?s|men[’']?s)\b[^()]*)\)/gi, '')
    if (RISKY.test(s) && !/\([^()]*(?:constituent countries|accessor)[^()]*\)/i.test(s)) return null
    s = s.replace(ASIDE, '').replace(/^name (?:(?:an?|the|one|any|some) )?(?:of the )?/i, ''); if (/[()]/.test(s)) return null
    s = s.replace(/^(\w+)-letter (?!words?\b)(.+)$/i, (m, n, t) => NUM[n.toLowerCase()] || /^\d+$/.test(n) ? `${t} with ${n} letters` : m)
    const pick = (list, name, pts) => { const seen = new Set(); return list.map(x => ({ a: name(x), pts: pts(x) })).filter(x => { const k = az(x.a) || x.a; return k && !seen.has(k) && seen.add(k) }).sort((a, b) => b.pts - a.pts).slice(0, max).map(x => x.a) }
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
    if ((m = /^(african|asian|european|south american) (?:city|town)$/i.exec(s))) { const w = { african: 'africa', asian: 'asia', european: 'europe', 'south american': 'south america' }[m[1].toLowerCase()]; s = 'city in ' + w }
    if ((m = /^(?:city|city or town|town or city|town)\b(.*)$/i.exec(s))) { const t = parse(m[1], [[CT, x => x], ...letters(x => x.n)]); if (!t || !t.length) break facts; const l = F.cities.filter(c => t.every(f => f(c))).sort((a, b) => b.pop - a.pop); const mid = l.slice(Math.min(3, Math.floor(l.length / 5))).slice(0, 48); return pick(spread(mid, max), c => c.n, c => c.pop) }
    if ((m = /^(?:english |one-word |single )*(compound )?word\b(.*)$/i.exec(s)) && F.words.length) {
      const rh = /^ (?:that rhymes|rhyming) with [“"‘']?([a-z]+)[”"’']?$/i.exec(m[2]); if (rh) { const w = rh[1].toLowerCase(); const end = /[aeiouy]+[^aeiouy]*e?$/.exec(w)?.[0]; if (!end || !/^(?:at|an|ap|ack|ash|ank|ade|ake|ame|ane|ate|ale|ail|ain|ay|eep|eet|een|ell|est|ick|ill|in|ing|ink|ip|ight|ine|ide|ice|ock|op|oke|one?k|ot|uck|ug|ump|unk|ust|oon|ore|ound|out)$/.test(end) || (w.match(/[aeiouy]+/g).length > 1 && !/e$/.test(w))) break facts; const odd = new Set(['what', 'squat', 'swat', 'quay', 'key', 'wan', 'swan', 'been', 'wash', 'quash', 'squash', 'swash', 'swap', 'bury', 'gone', 'none', 'route', 'wound', 'shone', 'ing', 'chic', 'depot', 'tarot', 'suit']); return spread(F.words.filter(x => x !== w && x.endsWith(end) && !odd.has(x) && /^[^aeiouy]*(?:qu)?$/.test(x.slice(0, -end.length))), max) }
      const rest = m[2].replace(/^ (starting|ending|beginning|containing|with)/i, ' that $1').replace(/that (starting|ending|beginning|containing|with)/i, '$1')
      const t = parse(rest, [[rule, x => x]]); if (!t || !t.length) break facts; let l = F.words.filter(w => t.every(f => f(w)))
      if (m[1]) { const q = /[“"‘'-]([a-z]{3,})/i.exec(rest)?.[1].toLowerCase(); if (!q) break facts; l = l.filter(w => { const o = w.startsWith(q) ? w.slice(q.length) : w.slice(0, -q.length); return o.length > 3 && wordSet.has(o) }) }
      return spread(l.filter(w => w.length > 3), max)
    }
    }
    // Anything else: what the game took before for the same kind of thing, or for a narrower one, checked on its letters.
    for (const head of heads(s)) { const pool = F.pools[head.key] || F.pools[F.same[head.key]]; if (!pool) continue; const t = parse(head.rest, letters(x => x[0])); if (!t) continue; const one = /^one-word /i.test(s); const l = pool.filter(x => t.every(f => f(x)) && (!one || !/[\s-]/.test(x[0]))); if (l.length) { const rare = l.filter(x => x[1] >= 84); const some = rare.length ? null : spread(l.filter(x => x[1] === 83), max); if (some?.length > 3) return pick(some, x => x[0], x => x[1]); return pick(rare.length > max ? [...rare.filter(x => x[1] > 90).slice(0, 4), ...spread(rare.filter(x => x[1] <= 90), max)] : l, x => x[0], x => x[1]) } }
    return null
  }
  const spread = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.floor(i * l.length / n)])
  const SAME = [["\\byou[’']d\\b", "you would"], ["\\byou[’']re\\b", "you are"], ["\\b(that|which|who|it|what)[’']s\\b", "$1 is"], ["[’']", ""], ["[^a-z0-9àâäçéèêëîïôöùûü$&+]+", " "], ["^ | $", ""], ["\\b(?:a|an|the|your|their|his|her|somebodys|someones)\\b ", ""], ["\\b(?:a|an|the)$", ""], ["  +", " "],
    ["^(?:one word|living|real|real life|real world|specific|common|well known|famous(?= (?:mountain|volcano|river|lake|island|desert|bridge|waterfall|building|landmark|museum|university|paint|sculpt|statue|composer|singer|rapper|band|musician|act(?:or|ress)|comedian|director|author|writer|poet|poem|novel|book|play|opera|ballet|musical|movie|song|scientist|inventor|invention|explorer|philosopher|architect|astronaut|athlete|boxer|golfer|wrestler|battle|war\\b|fashion|chef|quarterback|(?:soccer|football|basketball|baseball|tennis|chess|guitar) player|drummer|guitarist|pirate|wizard|vampire|speech|skyscraper|quote))|popular|different|existing|actual) ", ""], ["^(?:things?|(?:object|item)s?(?= (?:that|which|you|with|in|on|at|made|found|people|someone)\\b))(?= )", "something"],
    ["^something (?:that |which )?(?:you |people |someone |we |one )?(?:would |might |can |could |may |will )?(?:usually |often |commonly |typically |normally |probably )?(?:be )?(?:find|finds|found|see|sees|seen|keep|keeps|kept|expect to find|expect to see) (?:inside|in|on|at) ", "something in "], ["^something (?:located |stored )?(?:inside|in|on|at) ", "something in "],
    ["^something (?:that |which )?(?:is|are|s) (?=(?:red|orange|yellow|green|blue|purple|pink|black|white|gold|silver|round|square|sharp|sticky|soft|hard|heavy|light|small|tiny|big|huge|large|tall|cold|hot|loud|quiet|slow|bright|expensive|free|cheap|made|smelly|fluffy|circular|shiny|fragile|scary|annoying|sold|in) ?)", "something "], ["^something (?:that|which) (?:has|have) ", "something with "], ["^something (?:that |which )?(?:people|someone|we|everyone|one) ", "something you "], ["^something you (?:can|could|might|may|would|should|usually|often|normally|have to|need to|must) (?!go )", "something you "], ["^something made (?:out of|from) ", "something made of "],
    ["^(?:types?|kinds?|species|breeds?|variety|varieties|styles?|forms?) of (?!(?:bridge|poem|song|movie|book|novel|play|building|island|war|museum|tower|river|city|speech)s?$)", ""], [" (?:species|breed)$", ""], ["^(animal|person|bird|fish|food|plant|fruit|vegetable|sport|country|city|word) (?:that|which|who) (?:has|have) ", "$1 with "], ["^(animal|bird|fish|insect|plant) (?:that |which )?(?:is |are )?(?:lives|live|living|found|native) (?:in|to) ", "$1 in "], ["\\byou (?:can|could|might|may|would|should) (?!go )", "you "], ["^something you (?:buy|get|purchase|find for sale) (?:at|in|from) ", "something sold in "], ["^something sold (?:at|by) ", "something sold in "], ["^(?:fictional )?character (?:from|in|on|of) (?!book$|movie$|tv show$|cartoon$|novel$|play$|video game$|fairy tale$|disney$)(.+)$", "$1 character"], ["\\bbeverage\\b", "drink"], ["\\bprofession\\b|\\boccupation\\b", "job"], ["^musical genre$|^genre of music$", "music genre"], ["^planets moon$", "moon"], ["^card in tarot$|^card in tarot deck$", "tarot card"], ["^detective from fiction$|^detective in fiction$", "fictional detective"], ["^tool used (?:in|for) ", "tool for "], ["^tool for gardening$", "garden tool"], ["^(.+) that is small$", "small $1"], ["\\bcolou?r(ed)?\\b", "color$1"], ["\\bflavour", "flavor"], ["\\btelevision\\b", "tv"], ["\\bmovies?\\b", "movie"], ["\\bfilms?\\b", "movie"], ["\\bunited states\\b|\\busa?\\b|\\bu s\\b", "us"], ["\\bcannot\\b|\\bcan not\\b", "cant"], [" (?:often|a lot|every day|usually|sometimes|in general)$", ""], ["^(?:brand|make|name) of (?=(?:car|beer|shoe|clothing|phone|watch|toy|cereal|gum|chip|chocolate|candy|whiskey|motorcycle|camera|toothpaste|perfume|soda|makeup|ice cream|cigarettes?)s?$)(.+?)s?$", "$1 brand"], ["  +", " "], ["^ | $", ""]]
  const SAID = SAME.map(([a, b]) => [new RegExp(a, 'g'), b]); const flat = s => s.replace(/[àâä]/g, 'a').replace(/ç/g, 'c').replace(/[éèêë]/g, 'e').replace(/[îï]/g, 'i').replace(/[ôö]/g, 'o').replace(/[ùûü]/g, 'u'); const seenKinds = new Map()
  const kind = s => { let k = seenKinds.get(s); if (k === undefined) { k = flat(s.toLowerCase()); for (const [a, b] of SAID) k = k.replace(a, b); if (seenKinds.size > 5000) seenKinds.clear(); seenKinds.set(s, k) } return k }
  function heads (s) { const w = s.replace(/^one-word /i, '').split(' '); const out = []; for (let i = w.length; i > 0; i--) out.push({ key: kind(w.slice(0, i).join(' ')), rest: w.slice(i).join(' ') }); return out }
  return { load, solve, reword, kind, az, SAME, size: () => ({ countries: F.countries.length, cities: F.cities.length, words: F.words.length, pools: Object.keys(F.pools).length }) }
})()
if (typeof module !== 'undefined') module.exports = KrillRules
