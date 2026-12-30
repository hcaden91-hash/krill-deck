'use strict'
// Runs on GitHub every day: writes the day's winners and Deep Cuts to days.json, which the phone page and the panel read.
const fs = require('fs'); const path = require('path'); const D = require('../panel/days.js')
const file = path.join(__dirname, '..', 'days.json'); const KEEP = 90
const dayET = back => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now() - back * 864e5)
const page = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'krill-deck daily answers (one visit a day)' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text() }
const whole = l => l?.length === 7 && l.every(b => b.k.length)
;(async () => {
  let days = {}; try { days = JSON.parse(fs.readFileSync(file, 'utf8')) } catch {}
  const before = JSON.stringify(days)
  for (const back of [0, 1, 2, 3]) { // today, and any of the last days that are missing or half there
    const day = dayET(back); if (whole(days[day])) continue
    for (const [url, read] of [[D.FIRST + day, D.readFirst], [D.SECOND + day + '/', D.readSecond]]) {
      try { const got = read(await page(url)).map(b => ({ p: b.p, k: b.k, d: b.d.slice(0, 8) })); console.log(day, new URL(url).host, got.length); if (got.length > (days[day]?.length || 0) || whole(got)) days[day] = got; if (whole(days[day])) break } catch (e) { console.log(day, new URL(url).host, e.message) }
      await new Promise(resolve => setTimeout(resolve, 1500))
    }
  }
  days = Object.fromEntries(Object.entries(days).sort(([a], [b]) => b.localeCompare(a)).slice(0, KEEP))
  if (JSON.stringify(days) === before) return console.log('nothing new')
  fs.writeFileSync(file, '{\n' + Object.entries(days).map(([d, l]) => `${JSON.stringify(d)}: [\n${l.map(b => ' ' + JSON.stringify(b)).join(',\n')}\n]`).join(',\n') + '\n}\n'); console.log('written')
})()
