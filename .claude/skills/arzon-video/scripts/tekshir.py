"""python3 tekshir.py video.mp4 varaq.jpg — texnik tekshiruv va 12 kadrli varaq."""
import json, re, subprocess, sys
v, out = sys.argv[1:3]
j = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', v]))
s = next(x for x in j['streams'] if x['codec_type'] == 'video'); ov = any(x['codec_type'] == 'audio' for x in j['streams']); d = float(j['format']['duration'])
xato = []
if (s['width'], s['height']) != (1080, 1920): xato.append(f"o'lcham {s['width']}x{s['height']}, 1080x1920 kerak")
if not 15 <= d <= 60: xato.append(f'davomiylik {d:.1f} s')
if ov:
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', v, '-af', 'ebur128=peak=true', '-vn', '-f', 'null', '-'], capture_output=True, text=True).stderr
    I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1]); P = float(re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', e)[-1])
    print(f'ovoz {I} LUFS, cho\'qqi {P} dB')
    if not -17 <= I <= -13: xato.append(f'balandlik {I} LUFS')
    if P > -.3: xato.append(f"cho'qqi {P} dB")
else: xato.append("ovoz yo'q")
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', v, '-vf', f'fps=12/{d:.3f},scale=300:-2,tile=6x2', '-frames:v', '1', out])
print(f'{d:.1f} s', 'XATO: ' + '; '.join(xato) if xato else 'texnik jihatdan yaxshi')
print("Varaqda ko'z bilan: hook, narx, yetkazib berish, olganda to'lov, CTA, Telegram belgili suzuvchi username, imlo")
