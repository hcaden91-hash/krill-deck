# Before pushing a change to panel/ or host/: raise "version" in panel/manifest.json, then run this.
# It writes version.json, which is what installed copies compare themselves with. With --zip it also makes the installer.
import hashlib, json, os, sys, zipfile
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
LOCAL = ('notes.json', 'source.txt'); files = {}
crlf = lambda b: b.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
for d in ('panel', 'host'):
    for f in sorted(os.listdir(d)):
        if f in LOCAL: continue
        b = open(f'{d}/{f}', 'rb').read()
        if f.endswith(('.ps1', '.bat')): b = crlf(b); open(f'{d}/{f}', 'wb').write(b)
        files[f'{d}/{f}'] = hashlib.sha256(b).hexdigest()
v = json.load(open('panel/manifest.json'))['version']
json.dump({'version': v, 'files': files}, open('version.json', 'w'), indent=1)
print('version', v, len(files), 'files')
if '--zip' in sys.argv:
    with zipfile.ZipFile('Krill-Deck.zip', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for n in files: z.write(n, 'Krill Deck/setup/' + n)
        if os.path.exists('panel/notes.json'): z.write('panel/notes.json', 'Krill Deck/setup/panel/notes.json')
        z.writestr('Krill Deck/setup/host/source.txt', 'https://raw.githubusercontent.com/hcaden91-hash/krill-deck/main\r\n')
        for n in ('install.ps1', 'remove.ps1'): z.writestr('Krill Deck/setup/' + n, crlf(open('tools/installer/' + n, 'rb').read()))
        for n in ('Install.bat', 'Remove.bat'): z.writestr('Krill Deck/' + n, crlf(open('tools/installer/' + n, 'rb').read()))
    print('Krill-Deck.zip')
# The phone's version: one file for the Userscripts add-on in Safari, made of the same parts.
import re
VERSION = '1.0.' + open('phone/build.txt').read().strip()
SITE = 'https://hcaden91-hash.github.io/krill-deck/'
meta = f'''// ==UserScript==
// @name         Krill Deck
// @description  Answers for Krillion prompts, inside the game's page
// @version      {VERSION}
// @author       Krill Deck
// @match        https://krillion.io/*
// @match        https://www.krillion.io/*
// @run-at       document-end
// @inject-into  content
// @noframes
// @updateURL    {SITE}krill.meta.js
// @downloadURL  {SITE}krill.user.js
// @grant        GM.xmlHttpRequest
// @grant        GM.getValue
// @grant        GM.setValue
// ==/UserScript==
'''
reader = open('panel/reader.js').read(); look = reader[reader.index('const SKIP'):reader.index('const send =')]; fill = reader[reader.index('function fill'):reader.index('chrome.runtime.onMessage')]
book = open('panel/book.js').read().replace("'use strict'\n", '', 1); book = book[:book.index('if (typeof module')]
krill = re.search(r'<symbol id="kr"[^>]*>([\s\S]*?)</symbol>', open('panel/panel.html').read()).group(1)
rules = open('panel/rules.js').read().replace("'use strict'\n", '', 1); rules = rules[:rules.index('if (typeof module')]
bank = ',\n'.join(json.dumps(b, ensure_ascii=False, separators=(',', ':')) for b in json.load(open('panel/bank.json')))
over = open('phone/overlay.js').read().replace('KRILL</svg>', re.sub(r'\s*\n\s*', '', krill) + '</svg>')
open('krill.meta.js', 'w').write(meta)
boot = """
;(async () => {
'use strict'
if (window.top !== window || document.querySelector('krill-deck')) return
// A newer version that was fetched earlier runs in place of this one. When it doesn't start, this one does, and it's thrown away.
if (!globalThis.krillBoot && typeof GM !== 'undefined' && GM.getValue) {
  let c = null; try { c = JSON.parse(await GM.getValue('code') || 'null') } catch {}
  const n = v => v.split('.').reduce((t, x) => t * 1000 + +x, 0)
  if (c && n(c.v) > n('VERSION')) {
    globalThis.krillBoot = true; try { Function('GM', c.t)(GM) } catch {}
    await new Promise(done => setTimeout(done, 2500)); if (document.querySelector('krill-deck')) return
    try { await GM.setValue('code', '') } catch {}
  }
}
""".replace('VERSION', VERSION)
open('krill.user.js', 'w').write(meta + boot + book + rules + f'const B = KrillBook; const R = KrillRules; const VERSION = {json.dumps(VERSION)}\n' + look + '\n' + fill + 'const BANK = [\n' + bank + '\n]\n' + over + '})()\n// krill-deck end\n')
print('phone version', VERSION, os.path.getsize('krill.user.js') // 1024, 'KB')
