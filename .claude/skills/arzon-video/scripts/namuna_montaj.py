import cv2,numpy as np,sys,math
from PIL import Image,ImageDraw,ImageFont
FT='../rz/remotion-reels-uz/public/fonts/'
def F(n,s,w=800):
    f=ImageFont.truetype(FT+n,s);f.set_variation_by_axes([w]);return f
M=lambda s,w=800:F('Manrope-wght.ttf',s,w);U=lambda s,w=800:F('Unbounded-wght.ttf',s,w)
EM=ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf',109)
def emo(c,s):
    im=Image.new('RGBA',(136,128));ImageDraw.Draw(im).text((0,0),c,font=EM,embedded_color=True);return im.resize((s,int(s*128/136)),3)
ss=lambda x:max(0,min(1,x))**2*(3-2*max(0,min(1,x)))
def back(x):
    x=max(0,min(1,x))-1;return 1+2.4*x**3+1.4*x**2
W,H,FPS,N=1080,1920,30,1590
GOLD=(255,205,70);PY,PH=410,850
import json
WD=[]
for a_,b_,c_ in json.load(open('w3.json')):
    if WD and (WD[-1][0],a_) in (('ikki','yuz'),('ming','so‘m.')):WD[-1]=(WD[-1][0]+' '+a_,WD[-1][1],c_)
    else:WD.append((a_,b_,c_))
GR=[];i=0
while i<len(WD):
    j=i+1
    while j<len(WD) and j-i<3 and WD[j-1][0][-1] not in '.,!?:' and len(' '.join(x[0] for x in WD[i:j+1]))<=21:j+=1
    GR.append((i,j));i=j
# (t0,t1,src0,tezlik,crop x0,sarlavha)
Y,A5,Z9,I,E_,K,O_,T_,D_,P_,R_='OYNI YAQINDAN KO‘RING','50 mm OBYEKTIV','90x GACHA YAQINLASHTIRADI','ISHLATISH OSON','YENGIL VA QULAY','KUNDUZI HAM ISHLAYDI','OILA BO‘LIB TOMOSHA','ASTRONOMIK TELESKOP','UYINGIZGACHA YETKAZAMIZ','QO‘LGA OLGANDA TO‘LAYSIZ','RAQAMINGIZNI QOLDIRING'
S=[(4.89,7.64,2.45,.5,112,Y),(7.64,9.89,-1,1,0,Y),(9.89,11.62,27.1,.6,100,T_),(11.62,13.4,9.45,.75,115,T_),(13.4,17.0,14.1,.8,115,A5),(17.0,19.38,22.05,.88,115,Z9),(19.38,22.62,19.45,.76,100,I),(22.62,24.1,-1,1,0,I),(24.1,26.0,28.42,.4,115,I),(26.0,28.18,30.45,.62,115,E_),(28.18,29.78,34.3,.55,115,E_),(29.78,32.54,11.05,.45,115,E_),(32.54,35.84,31.95,.64,115,K),(35.84,38.2,29.42,.42,115,O_),(38.2,40.88,38.95,.74,105,O_),(40.88,43.86,7.65,.5,115,T_),(43.86,45.78,-2,.55,0,D_),(45.78,48.78,9.45,.42,115,P_),(48.78,99.0,7.65,.33,115,R_)]
moon=np.mean([cv2.imread(f'af/{i:04d}.png').astype(np.float32) for i in (765,)],0)
_m=np.zeros(moon.shape[:2],np.float32);cv2.fillPoly(_m,[np.array([[0,0],[122,0],[118,60],[104,92],[92,112],[0,112]])],1.);_m=cv2.GaussianBlur(_m,(0,0),2.5)[...,None]
moon=moon*(1-_m)+moon[150:160,5:40].mean((0,1))*_m;moon=moon[:,:292]
def rdm(t):
    # okulyar ko'rinishi: qorong'i doira ichida Oy, fokus tiniqlashadi
    R=400;o=np.zeros((PH,W,3),np.float32)
    k=2.75+.2*ss(t/2.4);dx=9*math.sin(t*2.3)+5*math.sin(t*5.1);dy=7*math.cos(t*1.9)
    A=np.float32([[k,0,W/2+412-k*291+dx*.5],[0,k,PH/2-k*195+dy]])
    m=cv2.warpAffine(moon,A,(W,PH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT,borderValue=tuple(moon[430,5].tolist()))
    # kesik o'ng chet: oq chiziqdan oldin to'xtaydi
    b=9*(1-ss((t-.15)/.9))
    m=cv2.GaussianBlur(m,(0,0),b) if b>.3 else np.clip(m+.9*(m-cv2.GaussianBlur(m,(0,0),2.76)),0,255)
    yy,xx=np.mgrid[0:PH,0:W];d=np.hypot(xx-W/2,yy-PH/2);v=np.clip((R-d)/26,0,1)[...,None]
    return m*v+np.array([14,9,6])*(1-v)
def adm(src):
    f=src*30;i=int(f);u=f-i
    g=lambda j:cv2.imread(f'af/{min(max(j,1),1230):04d}.png').astype(np.float32)
    return g(i+1) if u<.02 else g(i+1)*(1-u)+g(i+2)*u
rng=np.random.default_rng(4);ST=np.c_[rng.uniform(0,W,150),rng.uniform(0,H,150),rng.uniform(.6,2.4,150),rng.uniform(0,6.3,150)]
def bgd(t):
    y=np.linspace(0,1,H)[:,None,None];o=np.repeat((1-y)*np.array([62,22,10.])+y*np.array([92,38,58.]),W,1).astype(np.float32)
    for x,yy,r,p in ST:
        cv2.circle(o,(int(x),int((yy-t*6*r)%H)),max(1,int(r)),(255,235,215) if math.sin(t*2+p)>-.2 else (150,120,110),-1,cv2.LINE_AA)
    for c,yb,am,fr,ph in ((44,1640,70,.0061,1),(24,1740,60,.0093,4)):
        X=np.arange(0,W+20,20);Y=yb-am*np.abs(np.sin(X*fr+ph))-am*.5*np.abs(np.sin(X*fr*2.7+ph*2));P=np.r_[np.c_[X,Y],[[W,H],[0,H]]].astype(np.int32)
        cv2.fillPoly(o,[P],(c+14,c*.55,c*.6),cv2.LINE_AA)
    return o
def txt(d,xy,s,f,fill,sw=0,sf=(8,10,30),a='mm'):d.text(xy,s,font=f,fill=fill,stroke_width=sw,stroke_fill=sf,anchor=a)
def fit(s,mk,z,mw):
    while mk(z).getlength(s)>mw:z-=2
    return mk(z)
rr=Image.new('L',(W-60,PH));ImageDraw.Draw(rr).rounded_rectangle((0,0,W-61,PH-1),44,fill=255);RR=np.array(rr).astype(np.float32)[...,None]/255
def frame(n):
    t=n/FPS
    if t<4.89:
        f=min(1+t/4.89*132,134);i=int(f);u=f-i;a=cv2.imread(f'hf/{i:04d}.png').astype(np.float32);b=cv2.imread(f'hf/{i+1:04d}.png').astype(np.float32);o=a*(1-u)+b*u
        o=np.clip(o*1.12+6,0,255);y=np.linspace(0,1,H)[:,None,None];o*=1-.35*np.clip((y-.5)/.3,0,1);cap=1190
    else:
        k=[j for j,s in enumerate(S) if s[0]<=t<s[1]][0];t0,t1,s0,sp,x0,hd=S[k];q=t-t0
        if s0==-1:p=rdm(q)
        elif s0==-2:
            g=cv2.imread(f'hf/{min(134,int(84+q*30*sp)):04d}.png').astype(np.float32);hh=int(1080*PH/(W-60));z=1+.04*q;p=cv2.resize(g[300:300+hh],(W-60,PH));p=cv2.copyMakeBorder(p,0,0,30,30,cv2.BORDER_REPLICATE);p=np.clip(p*1.25+10,0,255)
        else:
            c=adm(s0+q*sp);z=1+.05*q/2;cw=int(W/PH*430);w0=min(608-x0,cw);h0=w0*PH/(W-60)
            y0=max(0,(440-h0)/2);cx,cy=x0+w0/2,y0+h0/2;w1,h1=w0/z,h0/z
            A=np.float32([[W/w1,0,-(cx-w1/2)*W/w1],[0,PH/h1,-(cy-h1/2)*PH/h1]]);p=cv2.warpAffine(c,A,(W,PH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE);p+=.7*(p-cv2.GaussianBlur(p,(0,0),2));p=np.clip(p*1.05+3,0,255)
        o=bgd(t);e=ss(q/.22);off=int((1-e)*70) if k and S[k-1][5]!=hd else 0
        p=p[:,30:W-30];y=PY+off;al=RR*(1 if not off else e)
        cv2.rectangle(o,(26,y-4),(W-26,y+PH+4),(0,0,0),0) if 0 else None
        o[y:y+PH,30:W-30]=o[y:y+PH,30:W-30]*(1-al)+p*al
        if q<.1:o+=(255-o)*.35*(1-q/.1)
        cap=PY+PH-95
    im=Image.fromarray(np.clip(o,0,255).astype(np.uint8)[:,:,::-1]).convert('RGBA');L=Image.new('RGBA',(W,H));d=ImageDraw.Draw(L)
    if t<4.89:
        if t>2.76:
            e=back((t-2.76)/.3);f=fit('BUNI KO‘RSA…',U,int(66*max(.3,e)),960);txt(d,(W/2,330),'BUNI KO‘RSA…',f,GOLD,7)
        else:txt(d,(W/2,330),'YANA TELEFONDAMI?',fit('YANA TELEFONDAMI?',U,int(62*max(.3,back(t/.3+.4))),960),(255,255,255),7)
    else:
        d.rounded_rectangle((28,PY-2+0,W-28,PY+PH+2),46,outline=GOLD+(230,),width=5) if off==0 else None
        hq=t-min(s[0] for s in S if s[5]==hd);txt(d,(W/2,325),hd,fit(hd,U,int(58*max(.5,back(hq/.3+.3))),1000),GOLD if k!=5 else (255,255,255),6)
        if 32.65<=t<35.84:
            s='Quyoshga qaratmang!';f=M(30,700);w=f.getlength(s)+110;d.rounded_rectangle((60,PY+24,60+w,PY+78),27,fill=(20,16,40,190));E=emo('⚠️',34);L.paste(E,(78,PY+34),E);txt(d,(124,PY+51),s,f,(255,255,255),a='lm')
        if 17.24<=t<19.38:
            e=back((t-17.24)/.3);r=int(105*e)
            if r>5:d.ellipse((880-r,PY+150-r,880+r,PY+150+r),fill=(230,40,50,255),outline=(255,255,255),width=6);txt(d,(880,PY+150),'90x',U(max(8,int(58*e))),(255,255,255))
        if 41.67<=t<43.86:
            e=back((t-41.67)/.35);s='269 000 so‘m';f=U(max(10,int(84*e)));w=f.getlength(s)/2+46;h=78*e;d.rounded_rectangle((W/2-w,1130-h,W/2+w,1130+h),36,fill=(225,30,45,255),outline=(255,255,255),width=6);txt(d,(W/2,1130),s,f,(255,255,255))
        for a,b,c in ((43.99,45.78,'🚚'),(45.91,48.78,'💵')):
            if a<=t<b:
                z=int(190*back((t-a)/.35)); 
                if z>8:E=emo(c,z);L.paste(E,(880-z//2,PY+140-z//2),E)
        if t>=48.9:
            e=1+.04*math.sin((t-48.9)*9);s='BUYURTMA BERISH';f=U(int(56*e));w=f.getlength(s)/2+60;d.rounded_rectangle((W/2-w,1350-68*e,W/2+w,1350+68*e),68,fill=(255,200,50,255));txt(d,(W/2,1350),s,f,(25,15,50))
            txt(d,(W/2,480),'269 000 so‘m',U(76),(255,255,255),8)
        elif t>9.89:
            for x,s,c in ((285,'Uyingizgacha','🚚'),(800,'Olganda to‘lov','💵')):
                f=M(36,700);w=f.getlength(s)+64;E=emo(c,50);L.paste(E,(int(x-w/2),1325),E);txt(d,(x-w/2+64,1350),s,f,(255,255,255),a='lm')
    if not 41.67<=t<43.86 and t<51.71:
        for a,b in GR:
            g=WD[a:b];e=WD[b][1] if b<len(WD) else 99
            if g[0][1]<=t<e:
                s=' '.join(x[0] for x in g);f=fit(s,M,82,940);x=W/2-f.getlength(s)/2;y=cap+(1-ss((t-g[0][1])/.12))*24
                w=f.getlength(s)/2+34;d.rounded_rectangle((W/2-w,y-62,W/2+w,y+62),30,fill=(8,10,30,175))
                for a_,b_,c_ in g:txt(d,(x,y),a_,f,GOLD if b_<=t<c_+.08 else (255,255,255),3,a='lm');x+=f.getlength(a_+' ')
    s='@ArzonMarketim_bot';f=M(34,700);w=f.getlength(s);x=40+(W-80-w)*(.5+.5*math.sin(t*.55-1));y=960-600*math.cos(t*.37)
    d.text((x,y),s,font=f,fill=(255,255,255,150),stroke_width=2,stroke_fill=(0,0,0,90))
    return cv2.cvtColor(np.array(Image.alpha_composite(im,L).convert('RGB')),cv2.COLOR_RGB2BGR)
if __name__=='__main__':
    for n in eval(sys.argv[1]):cv2.imwrite(f'o3/{n:04d}.png',frame(n),[cv2.IMWRITE_PNG_COMPRESSION,1])
