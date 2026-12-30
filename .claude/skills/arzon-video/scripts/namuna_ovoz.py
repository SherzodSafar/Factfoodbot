import numpy as np,subprocess
from scipy.signal import butter,sosfilt
SR=48000;D=53.0;n=int(D*SR)
def L(f,ex=''):
    r=subprocess.run(f'ffmpeg -v error -i "{f}" {ex} -f f32le -ac 2 -ar {SR} -',shell=True,capture_output=True).stdout;return np.frombuffer(r,np.float32).reshape(-1,2).copy()
v=L('dz3.mp3','-af "highpass=f=80,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=120:makeup=4,loudnorm=I=-15:TP=-1.5"')
o=np.zeros((n,2));V=np.zeros((n,2));m=min(n,len(v));V[:m]=v[:m]
mu=L('../mus/out/5_Kotarinki_yengil.mp3');mu=np.tile(mu,(int(np.ceil(n/len(mu))),1))[:n];mu/=np.sqrt((mu**2).mean())
env=np.convolve(np.abs(V).mean(1),np.ones(9600)/9600,'same');duck=1-.5*np.clip(env/.05,0,1)
fo=np.clip((D-np.arange(n)/SR)/1.,0,1)*np.clip(np.arange(n)/SR/.25,0,1)
o+=mu*(.062*duck*fo)[:,None]
rng=np.random.default_rng(1)
def add(t,x,g):
    i=max(0,int(t*SR));x=x[:n-i];o[i:i+len(x)]+=x[:,None]*g
def wh(d=.38):
    k=int(d*SR);x=rng.normal(0,1,k);x=sosfilt(butter(2,[500,5000],'band',fs=SR,output='sos'),x);u=np.linspace(0,1,k);return x*np.sin(np.pi*u)**2
def ding(f=1318):
    t=np.arange(int(.9*SR))/SR;return (np.sin(2*np.pi*f*t)+.5*np.sin(2*np.pi*f*1.5*t))*np.exp(-t*6)
def pop():
    t=np.arange(int(.12*SR))/SR;return np.sin(2*np.pi*(300+500*np.exp(-t*30))*t)*np.exp(-t*35)
for t in (4.89,7.64,9.89,11.62,13.4,17.0,19.38,22.62,24.1,26.0,28.18,29.78,32.54,35.84,38.2,40.88,43.86,45.78,48.78):add(t-.17,wh(),.05)
add(2.76,pop(),.16);add(17.24,pop(),.16);add(41.67,ding(),.07);add(43.99,pop(),.14);add(45.91,pop(),.14);add(48.9,ding(1568),.06)
o+=V;p=abs(o).max();o*=min(1,.93/p);print(p)
from scipy.io import wavfile;wavfile.write('snd3.wav',SR,(o*32767).astype(np.int16))
