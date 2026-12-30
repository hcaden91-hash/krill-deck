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
