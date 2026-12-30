# Draws the day's 7 winners as a still picture and makes a quiet video of it: the only thing a phone lets float over another app.
import datetime, glob, json, os, subprocess, tempfile
from zoneinfo import ZoneInfo
from PIL import Image, ImageDraw, ImageFont
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
day = datetime.datetime.now(ZoneInfo('America/New_York')).date().isoformat(); days = json.load(open('days.json')); out = f'float/{day}.mp4'
if day not in days or not all(b['k'] for b in days[day]): raise SystemExit('today is not complete yet')
if os.path.exists(out): raise SystemExit('already there')
W, ROW, PAD = 960, 82, 13; rows = days[day]; H = (ROW * len(rows) + PAD * 2 + 1) // 2 * 2
font = lambda name, size: ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{name}.otf', size)
img = Image.new('RGB', (W, H), '#151718'); d = ImageDraw.Draw(img)
for i, b in enumerate(rows):
    y = PAD + i * ROW
    if i % 2 == 0: d.rounded_rectangle((12, y + 3, W - 12, y + ROW - 3), 18, fill='#262b2c')
    d.text((62, y + ROW / 2), str(i + 1), font=font('Bold', 42), fill='#ff8069', anchor='mm')
    size = 60
    while size > 26 and d.textlength(b['k'][0], font=font('Bold', size)) > W - 130: size -= 2
    d.text((108, y + ROW / 2), b['k'][0], font=font('Bold', size), fill='#ffffff', anchor='lm')
os.makedirs('float', exist_ok=True)
with tempfile.TemporaryDirectory() as t:
    img.save(t + '/a.png')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-loop', '1', '-framerate', '2', '-i', t + '/a.png', '-t', '420', '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '30', '-g', '120', '-movflags', '+faststart', t + '/a.mp4'], check=True)
    for old in glob.glob('float/*.mp4'): os.remove(old)
    open(out, 'wb').write(open(t + '/a.mp4', 'rb').read())
print(out, os.path.getsize(out) // 1024, 'KB', W, 'x', H)
