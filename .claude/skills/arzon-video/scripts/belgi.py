"""Suzuvchi belgi: Telegram belgisi + @ArzonMarketim_bot, butun ekran bo'ylab.
Kadrga qo'yish:  im = qoy(im, t)      (PIL RGBA, t - soniya)
Tayyor videoga:  python3 belgi.py kirish.mp4 chiqish.mp4 [shrift.ttf]
"""
import math, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

NOM = '@ArzonMarketim_bot'

def telegram(d):
    k = 4; D = d * k; im = Image.new('RGBA', (D, D)); g = ImageDraw.Draw(im)
    g.ellipse((0, 0, D - 1, D - 1), fill=(41, 169, 235, 255))
    p = lambda *a: [(x * D / 240, y * D / 240) for x, y in a]
    g.polygon(p((49, 118), (182, 66), (160, 178), (118, 147), (98, 167), (91, 130)), fill=(255, 255, 255, 255))
    g.polygon(p((91, 130), (162, 85), (106, 137), (98, 167)), fill=(200, 218, 230, 255))
    g.polygon(p((104, 137), (162, 85), (91, 128)), fill=(255, 255, 255, 255))
    return im.resize((d, d), 3)

def belgi(W=1080, shrift=None, alfa=.72):
    s = round(W * .033); f = ImageFont.truetype(shrift, s) if shrift else ImageFont.load_default(s)
    try: f.set_variation_by_axes([750])   # o'zgaruvchan shrift (Manrope) qalin bo'lsin
    except Exception: pass
    d = round(s * 1.45); w = int(f.getlength(NOM)); im = Image.new('RGBA', (d + s // 3 + w + 8, d + 4))
    im.alpha_composite(telegram(d), (0, 2))
    ImageDraw.Draw(im).text((d + s // 3, d / 2 + 2), NOM, font=f, fill='white', stroke_width=max(2, s // 16), stroke_fill=(0, 0, 0, 190), anchor='lm')
    im.putalpha(im.getchannel('A').point(lambda a: int(a * alfa))); return im

def joy(t, W, H, w, h):
    """Butun ekran: eniga ~11 s, bo'yiga ~17 s davr."""
    return int(24 + (W - w - 48) * (.5 + .5 * math.sin(t * .55 - 1))), int(H * .06 + (H * .84 - h) * (.5 - .5 * math.cos(t * .37)))

_B = {}
def qoy(im, t, shrift=None):
    W, H = im.size; b = _B.setdefault((W, shrift), belgi(W, shrift)); im = im.convert('RGBA'); im.alpha_composite(b, joy(t, W, H, *b.size)); return im

if __name__ == '__main__':
    a, b = sys.argv[1:3]; sh = sys.argv[3] if len(sys.argv) > 3 else None
    W = int(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', a]).split()[0].strip(b','))
    belgi(W, sh).save(b + '.belgi.png')
    x = '24+(W-w-48)*(.5+.5*sin(t*.55-1))'; y = 'H*.06+(H*.84-h)*(.5-.5*cos(t*.37))'
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', a, '-i', b + '.belgi.png', '-filter_complex', f"[0:v][1:v]overlay=x='{x}':y='{y}'", '-c:v', 'libx264', '-crf', '18', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', b])
