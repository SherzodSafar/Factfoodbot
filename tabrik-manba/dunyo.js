import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new T.Vector3(x, y, z), C = c => new T.Color(c);
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = x => { x = cl(x); return x * x * (3 - 2 * x); };

export async function dunyo(cv, opt = {}) {
  const R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  R.info.autoReset = false; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .3, 900);
  S.fog = new T.FogExp2(0, .0034); S.fog.color.setRGB(.040, .062, .165);
  const U = { t: { value: 0 }, pr: { value: 1 }, chaq: { value: 0 } };

  /* ---- akslar uchun muhit ---- */
  { const e = new T.Scene(), q = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: C(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = C(0x070c24); q(0xffd9a0, 7, -6, 5, 7, 5, 4); q(0x5a7cff, 4, 8, 3, 4, 4, 7); q(0xff7ac0, 3, 5, 2, -8, 6, 3); q(0x40e0d0, 2.5, -8, 0, -5, 4, 6); q(0xfff2d8, 9, 1, 9, 2, 7, 1.2); q(0x9db8ff, 1, 0, -8, 0, 14, 14);
    const p = new T.PMREMGenerator(R); S.environment = p.fromScene(e, .03).texture; S.environmentIntensity = .55; }

  /* ---- osmon: yulduz, oy, qutb yog'dusi ---- */
  const osmon = new T.Mesh(new T.SphereGeometry(700, 32, 20), new T.ShaderMaterial({ side: 1, depthWrite: false, fog: false, uniforms: { t: U.t, oy: { value: V(.66, .40, -1).normalize() } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t;uniform vec3 oy;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3)*.15;}
void main(){vec3 v=normalize(d);float y=v.y;
 vec3 c=mix(vec3(.030,.055,.15),vec3(.003,.007,.034),smoothstep(-.02,.55,y));c+=vec3(.030,.012,.055)*exp(-pow((y-.06)*7.,2.));
 float a=atan(v.x,-v.z);
 float w=a*2.2+fb(vec2(a*2.4+t*.05,t*.04))*1.5;float b=.27+.09*sin(w*1.7)+.05*fb(vec2(a*5.,t*.08));
 float cur=smoothstep(b-.05,b+.06,y)*exp(-max(0.,y-b)*6.);float ray=.45+.55*fb(vec2(a*26.+t*.25,y*1.5-t*.1));
 c+=cur*ray*mix(vec3(.05,.95,.62),vec3(.42,.20,.95),smoothstep(b,b+.32,y))*(.36+.2*sin(a*3.+t*.3));
 float b2=.47+.07*sin(a*2.3+1.4+t*.03);float c2=smoothstep(b2-.06,b2+.06,y)*exp(-(y-b2)*8.);c+=c2*(.4+.6*fb(vec2(a*20.-t*.2,3.)))*vec3(.05,.35,.7)*.32;
 vec2 g=vec2(a*70.,y*95.);vec2 i=floor(g);float s=h(i);if(s>.965&&y>0.){vec2 o=fract(g)-.5-(vec2(h(i+3.),h(i+9.))-.5)*.6;c+=smoothstep(.13,.0,length(o))*(.5+.5*sin(t*(1.+s*40.-38.)+s*600.))*vec3(.9,.95,1.)*smoothstep(0.,.2,y)*1.3;}
 float m=distance(v,oy);float disc=smoothstep(.050,.047,m);c=mix(c,vec3(1.,.95,.84)*(.42+.62*fb((v.xy-oy.xy)*40.+3.)),disc);c+=vec3(.75,.80,1.)*(.05*exp(-m*6.)+.16*exp(-m*24.));
 gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); S.add(osmon); osmon.renderOrder = 10;

  /* ---- yorug'lik ---- */
  const hemi = new T.HemisphereLight(0x4a68d0, 0x14254e, .5); S.add(hemi);
  const oy = new T.DirectionalLight(0xaec4ff, .75); oy.position.set(60, 80, 70); S.add(oy);
  const orqa = new T.DirectionalLight(0x57e0c8, .45); orqa.position.set(-40, 50, -90); S.add(orqa);
  const pl = (c, i, x, y, z, d) => { const l = new T.PointLight(c, i, d, 1.6); l.position.set(x, y, z); S.add(l); return l; };
  pl(0xffa850, 150, -14, 5, 15, 60); pl(0x5a86ff, 135, 7, 5, 15, 60); pl(0xff5a8a, 90, 25, 9, 16, 46); const ichki = pl(0xffc070, 90, -2, 12, -9, 50);
  if (opt.kuchsiz) S.remove(ichki);
  const logoN = pl(0xffe0b0, 420, -16, 54, 30, 80);

  const SQ = V(19.5, 0, 15);
  /* ---- teksturalar ---- */
  const kanvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const nurT = new T.CanvasTexture(kanvas(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.2, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
  const panjT = new T.CanvasTexture(kanvas(512, 512 * .8660254 | 0, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 23; const r = w / 2; for (let j = -1; j < 4; j++) for (let i = -1; i < 4; i++) { const px = i * r + (j & 1 ? r / 2 : 0), py = j * h / 2; x.beginPath(); x.arc(px, py, r / Math.sqrt(3), 0, 7); x.stroke(); } x.fillStyle = '#fff'; for (let j = -1; j < 4; j++) for (let i = -1; i < 4; i++) { const px = i * r + (j & 1 ? r / 2 : 0), py = j * h / 2; x.beginPath(); x.arc(px, py, 25, 0, 7); x.fill(); } }));
  panjT.wrapS = panjT.wrapT = T.RepeatWrapping; panjT.repeat.set(1 / 2.3, 1 / (2.3 * .8660254)); panjT.anisotropy = 4;

  /* ---- yer ---- */
  { const g = new T.PlaneGeometry(760, 760, 110, 110); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), k = ss((r - 85) / 130); p.setY(i, k * (10 + 16 * Math.sin(x * .021 + 1) * Math.cos(z * .017) + 9 * Math.sin(x * .05 + z * .043)) - .02 + (r < 85 ? 0 : 0)); } g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({ color: 0xc9d9f5, roughness: .82, metalness: 0 });
    m.onBeforeCompile = s => { s.uniforms.t = U.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 wp;uniform float t;float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
float q=nn(wp.xz*.16)*.6+nn(wp.xz*.7)*.4;diffuseColor.rgb*=.72+.36*q;
float yo=smoothstep(.35,-.35,abs(wp.z-31.)-6.)*smoothstep(118.,84.,abs(wp.x));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.055,.09)+.05*nn(wp.xz*1.4),yo*.93);
float ch=yo*smoothstep(.22,.12,abs(wp.z-31.))*step(.45,fract(wp.x*.11));float ck=smoothstep(.2,.1,abs(abs(wp.z-31.)-5.3));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95),max(ch,ck*.8));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
vec2 sg=floor(wp.xz*5.);float sp=hh(sg);float dd=distance(wp,cameraPosition);if(sp>.985)totalEmissiveRadiance+=vec3(.75,.88,1.)*pow(.5+.5*sin(t*2.+sp*900.+dot(cameraPosition.xz,vec2(1.7,2.3))),12.)*smoothstep(70.,8.,dd)*(1.-yo)*2.4;`); };
    S.add(new T.Mesh(g, m)); }
  const dog = (c, x, z, s, o = .5) => { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ map: nurT, color: c, transparent: true, opacity: o * .5, blending: 2, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .08, z); S.add(m); };
  dog(0xffa040, -13, 12, 34); dog(0x3c6cff, 8, 12, 36, .6); dog(0xff4a80, 25, 13, 26);

  /* ---- chiroqchalar (hammasi bitta obyektda) ---- */
  const LP = [], LC = [], LS = []; const chiroq = (x, y, z, c, s = 1) => { LP.push(x, y, z); const k = C(c); LC.push(k.r, k.g, k.b); LS.push(s, rnd() * 6.28); };
  const RN = [0xffb347, 0xff4438, 0x3fd8ff, 0xffe08a, 0x6cff8e, 0xff62b0];

  /* ---- Gurlan ramzi ---- */
  const px = x => (x - 532) * .05, py = y => (745 - y) * .05, tosh = new T.MeshStandardMaterial({ color: 0xe9e6de, roughness: .55 }), qizil = new T.MeshStandardMaterial({ color: 0x9c2a2c, roughness: .42 }), qorM = new T.MeshStandardMaterial({ color: 0xf2f7ff, roughness: .9 });
  const panj = new T.MeshStandardMaterial({ color: 0xf5f1e6, roughness: .5, alphaMap: panjT, alphaTest: .42, side: 2 });
  const ramz = new T.Group(); S.add(ramz);
  const quti = (x0, x1, y0, y1, z0, z1, m = tosh, bosh = true) => { const q = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); q.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); ramz.add(q); if (bosh) { const g = new T.CapsuleGeometry(1, 1, 4, 10); const s = new T.Mesh(new T.SphereGeometry(1, 20, 10, 0, 6.284, 0, 1.571), qorM); s.scale.set((x1 - x0) / 2 * 1.0, .42, (z1 - z0) / 2 * 1.0); s.position.set((x0 + x1) / 2, y1 - .02, (z0 + z1) / 2); if (x1 - x0 < 13) ramz.add(s); g.dispose(); } return q; };
  const shakl = P => { const s = new T.Shape(); P.forEach((p, i) => p.length === 2 ? (i ? s.lineTo(px(p[0]), py(p[1])) : s.moveTo(px(p[0]), py(p[1]))) : s.quadraticCurveTo(px(p[0]), py(p[1]), px(p[2]), py(p[3]))); return s; };
  const arka = (a, b, yb, yy, yt) => [[a, yb], [a, yy], [a, yy - (yy - yt) * .62, (a + b) / 2, yt], [b, yy - (yy - yt) * .62, b, yy], [b, yb]];
  const blok = (tash, tesh, z0, z1, m = tosh) => { const s = shakl(tash); tesh.forEach(t => s.holes.push(shakl(t))); const g = new T.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2, curveSegments: 14 }); const q = new T.Mesh(g, m); q.position.z = z0; ramz.add(q); return q; };
  const nurM = new T.ShaderMaterial({ side: 2, uniforms: { t: U.t }, vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: `varying vec3 p;uniform float t;void main(){float k=.5+.5*sin(p.x*.16-t*.7+p.y*.09);vec3 a=vec3(1.,.50,.12),b=vec3(.10,.62,1.),c=vec3(.85,.16,.55);vec3 q=mix(mix(a,b,k),c,.5+.5*sin(p.y*.17+t*.45+1.));gl_FragColor=vec4(q*(.55+.35*smoothstep(28.,4.,p.y)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const toldir = (P, z, nur = true) => { const g = new T.ShapeGeometry(shakl(P), 14); for (const d of [0, -.22]) { const m = new T.Mesh(g, panj); m.position.z = z + d; ramz.add(m); } if (nur) { const m = new T.Mesh(g, nurM); m.position.z = z - .75; ramz.add(m); } };
  quti(px(140), px(925), 0, 2.4, -3.6, 3.6, qizil, false); quti(px(143), px(922), 2.4, 5.75, -3.2, 3.2, qizil, false);
  { const s = shakl([[152, 630], [152, 222], [300, 222], [300, 630]]); s.holes.push(shakl([[163, 622], [163, 236], [289, 236], [289, 622]])); const g = new T.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }), m = new T.Mesh(g, tosh); m.position.z = -2.6; ramz.add(m); toldir([[163, 622], [163, 236], [289, 236], [289, 622]], .1);
    quti(px(300), px(366), 5.75, py(222), -2.6, .4); quti(px(152), px(300), 5.75, py(222), -2.9, -2.3, tosh, false);
    quti(px(146), px(368), py(222), py(205), -2.9, .8, tosh, false); quti(px(141), px(372), py(205), py(192), -3.2, 1.1, tosh, false); quti(px(135), px(377), py(192), py(178), -3.5, 1.4, tosh, true); }
  blok([[228, 630], [228, 392], [230, 340, 308, 318], [345, 318], [398, 326, 398, 388], [398, 630]], [arka(243, 312, 626, 400, 338), [[325, 626], [325, 350], [327, 335, 345, 335], [384, 340, 384, 392], [384, 626]]], .7, 2.7);
  toldir(arka(243, 312, 626, 400, 338), 2.2); toldir([[325, 626], [325, 350], [327, 335, 345, 335], [384, 340, 384, 392], [384, 626]], 2.2);
  blok([[401, 578], [401, 425], [403, 398, 428, 388], [470, 388], [506, 396, 506, 440], [506, 470], [447, 512], [447, 578]], [arka(409, 446, 540, 430, 402).map(p => p)], -1.6, 2);
  toldir(arka(409, 446, 540, 430, 402), 1.5);
  const dv = [[421, 576], [421, 543], [503, 488], [567, 488], [567, 450], [598, 450], [598, 502], [673, 502], [673, 448], [762, 448], [762, 494], [788, 494], [788, 576]];
  blok([[408, 578], [408, 536], [498, 474], [553, 474], [553, 435], [644, 435], [644, 488], [660, 488], [660, 431], [789, 431], [789, 578]], [dv], -.9, 1); toldir(dv, .3);
  for (let i = 0; i < 7; i++) { const a = .25 + i * .44, q = new T.Mesh(new T.BoxGeometry(.32, i % 2 ? 1.7 : 2.2, .5), tosh); q.position.set(px(524) + Math.cos(a) * 1.7, py(474) + Math.sin(a) * 1.7, .1); q.rotation.z = a - 1.571; ramz.add(q); }
  const eshik = arka(806, 877, 575, 412, 356); blok(arka(788, 906, 578, 405, 335), [eshik], -1.4, 1.4);
  quti(px(402), px(911), 5.75, py(577), -2.2, 2.2, tosh, false);
  /* sehrli eshik: ikki tabaqa */
  const tab = [-1, 1].map(k => { const x0 = px(806), x1 = px(877), xm = (x0 + x1) / 2, s = shakl(k < 0 ? [[806, 575], [806, 412], [806, 377, 841.5, 356], [841.5, 575]] : [[841.5, 575], [841.5, 356], [877, 377, 877, 412], [877, 575]]), g = new T.ShapeGeometry(s, 10), h = new T.Group(); g.translate(-(k < 0 ? x0 : x1), 0, 0); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffa63a, emissiveIntensity: .9, roughness: .4, alphaMap: panjT, alphaTest: .42, side: 2 })); h.add(m); h.position.x = k < 0 ? x0 : x1; h.userData.k = k; ramz.add(h); return h; });
  const chiz = (P, q, z, qad = .62) => { const pts = shakl(P).getPoints(14); let ort = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = a.distanceTo(b); for (let d = ort; d < L; d += qad) chiroq(a.x + (b.x - a.x) * d / L, a.y + (b.y - a.y) * d / L, z, q === 0 ? 0xffc870 : RN[(LS.length / 2 | 0) % 6], .85); ort = (qad - (L - ort) % qad) % qad; } };
  chiz([[135, 630], [135, 178], [377, 178], [377, 318]], 0, 1.5); chiz([[228, 392], [230, 340, 308, 318], [345, 318], [398, 326, 398, 388], [428, 388], [470, 388], [506, 396, 506, 440], [506, 470], [553, 474], [553, 435], [644, 435], [644, 488], [660, 488], [660, 431], [788, 431]], 1, 2.2); chiz(arka(788, 906, 578, 405, 335), 0, 1.6, .5); chiz([[142, 632], [922, 632]], 1, 3.4, .8);
  { const n = 36; for (let i = 0; i <= n; i++) { const u = i / n; chiroq(px(145) + u * 38.8, 4.7 - 1.1 * Math.abs(Math.sin(u * Math.PI * 6)), 3.75, RN[i % 6], 1.15); } }

  /* ---- archalar ---- */
  const archaG = (() => { const L = [], N = 9; for (let i = 0; i < N; i++) { const u = i / N, r = 2.6 * Math.pow(1 - u, .9) + .12, hh = 2.1 - u * .5, g = new T.ConeGeometry(r, hh, 26, 3, true).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x) + 1e-4, e = 1 - (y + hh / 2) / hh, tish = Math.round(a / 6.28318 * 26) % 2 === 0 ? 1 : -1, j = 1 + .17 * tish * e + .05 * Math.sin(a * 5 + i * 3) * e; p.setXYZ(k, x * j, y - .42 * e * e - .16 * tish * e, z * j); const gc = C(0x0b3a26).lerp(C(0x1f7a4c), e * .8); if (e > .9 && tish > 0) gc.lerp(C(0xeaf2ff), .85); else if (e > .5 && Math.sin(a * 3 + i * 1.7) > .55) gc.lerp(C(0xdce8ff), .7); c.set([gc.r, gc.g, gc.b], k * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); g.translate(0, 1.9 + i * .94, 0); L.push(g); }
    const t = new T.CylinderGeometry(.28, .4, 1.6, 8, 3, true).toNonIndexed(), c = new Float32Array(t.attributes.position.count * 3).fill(.05); t.setAttribute('color', new T.BufferAttribute(c, 3)); t.translate(0, .6, 0); L.push(t); const g = mergeGeometries(L); g.computeVertexNormals(); return g; })();
  const archaM = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: 2, envMapIntensity: .5 });
  const bezat = (x, y, z, k, n) => { for (let i = 0; i < n; i++) { const u = (i + .5) / n, a = i * 2.39996, r = 2.45 * (1 - u) * k * 1.02 + .06; chiroq(x + Math.cos(a) * r, y + (1.2 + u * 8.6) * k, z + Math.sin(a) * r, RN[i % 6], .75 + k * .3); } chiroq(x, y + 10.5 * k, z, 0xffd25a, 2.4 + k * 1.6); };
  const KY = [];                               // uchish yo'li past nuqtalari (daraxt qo'yilmaydi)
  const yerY = (x, z) => { const r = Math.hypot(x, z), k = ss((r - 85) / 130); return k * (10 + 16 * Math.sin(x * .021 + 1) * Math.cos(z * .017) + 9 * Math.sin(x * .05 + z * .043)); };
  const daraxtlar = () => { const J = []; let n = 0; while (J.length < 210 && n++ < 6000) { const a = rnd() * 6.283, r = 36 + Math.pow(rnd(), .8) * 170, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z - 31) < 9 || (Math.abs(x) < 30 && z > -13 && z < 40) || (x < -22 && x > -48 && z > -4 && z < 45)) continue; if (z > 36 && z < 140 && Math.abs(x) < 27 * Math.max(.25, (95 - z) / 95) + 7) continue; if (KY.some(p => p.y < 17 && Math.hypot(p.x - x, p.z - z) < 7.5)) continue; if (J.some(q => Math.hypot(q[0] - x, q[1] - z) < 4)) continue; J.push([x, z, rr(.75, 1.7)]); }
    const im = new T.InstancedMesh(archaG, archaM, J.length + 2), m = new T.Matrix4(), q = new T.Quaternion(); J.push([-25.5, 8, 1.75], [25.5, 8, 1.75]); J.forEach(([x, z, k], i) => { const y = yerY(x, z) - .1; q.setFromAxisAngle(V(0, 1, 0), rnd() * 6); m.compose(V(x, y, z), q, V(k, k * rr(1, 1.15), k)); if (i >= J.length - 2) { m.compose(V(x, y, z), q, V(k, k, k)); bezat(x, y, z, k, 190); } else if (Math.hypot(x, z) < 92 && i % 2 === 0) bezat(x, y, z, k, 34); im.setMatrixAt(i, m); }); im.frustumCulled = false; S.add(im); };

  /* ---- chiroq ustunlari, sovg'alar, qorbobocha ---- */
  for (const [x, z] of [[-46, 23], [-16, 40], [4, 40], [24, 40], [46, 23], [-66, 40], [66, 40]]) { const g = new T.Mesh(new T.CylinderGeometry(.1, .17, 7, 8), new T.MeshStandardMaterial({ color: 0x1b2440, metalness: .8, roughness: .35 })); g.position.set(x, 3.5, z); S.add(g); const b = new T.Mesh(new T.SphereGeometry(.5, 14, 10), new T.MeshBasicMaterial({ color: C(0xffd9a0).multiplyScalar(2.2) })); b.position.set(x, 7.3, z); S.add(b); chiroq(x, 7.3, z, 0xffc27a, 5); dog(0xffa850, x, z, 17, .42); }
  { const G = new T.BoxGeometry(1, 1, 1), M = [0xc4212a, 0x157a4c, 0x2456c8, 0xe0a030, 0xe8e8f4].map(c => new T.MeshStandardMaterial({ color: c, roughness: .35, metalness: .15 })), t = new T.MeshStandardMaterial({ color: 0xffc860, metalness: 1, roughness: .25 });
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) { const a = rr(0, 6.28), r = rr(3.4, 6), s = rr(.9, 1.9), h = s * rr(.6, 1.1), g = new T.Group(), k = i % 5; if (sx > 0 && Math.hypot(25.5 + Math.cos(a) * r - SQ.x, 9.5 + Math.sin(a) * r * .8 - SQ.z) < 6) continue; const b = new T.Mesh(G, M[k]); b.scale.set(s, h, s); const l1 = new T.Mesh(G, k === 3 ? M[0] : t), l2 = l1.clone(); l1.scale.set(s * 1.03, h * 1.03, s * .2); l2.scale.set(s * .2, h * 1.03, s * 1.03); g.add(b, l1, l2); for (const e of [-1, 1]) { const f = new T.Mesh(new T.TorusGeometry(s * .17, s * .055, 6, 14), l1.material); f.position.set(e * s * .15, h / 2 + s * .12, 0); f.rotation.z = e * .5; g.add(f); } g.position.set(sx * 25.5 + Math.cos(a) * r, h / 2, 8 + Math.sin(a) * r * .8 + 1.5); g.rotation.y = rnd() * 3; S.add(g); }
    const w = qorM, qora = new T.MeshStandardMaterial({ color: 0x0c0c12, roughness: .5 }), sab = new T.MeshStandardMaterial({ color: 0xff7a1a, roughness: .5 }); for (const [x, z, k, r] of [[-15, 9.5, 1.25, .25], [-20.5, 13.5, .95, .4]]) { const g = new T.Group(), s = (ra, y, m = w) => { const q = new T.Mesh(new T.SphereGeometry(ra, 22, 16), m); q.position.y = y; g.add(q); return q; }; s(1.35, 1.1); s(1, 2.9); s(.72, 4.25); for (const e of [-1, 1]) { const o = s(.09, 4.4, qora); o.position.x = e * .25; o.position.z = .66; } for (let i = 0; i < 3; i++) { const o = s(.1, 3.4 - i * .42, qora); o.position.z = .9 + i * .06; } const n = new T.Mesh(new T.ConeGeometry(.11, .8, 8), sab); n.rotation.x = 1.571; n.position.set(0, 4.22, 1); g.add(n); const sh = new T.Mesh(new T.TorusGeometry(.66, .17, 8, 22), M[0]); sh.rotation.x = 1.571; sh.position.y = 3.72; g.add(sh); const q1 = new T.Mesh(new T.CylinderGeometry(.85, .85, .09, 20), qora), q2 = new T.Mesh(new T.CylinderGeometry(.52, .56, .85, 20), qora); q1.position.y = 4.82; q2.position.y = 5.25; g.add(q1, q2); g.position.set(x, 0, z); g.rotation.y = r; g.scale.setScalar(k); S.add(g); } }

  /* ---- katta sovg'a qutisi: bosilsa ochiladi ---- */
  const sovga = new T.Group(), qopqoq = new T.Group(); let ochT = -1; const nurQ = new T.Sprite(new T.SpriteMaterial({ map: nurT, color: 0xffc85a, transparent: true, opacity: 0, blending: 2, depthWrite: false, fog: false }));
  { const q = new T.MeshStandardMaterial({ color: 0xc8141e, roughness: .3, metalness: .15, emissive: 0x5a0508, emissiveIntensity: .7, side: 2 }), q2 = new T.MeshStandardMaterial({ color: 0xe0222c, roughness: .28, metalness: .15, emissive: 0x6a080c, emissiveIntensity: .7 }), o = new T.MeshStandardMaterial({ color: 0xffc850, roughness: .2, metalness: .95, emissive: 0xb86a08, emissiveIntensity: .8, envMapIntensity: 2.4 }), B = (w, h, d, m, y, g, x = 0, z = 0) => { const e = new T.Mesh(new T.BoxGeometry(w, h, d), m); e.position.set(x, y, z); g.add(e); };
    for (const e of [-1, 1]) { B(6, 4.8, .25, q, 2.4, sovga, 0, e * 2.9); B(.25, 4.8, 6, q, 2.4, sovga, e * 2.9); B(1.15, 4.85, .3, o, 2.4, sovga, 0, e * 2.95); B(.3, 4.85, 1.15, o, 2.4, sovga, e * 2.95); }
    B(5.7, .2, 5.7, q, .1, sovga); B(6.6, 1.15, 6.6, q2, .55, qopqoq); B(1.2, 1.2, 6.7, o, .56, qopqoq); B(6.7, 1.2, 1.2, o, .56, qopqoq);
    for (const [e, z] of [[-1, .55], [1, .55], [-1, -.7], [1, -.7]]) { const h = new T.Mesh(new T.TorusGeometry(1.05, .3, 10, 26), o); h.scale.set(1.25, .85, 1.5); h.position.set(e * 1.2, 1.85, z * .6); h.rotation.set(0, z * e, e * .5); qopqoq.add(h); } const t = new T.Mesh(new T.SphereGeometry(.55, 16, 12), o); t.position.y = 1.5; qopqoq.add(t);
    qopqoq.position.y = 4.7; nurQ.position.y = 5; nurQ.scale.setScalar(20); sovga.add(qopqoq, nurQ); sovga.position.copy(SQ); sovga.rotation.y = -.32; S.add(sovga); dog(0xffb040, SQ.x, SQ.z, 20, .8); }

  /* ---- ekran (rasmdagi kabi yo'l bo'yidagi tablo) ---- */
  const ekC = document.createElement('canvas'); ekC.width = 640; ekC.height = 288; const ekT = new T.CanvasTexture(ekC); ekT.colorSpace = T.SRGBColorSpace;
  const ekran = new T.Group(); { const k = new T.MeshStandardMaterial({ color: 0x10151f, roughness: .4, metalness: .6 }); const a = new T.Mesh(new T.BoxGeometry(16.4, 7.9, 1.2), k); a.position.y = 11.4; const b = new T.Mesh(new T.BoxGeometry(5, 7.6, .9), k); b.position.y = 3.8; const s = new T.Mesh(new T.PlaneGeometry(15.6, 7.02), new T.MeshBasicMaterial({ map: ekT, color: C(0xffffff).multiplyScalar(1.25) })); s.position.set(0, 11.4, .62); ekran.add(a, b, s); ekran.position.set(-37, 0, 9); ekran.rotation.y = .32; S.add(ekran); dog(0xff9a50, -34, 17, 26, .45); }
  let ism = '';
  function ekranChiz(t) { const x = ekC.getContext('2d'), g = x.createLinearGradient(0, 0, 640, 288); g.addColorStop(0, '#12061f'); g.addColorStop(1, '#3a0716'); x.fillStyle = g; x.fillRect(0, 0, 640, 288); x.textAlign = 'center'; x.textBaseline = 'middle'; const yoz = (s, y, f, c) => { let k = f; do { x.font = `700 ${k}px Philosopher,Georgia,serif`; k -= 4; } while (x.measureText(s).width > 590 && k > 20); x.fillStyle = c; x.shadowColor = c; x.shadowBlur = 16; x.fillText(s, 320, y); x.shadowBlur = 0; }; if (ism) { yoz(ism, 98, 112, '#ffd76e'); yoz(opt.sen && opt.sen() ? 'Yangi yiling bilan!' : 'Yangi yilingiz bilan!', 206, 56, '#fff3e0'); } else { yoz('2027', 98, 128, '#ffd76e'); yoz('Yangi yilingiz bilan!', 206, 56, '#fff3e0'); }
    x.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 640; i += 5) x.fillRect(i, 0, 1.4, 288); for (let i = 0; i < 288; i += 5) x.fillRect(0, i, 640, 1.4); ekT.needsUpdate = true; }

  /* ---- modellar ---- */
  const yuk = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), asos = opt.asos || '';
  let bajar = 0; const olma = f => yuk.loadAsync(asos + f).then(g => { opt.yuklash && opt.yuklash(++bajar / 2); return g.scene; });
  const [lg, sn] = await Promise.all([olma('logo.glb'), olma('santa.glb')]);
  const logo = new T.Group(); { const M = { harf: [0xffc46a, 1, .2], oltin: [0xffb95c, 1, .17], oltin2: [0xf0963c, 1, .25], kok: [0x101a78, .75, .2], kok_ichi: [0x0a1160, .6, .3], matn: [0xffd9a0, 1, .3] }; lg.traverse(o => { if (o.isMesh) { const k = (o.material.name || '').replace('.001', ''), m = M[k] || M.oltin; o.material = new T.MeshStandardMaterial({ color: m[0], metalness: m[1], roughness: m[2], envMapIntensity: 2.3, side: 2, emissive: k === 'matn' ? 0xffb050 : k.startsWith('kok') ? 0x0a1470 : 0x5a2c00, emissiveIntensity: k === 'matn' ? .8 : .38 }); } });
    logo.add(lg);
    const N = 760, gg = new T.ConeGeometry(.075, 1.05, 4), im = new T.InstancedMesh(gg, new T.MeshStandardMaterial({ color: 0x1c6a44, roughness: .75, emissive: 0x06281a }), N), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), cc = C(0); for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = 1 + rr(-.05, .06), x = Math.cos(a) * 4.75 * r, y = -.55 + Math.sin(a) * 5.35 * r; e.set(rr(-.9, .9), rr(-.9, .9), a - 1.571 + (rnd() < .5 ? 1 : -1) * rr(.5, 1.5)); q.setFromEuler(e); m.compose(V(x, y, -1.15 + rr(-.3, .3)), q, V(1, rr(.7, 1.25), 1)); im.setMatrixAt(i, m); im.setColorAt(i, cc.set(rnd() < .22 ? 0xcfe4ff : 0x2f9a62)); } logo.add(im);
    const sg = new T.SphereGeometry(1, 22, 16), sm = [0xd01822, 0xffb540, 0x2350d8, 0xe8ecff].map(c => new T.MeshStandardMaterial({ color: c, metalness: .85, roughness: .16, envMapIntensity: 2.2, emissive: c, emissiveIntensity: .12 })); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + .1, b = new T.Mesh(sg, sm[i % 4]); b.scale.setScalar(i % 3 ? .27 : .38); b.position.set(Math.cos(a) * 4.75, -.55 + Math.sin(a) * 5.35, -.65 + (i % 2) * .2); logo.add(b); }
    const yl = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * .6283 + 1.571, r = i % 2 ? .42 : 1.05; yl[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const yg = new T.ExtrudeGeometry(yl, { depth: .12, bevelEnabled: true, bevelThickness: .22, bevelSize: .16, bevelSegments: 1 }), ym = new T.MeshStandardMaterial({ color: 0xffd060, metalness: .9, roughness: .22, emissive: 0xffa020, emissiveIntensity: .75 }); const y1 = new T.Mesh(yg, ym); y1.position.set(0, 5.6, -.8); logo.add(y1); logo.userData.y = y1; for (const [x, y, s] of [[-4.6, 3.1, .5], [4.6, 3.1, .5]]) { const z = new T.Mesh(yg, ym); z.scale.setScalar(s); z.position.set(x, y, -.6); logo.add(z); }
    logo.position.set(0, 47, -2); logo.scale.setScalar(2.55); S.add(logo); }
  /* logotip gulchambari chiroqlari — logo bilan birga tebranadi */
  const nuqtaM = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: 2, uniforms: { t: U.t, pr: U.pr }, vertexShader: 'attribute vec3 rang;attribute vec2 sz;uniform float t,pr;varying vec3 c;varying float a;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float k=.55+.45*sin(t*2.6+sz.y*1.7+floor(sz.y*3.)*2.);c=rang*(.65+k*1.1);a=.45+.55*k;float d=-m.z;gl_PointSize=clamp(sz.x*(.8+.35*k)*pr*620./d,1.3*pr,120.*pr);a*=smoothstep(1.,5.,d);gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec3 c;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float k=(exp(-r*r*7.)*.9+exp(-r*r*46.)*2.2)*(1.-r*r);gl_FragColor=vec4(c*k*a,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const nuqtalar = (P, K, Z) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('rang', new T.Float32BufferAttribute(K, 3)); g.setAttribute('sz', new T.Float32BufferAttribute(Z, 2)); const p = new T.Points(g, nuqtaM); p.frustumCulled = false; return p; };
  { const a = [], b = [], c = []; for (let i = 0; i < 90; i++) { const u = i / 90 * 6.283, k = C(RN[i % 6]); a.push(Math.cos(u) * (4.75 + rr(-.2, .2)), -.55 + Math.sin(u) * (5.35 + rr(-.2, .2)), -.45); b.push(k.r, k.g, k.b); c.push(1.05, rnd() * 6); } logo.add(nuqtalar(a, b, c)); }

  /* ---- Qorbobo ---- */
  const harfM = new T.MeshStandardMaterial({ color: 0x06127a, emissive: 0x0b2dff, emissiveIntensity: .95, roughness: .3, metalness: .2 });
  for (const [soz, X, Y, k, z] of [['GURLAN', [455, 512, 575, 640, 708, 783], [569, 566, 564, 561, 559, 556], 3.5, 1.15], ['TUMANI', [588, 641, 700, 758, 822, 874], [621, 621, 621, 621, 621, 621], 2.35, 2.32]]) X.forEach((x, i) => { const o = sn.getObjectByName(soz + i); o.traverse(q => { if (q.isMesh) q.material = harfM; }); o.position.set(px(x), py(Y[i]), soz === 'GURLAN' && !i ? 2.2 : z); o.scale.setScalar(k); ramz.add(o); });
  const chana = new T.Group(), bugular = []; { const f = n => sn.getObjectByName(n); sn.traverse(o => { if (o.isMesh) { const n = o.material.name; o.material.envMapIntensity = n === 'tilla' || n === 'chana' ? 1.8 : 1; if (n === 'qizil') { o.material.emissive = C(0x5a0404); o.material.emissiveIntensity = .5; } if (n === 'oq' || n === 'teri') { o.material.emissive = o.material.color.clone(); o.material.emissiveIntensity = .13; } if (n === 'jun' || n === 'jun2' || n === 'shox') { o.material.emissive = o.material.color.clone(); o.material.emissiveIntensity = .28; } } });
    chana.add(f('chana')); const oy = ['ol1', 'ol2', 'or1', 'or2'].map(f), tana = f('bugu'); for (let i = 0; i < 4; i++) { const g = new T.Group(); g.add(tana.clone()); g.userData.o = oy.map(o => { const c = o.clone(); g.add(c); return c; }); g.position.set(5 + (i >> 1) * 3.6, .1, i % 2 ? .95 : -.95); g.userData.f = i * 1.3; chana.add(g); bugular.push(g); }
    const rm = new T.MeshStandardMaterial({ color: 0x8a1a10, roughness: .5, emissive: 0x3a0800 }); for (const z of [-1, 1]) { const c = new T.CatmullRomCurve3([V(1.05, 2.05, z * .36), V(2.8, 1.75, z * .7), V(5.6, 1.75, z * .6), V(9.2, 1.7, z * .6)]); chana.add(new T.Mesh(new T.TubeGeometry(c, 20, .028, 5), rm)); } chana.scale.setScalar(1.5); S.add(chana); }
  const chB = -2.03, chW = .3, chP = (t, o = V(0, 0, 0)) => { const a = chB + (t - 12) * chW; return o.set(46 * Math.cos(a), 27 + 3.2 * Math.sin(a * 2 + 1), 36 * Math.sin(a)); };
  const chL = pl(0xffe2b8, 34, 0, 0, 0, 26);

  /* ---- uchish yo'li ---- */
  const LG = logo.position; let K = [], TUG = 24.5, son = {};
  const cho = (t, f, y, u) => { const p = chP(t), q = chP(t + .05).sub(p).normalize(), yon = V(p.x, 0, p.z).normalize(); return p.clone().addScaledVector(q, f).addScaledVector(yon, y).add(V(0, u, 0)); };
  function yol() { const a = cam.aspect, tg = Math.tan(29 * Math.PI / 180), keng = a > 1.05, d = keng ? Math.max(84, 50 / (tg * a)) : Math.max(80 / (1 - (opt.past ? opt.past() : .35)) / 2 / tg, 25 / (tg * a)), cy = keng ? 36 : 83 - d * tg, dx = keng ? -d * tg * a * .36 : 0; son = { p: V(dx, keng ? 15 : 13, d), l: V(dx, cy, 0), d };
    K = [[0, V(0, 46, 178), V(0, keng ? 22 : 10, 0)], [1.7, V(-3, 34, 146), V(0, 18, 0)], [3.5, V(-12, 8.5, 96), V(-6, 11, 0)], [5.2, V(-29, 9.8, 39), V(-37, 11.4, 9)], [6.5, V(-9, 9.5, 41), V(4, 12, 0)], [7.6, V(13.6, 12, 25), V(15.4, 13, 0)], [8.35, V(15.5, 13, 9), V(15.5, 13.6, -12)], [9, V(15.4, 13.6, -6), V(12, 17, -34)], [10, V(9, 19, -19), chP(10)], [11.2, V(3, 24, -20), chP(11.2)], [12.6, cho(12.6, 8, -13, 1), cho(12.6, 4.4, 0, 1.4)], [14.1, cho(14.1, -5, -11, 3.5), cho(14.1, 5, 0, 1.4)], [16, V(34, 44, -4), V(3, 46, -2)], [17.6, V(25, 49, 24), V(1, 48, -1)], [19.4, V(-11, 51, 31), V(-.6, 48, 0)], [21.4, V(-20, 36, 58), V(0, 31, 0)], [TUG, son.p, son.l]]; }
  const herm = (n, t, o) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], e = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], u = cl((t - b[0]) / h), u2 = u * u, u3 = u2 * u; const tn = (p, q, r) => p === q || q === r ? 0 : 1; for (const k of ['x', 'y', 'z']) { const m0 = tn(a, b, c) ? (c[n][k] - a[n][k]) / (c[0] - a[0]) * h : 0, m1 = tn(b, c, e) ? (e[n][k] - b[n][k]) / (e[0] - b[0]) * h : 0; o[k] = (2 * u3 - 3 * u2 + 1) * b[n][k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[n][k] + (u3 - u2) * m1; } return o; };

  /* ---- salyut: butun hisob videokartada ---- */
  const FN = opt.kuchsiz ? 9000 : 15000, fg = new T.BufferGeometry(), fa = {}; for (const [n, k] of [['position', 3], ['tez', 3], ['rang', 3], ['vaqt', 3]]) { fa[n] = new T.BufferAttribute(new Float32Array(FN * k), k); fa[n].setUsage(T.DynamicDrawUsage); fg.setAttribute(n, fa[n]); } fa.vaqt.array.fill(-99);
  const fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: 2, uniforms: { t: U.t, pr: U.pr }, vertexShader: `attribute vec3 tez,rang,vaqt;uniform float t,pr;varying vec3 c;void main(){float a=t-vaqt.x,L=vaqt.y;bool yo=vaqt.z<0.;float k=yo?3.6:1.7;vec3 p=position+tez*(1.-exp(-k*a))/k;float al;
if(yo){float f=max(0.,a-L*.66);p.y-=4.6*f*f;p.x+=sin(position.x*9.+tez.x*7.+f*3.)*f*1.2;al=smoothstep(0.,.12,a)*(1.-smoothstep(L*.7,L,a))*(.75+.25*sin(t*8.+tez.x*31.));}else{p.y-=2.6*a*a;al=pow(max(0.,1.-a/L),1.3)*(a>L*.55?.55+.45*sin(t*38.+tez.x*51.):1.);}
if(a<0.||a>L){gl_Position=vec4(0,0,9,1);gl_PointSize=0.;return;}c=rang*al;vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(abs(vaqt.z)*pr*620./-m.z,1.6*pr,46.*pr);gl_Position=projectionMatrix*m;}`, fragmentShader: `varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(c*(exp(-r*r*7.)*.9+exp(-r*r*40.)*1.6)*(1.-r),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const fp = new T.Points(fg, fm); fp.frustumCulled = false; S.add(fp); let fi = 0;
  const FR = [[0xffc34d, 0xfff0c0], [0xff3d4a, 0xffb090], [0x35d8ff, 0xd8f8ff], [0x9a5cff, 0xff8ae0], [0x48ff9a, 0xf4ffb0], [0xff7a2a, 0xffe07a]].map(q => q.map(C));
  function zarra(x, y, z, a, b, c, k, r, L, s, boshl = 0) { const i = fi; fi = (fi + 1) % FN; fa.position.setXYZ(i, x, y, z); fa.tez.setXYZ(i, a, b, c); fa.rang.setXYZ(i, k.r * r, k.g * r, k.b * r); fa.vaqt.setXYZ(i, U.t.value + boshl, L, s); }
  const yangila = () => { for (const n in fa) fa[n].needsUpdate = true; };
  function portla(p, kuch = 1, n = 210) { const [a, b] = FR[Math.random() * FR.length | 0], tur = Math.random(); for (let i = 0; i < n; i++) { const u = Math.random() * 6.283, w = Math.acos(2 * Math.random() - 1), hal = tur < .3 && i < n * .35; let s = (hal ? 31 : 21 * (tur > .62 ? 1 : Math.cbrt(Math.random() * .7 + .3))) * kuch, x = Math.sin(w) * Math.cos(u), y = Math.cos(w), z = Math.sin(w) * Math.sin(u); if (hal) { x = Math.cos(u); y = Math.sin(u) * .35; z = Math.sin(u) * .93; } zarra(p.x, p.y, p.z, x * s, y * s, z * s, i % 4 ? a : b, 1.5, 1.7 + Math.random() * .9, .95 * kuch + .25); } yangila(); U.chaq.value = Math.min(1.4, U.chaq.value + .5 * kuch); chaqR.copy(a); opt.tovush && opt.tovush(.12 + .1 * kuch); }
  const chaqR = C(0xffffff), raketa = []; function uchir(p, kuch, fn) { raketa.push({ p, x: p.x + (Math.random() - .5) * 8, t: 0, d: .95, fn: fn || (() => portla(p, kuch)) }); }
  function yozuv(m, y, eni) { const w = 620, h = 200, c = kanvas(w, h, (x) => { let f = 170; x.textAlign = 'center'; x.textBaseline = 'middle'; do { x.font = `700 ${f}px Philosopher,Georgia,serif`; f -= 4; } while (x.measureText(m).width > w * .97); x.fillStyle = '#fff'; x.fillText(m, w / 2, h / 2); }), d = c.getContext('2d').getImageData(0, 0, w, h).data; let s = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) s++; const q = Math.max(2, Math.sqrt(s / 1500)), k = eni / w, P = V(0, y, -14), a = FR[m === '2027' ? 2 : 0]; for (let j = 0; j < h; j += q) for (let i = 0; i < w; i += q) if (d[((j | 0) * w + (i | 0)) * 4 + 3] > 128) { const X = (i - w / 2 + (Math.random() - .5) * q) * k, Y = (h / 2 - j + (Math.random() - .5) * q) * k; zarra(P.x, P.y, P.z, X * 3.6, Y * 3.6, (Math.random() - .5) * 2, a[Math.random() < .3 ? 1 : 0], 2.6, 5.6 + Math.random() * .8, -(q * k * 2.3)); } yangila(); U.chaq.value = 1.2; chaqR.copy(a[0]); opt.tovush && opt.tovush(.32); }

  /* ---- qor va bulut ---- */
  const QN = opt.kuchsiz ? 900 : 1700, qg = new T.BufferGeometry(); { const a = new Float32Array(QN * 3); for (let i = 0; i < a.length; i++) a[i] = rnd(); qg.setAttribute('position', new T.BufferAttribute(a, 3)); }
  const qor = new T.Points(qg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, pr: U.pr, k: { value: V(0, 0, 0) } }, vertexShader: 'uniform float t,pr;uniform vec3 k;varying float a;void main(){vec3 B=vec3(64.,46.,64.),s=position;vec3 p=s*B+vec3(sin(t*.6+s.y*30.)*1.4,-t*(1.6+s.x*2.),cos(t*.5+s.x*40.)*1.2);p=mod(p-k+B*.5,B)-B*.5+k;vec4 m=viewMatrix*vec4(p,1.);float d=-m.z;gl_PointSize=clamp((.12+s.z*.13)*pr*620./d,1.*pr,20.*pr);a=smoothstep(.8,3.,d)*smoothstep(34.,18.,d)*.8;if(p.y<.1)a=0.;gl_Position=projectionMatrix*m;}', fragmentShader: `varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.88,.94,1.),smoothstep(1.,.1,r)*a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); qor.frustumCulled = false; S.add(qor);
  const bulut = []; for (let i = 0; i < 26; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: nurT, color: 0x7f9be0, transparent: true, opacity: .16, depthWrite: false, fog: false })); m.position.set(rr(-52, 52), rr(22, 42) + (i % 3) * 5, rr(100, 160)); m.scale.setScalar(rr(26, 52)); S.add(m); bulut.push(m); }
  /* chana izi */
  const IZ = 260, iz = []; for (let i = 0; i < IZ; i++) iz.push([i / IZ * 5.2, rr(-.9, .9), rr(-.8, .6), rr(-.9, .9)]);
  const izG = nuqtalar(new Array(IZ * 3).fill(0), iz.flatMap(() => { const c = C(rnd() < .75 ? 0xffc24a : 0xfff0c8); return [c.r, c.g, c.b]; }), iz.flatMap(() => [rr(.35, 1.1), rnd() * 6.28])); S.add(izG);

  yolBosh(); function yolBosh() { cam.aspect = innerWidth / innerHeight; yol(); const o = V(0, 0, 0); for (let t = 1; t < 10; t += .12) KY.push(herm(1, t, o).clone()); }
  daraxtlar(); S.add(nuqtalar(LP, LC, LS));

  /* ---- yengillatish: bir xil materialli qo'zg'almas qismlar bitta chizishga yig'iladi ---- */
  const imzo = m => m.type + [m.color && m.color.getHex(), m.metalness, m.roughness, m.emissive && m.emissive.getHex(), m.side, m.envMapIntensity, m.map && m.map.id, m.alphaMap && m.alphaMap.id, m.transparent, m.opacity, m.type === 'ShaderMaterial' && m.id].join();
  function birlash(ildiz, tashla) { ildiz.updateMatrixWorld(true); const teskari = ildiz.matrixWorld.clone().invert(), G = new Map(), yur = o => { if (tashla.includes(o)) return; if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) { const k = imzo(o.material); G.has(k) || G.set(k, []); G.get(k).push(o); } o.children.forEach(yur); }; ildiz.children.forEach(yur);
    for (const L of G.values()) { if (L.length < 2) continue; const g = mergeGeometries(L.map(o => { const a = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), b = new T.BufferGeometry(), n = a.attributes.position.count; for (const k of ['position', 'normal']) { const q = a.attributes[k], f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i * 3] = q.getX(i); f[i * 3 + 1] = q.getY(i); f[i * 3 + 2] = q.getZ(i); } b.setAttribute(k, new T.BufferAttribute(f, 3)); } b.setAttribute('uv', new T.BufferAttribute(a.attributes.uv ? new Float32Array(a.attributes.uv.array) : new Float32Array(n * 2), 2)); return b.applyMatrix4(teskari.clone().multiply(o.matrixWorld)); })); const m = new T.Mesh(g, L[0].material); m.renderOrder = L[0].renderOrder; ildiz.add(m); L.forEach(o => o.parent.remove(o)); } }
  birlash(S, [sovga, osmon, logo, chana, ekran, ...tab]); birlash(sovga, [qopqoq, nurQ]); birlash(qopqoq, []); birlash(logo, [logo.userData.y]);

  /* ---- chizish ---- */
  const comp = new EffectComposer(R, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: opt.kuchsiz ? 0 : 4 })); comp.addPass(new RenderPass(S, cam)); const bl = new UnrealBloomPass(new T.Vector2(4, 4), .5, .5, .95); comp.addPass(bl); comp.addPass(new OutputPass());
  let DPR = Math.min(devicePixelRatio || 1, opt.kuchsiz ? 1.25 : 1.75);
  let daraja = opt.kuchsiz ? 1 : 0;   // 0 to'liq · 1 silliqlashsiz · 2 porlashsiz, to'g'ridan-to'g'ri chizish
  function pasay() { if (DPR > 1.3) DPR = Math.max(1.2, DPR * .8); else if (daraja < 1) { daraja = 1; for (const q of [comp.renderTarget1, comp.renderTarget2]) { q.samples = 0; q.dispose(); } } else if (daraja < 2) { daraja = 2; DPR = 1.15; qor.geometry.setDrawRange(0, 700); } else if (DPR > .7) DPR = Math.max(.7, DPR * .82); else return false; olcham(); return true; }
  const chizish = () => daraja < 2 ? comp.render() : R.render(S, cam);
  function olcham() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); R.setPixelRatio(DPR); R.setSize(w, h, false); comp.setPixelRatio(DPR); comp.setSize(w, h); U.pr.value = h * DPR / 780; yol(); }
  olcham(); addEventListener('resize', olcham);

  /* ---- holatlar: kut → uch → oxir ↔ erkin ---- */
  let hol = 'kut', yt = 0, vaqt = 0, sal = 0, nav = 0, roll = 0, eshF = 0; const P = V(0, 0, 0), L = V(0, 0, 0), P2 = V(0, 0, 0), qq = V(0, 0, 0), sm = new T.Quaternion(), sm2 = new T.Quaternion(), mm = new T.Matrix4();
  const er = { yaw: 0, pit: 0, v: 0, bos: false, dx: 0, dy: 0, tug: {} };
  const devor = p => Math.abs(p.z) < 4 && p.x > -20.5 && p.x < 20.5 && !(p.x > 14.1 && p.x < 16.9 && p.y > 9 && p.y < 18.2) && p.y < (p.x < -8 ? 31 : p.x < -1 ? 19 : p.x < 13 ? 17 : 21.5);
  function qadam(dt) {
    vaqt += dt; U.t.value = vaqt; yt += dt; const t = yt;
    osmon.position.copy(cam.position);
    /* chana */
    const ct = hol === 'kut' ? vaqt * .5 : t; chP(ct, qq); chP(ct + .06, P2); chana.position.copy(qq); mm.lookAt(P2, qq, V(0, 1, 0)); chana.quaternion.setFromRotationMatrix(mm); chana.rotateY(-Math.PI / 2); chana.rotateX(.12); chana.translateY(-1.4 + .3 * Math.sin(vaqt * 2.2));
    bugular.forEach(g => { const f = vaqt * 8.5 + g.userData.f; g.position.y = .1 + .16 * Math.sin(f); g.rotation.z = .07 * Math.sin(f + .6); g.userData.o.forEach((o, i) => { o.rotation.z = i < 2 ? .35 + .75 * Math.sin(f + i * .5) : -.25 + .7 * Math.sin(f + 2.4 + i * .5); }); });
    chL.position.copy(qq).add(V(0, 4, 0)); chL.position.addScaledVector(V(qq.x, 0, qq.z).normalize(), 5);
    { const a = izG.geometry.attributes.position; for (let i = 0; i < IZ; i++) { const z = iz[i], ag = z[0]; chP(ct - .25 - ag * .62, P2); a.setXYZ(i, P2.x + z[1] * (1 + ag * .5), P2.y + z[2] * (1 + ag * .4) - ag * ag * .16, P2.z + z[3] * (1 + ag * .5)); } a.needsUpdate = true; }
    logo.rotation.y = .16 * Math.sin(vaqt * .5); logo.position.y = 47 + .5 * Math.sin(vaqt * .8); logo.userData.y.rotation.y = vaqt * 1.1;
    /* quti */
    { const w = ochT < 0 ? 0 : vaqt - ochT, k = ss(w / .9), sil = ochT < 0 && hol !== 'uch' ? Math.max(0, Math.sin(vaqt * 1.9)) ** 8 : 0; qopqoq.position.set(4.6 * k, 4.7 + 9 * Math.sin(k * 1.9) * k + sil * .35, -3.5 * k); qopqoq.rotation.set(-1.2 * k, 0, -1.5 * k + sil * .05 * Math.sin(vaqt * 40)); nurQ.material.opacity = ochT < 0 ? .1 + .25 * sil : .95 * ss(w / .4); nurQ.position.y = 5 + 2 * k; if (ochT >= 0 && w < 2.6) { for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 7; zarra(SQ.x, 5, SQ.z, Math.cos(a) * v, 13 + Math.random() * 17, Math.sin(a) * v, FR[Math.random() < .6 ? 0 : Math.random() * 6 | 0][i % 2], 1.4, 1.2 + Math.random(), .38); } yangila(); } }
    /* eshik */
    const eo = hol === 'uch' ? ss((t - 6.7) / 1.1) : hol === 'kut' ? 0 : 1; tab.forEach(h => h.rotation.y = -h.userData.k * -1.95 * eo * -1); if (hol === 'uch' && t > 7 && !eshF) { eshF = 1; for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 7; zarra(15.5, 13, .8, Math.cos(a) * s, Math.sin(a) * s * 1.6, 1 + Math.random() * 5, FR[0][i % 2], 1.2, 1.2 + Math.random(), .35); } yangila(); opt.jaring && opt.jaring(); }
    ichki.intensity = 80 + 25 * Math.sin(vaqt * 1.3);
    /* kamera */
    if (hol === 'kut') { P.copy(K[0][1]); L.copy(K[0][2]); P.x += 3 * Math.sin(vaqt * .22); P.y += 1.2 * Math.sin(vaqt * .31); cam.position.copy(P); cam.up.set(0, 1, 0); cam.lookAt(L); cam.fov = 58; }
    else if (hol === 'uch') {
      herm(1, t, P); herm(2, t, L); P.y += .16 * Math.sin(t * 5.4) * ss(t) * ss((TUG - t) / 3); cam.position.copy(P); cam.up.set(0, 1, 0); cam.lookAt(L);
      cam.getWorldDirection(qq); herm(1, t + .3, P2).sub(P).normalize(); const yn = qq.x * P2.z - qq.z * P2.x; herm(2, t + .35, P2).sub(herm(1, t + .35, V(0, 0, 0))).normalize(); const bur = qq.x * P2.z - qq.z * P2.x; roll += (cl(-bur * 1.5 - yn * .12, -.5, .5) * ss((TUG - t) / 2.5) - roll) * Math.min(1, dt * 3.2); cam.rotateZ(roll); cam.fov = 58 + 10 * ss(t / 1.5) * ss((TUG - t) / 3.5); if (t >= TUG) { hol = 'oxir'; roll = 0; opt.tugadi && opt.tugadi(); }
    } else if (hol === 'quti') { const u = ss((vaqt - ochT) / 1.2), k = cam.aspect > 1.05 ? 1 : 1.35; P.set(SQ.x - 3 * k, 10, SQ.z + 21 * k); L.set(SQ.x, cam.aspect > 1.05 ? -1 : -4.5, SQ.z); cam.position.lerpVectors(er.p0, P, u); mm.lookAt(P, L, V(0, 1, 0)); sm.setFromRotationMatrix(mm); cam.quaternion.slerpQuaternions(er.q0, sm, u);
    } else if (hol === 'oxir') { const w = t - TUG, k = ss(w / 4); P.copy(son.p); L.copy(son.l); P.x += 4.5 * Math.sin(w * .16) * k; P.y += 1.4 * Math.sin(w * .23) * k; if (er.qayt > 0) { er.qayt = Math.max(0, er.qayt - dt / 1.8); const u = ss(1 - er.qayt); cam.position.lerpVectors(er.p0, P, u); mm.lookAt(P, L, V(0, 1, 0)); sm.setFromRotationMatrix(mm); cam.quaternion.slerpQuaternions(er.q0, sm, u); } else { cam.position.copy(P); cam.up.set(0, 1, 0); cam.lookAt(L); } cam.fov += (58 - cam.fov) * Math.min(1, dt * 3); }
    else { const T_ = er.tug, tx = (T_.ArrowRight || T_.KeyD ? 1 : 0) - (T_.ArrowLeft || T_.KeyA ? 1 : 0), ty = (T_.ArrowUp || T_.KeyW ? 1 : 0) - (T_.ArrowDown || T_.KeyS ? 1 : 0), b = er.bos || tx || ty || T_.Space, ux = tx || er.dx, uy = ty || er.dy; const kk = er.k || 1; er.v += ((b ? 19 : 2.2) * kk - er.v) * Math.min(1, dt * (b ? 1.7 : 1.1)); er.sx = (er.sx || 0) + ((b ? ux : 0) - (er.sx || 0)) * Math.min(1, dt * 4.5); er.sy = (er.sy || 0) + ((b ? uy : 0) - (er.sy || 0)) * Math.min(1, dt * 4.5); er.yaw -= er.sx * (1.2 + .25 * kk) * dt; er.pit = cl(er.pit + er.sy * (.85 + .2 * kk) * dt, -1.05, 1.05); er.pit *= 1 - dt * .12;
      qq.set(-Math.sin(er.yaw) * Math.cos(er.pit), Math.sin(er.pit), -Math.cos(er.yaw) * Math.cos(er.pit)); P.copy(cam.position).addScaledVector(qq, er.v * dt); const r = Math.hypot(P.x, P.z), RM = 135; if (r > RM) { P.x *= RM / r; P.z *= RM / r; er.yaw += dt * 1.1; } P.y = cl(P.y, Math.max(2.2, yerY(P.x, P.z) + 2.2), 82); if (devor(P)) { if (!devor(V(P.x, P.y, cam.position.z))) P.z = cam.position.z; else P.copy(cam.position); er.v *= .8; }
      cam.position.copy(P); cam.position.y += .02 * Math.sin(vaqt * 5) * er.v / 19; roll += (-er.sx * .5 - roll) * Math.min(1, dt * 4); cam.rotation.set(er.pit, er.yaw, roll, 'YXZ'); cam.fov += (58 + Math.min(27, er.v * .55) - cam.fov) * Math.min(1, dt * 3); }
    cam.updateProjectionMatrix(); qor.material.uniforms.k.value.copy(cam.position);
    bulut.forEach((b, i) => { b.material.opacity = .15 * ss((b.position.distanceTo(cam.position) - 5) / 20); });
    /* salyut jadvali */
    const kop = hol === 'oxir' || hol === 'erkin';
    if (hol !== 'kut') { sal -= dt; if (sal <= 0) { const yaq = hol === 'uch' && t < TUG - 3; sal = yaq ? .62 + Math.random() * .5 : .4 + Math.random() * .5; const eni = Math.min(75, son.d * .6 * Math.max(cam.aspect, .55)); uchir(V((Math.random() * 2 - 1) * (yaq ? 80 : eni), 44 + Math.random() * 40, -34 - Math.random() * 50), .75 + Math.random() * .55); }
      if (kop) { nav -= dt; if (nav <= 0) { nav = 9; const m = er.n++ % 2 === 0 && ism ? ism : '2027', keng = cam.aspect > 1.05, y = 74; er.y = y; if (!keng || hol === 'erkin') uchir(V(0, y, -14), 1, () => yozuv(m, y, 40)); else uchir(V(0, 74, -14), 1, () => yozuv(m, 74, 40)); } } }
    for (let i = raketa.length - 1; i >= 0; i--) { const r = raketa[i]; r.t += dt; const u = r.t / r.d; if (u >= 1) { r.fn(); raketa.splice(i, 1); continue; } const e = 1 - (1 - u) * (1 - u), y = r.p.y * e, x = r.x + (r.p.x - r.x) * e; for (let k = 0; k < 3; k++) zarra(x, y - k * .5, r.p.z, (Math.random() - .5) * 1.6, -4 - Math.random() * 4, (Math.random() - .5) * 1.6, FR[0][k % 2], 1, .5 + Math.random() * .3, .42); yangila(); }
    U.chaq.value *= Math.exp(-dt * 3.2); hemi.intensity = .5 + U.chaq.value * .9; hemi.color.set(0x5c7ee0).lerp(chaqR, cl(U.chaq.value * .45));
  }
  let ox = 0, dts = [], ishla = true, yarim = 0;
  function kadr(n) { if (!ishla) return; requestAnimationFrame(kadr); if (document.hidden) { ox = n; return; } const dt = Math.min((n - ox) / 1000 || .016, .06); if (ox) dts.push(n - ox); ox = n; const yig = dts.length; if (yig >= 40 || (yig >= 14 && dts[yig - 1] > 45 && dts[yig - 2] > 45)) { const q = dts.slice(2).sort((x, y) => x - y), o = q[q.length >> 1]; dts = []; if (o > 37 || (o > 24 && yarim++ < 2)) { if (!pasay() && o > 110 && hol === 'kut' && opt.uzildi) { ishla = false; return opt.uzildi(); } } } qadam(dt); chizish(); }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ishla = false; opt.uzildi && opt.uzildi(); }); cv.addEventListener('pointerdown', e => { er.ox = e.clientX; er.oy = e.clientY; er.tt = performance.now(); er.dx = er.dy = 0; if (hol === 'erkin') { er.bos = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} } });
  cv.addEventListener('pointermove', e => { if (!er.bos) return; const s = Math.min(innerWidth, innerHeight) * .24; er.dx = cl((e.clientX - er.ox) / s, -1.15, 1.15); er.dy = cl(-(e.clientY - er.oy) / s, -1.15, 1.15); });
  const qoy = e => { er.bos = false; er.dx = er.dy = 0; if ((hol === 'oxir' || hol === 'erkin') && performance.now() - er.tt < 300 && Math.hypot(e.clientX - er.ox, e.clientY - er.oy) < 14) { qq.set(SQ.x, 4.2, SQ.z); const m = Math.max(28, 5.2 / qq.distanceTo(cam.position) / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 2); qq.project(cam); if (qq.z < 1 && Math.hypot((qq.x + 1) / 2 * innerWidth - e.clientX, (1 - qq.y) / 2 * innerHeight - e.clientY) < m) { opt.quti && opt.quti(); return; } }
    if (hol !== 'kut' && hol !== 'quti' && performance.now() - er.tt < 240 && Math.hypot(e.clientX - er.ox, e.clientY - er.oy) < 12) { const d = V(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize(), p = cam.position.clone().addScaledVector(d, hol === 'erkin' ? 60 : son.d * 1.15); if (p.y > 8) portla(p, .8); } };
  cv.addEventListener('pointerup', qoy); cv.addEventListener('pointercancel', () => { er.bos = false; er.dx = er.dy = 0; });
  addEventListener('keydown', e => { if (hol === 'erkin') { er.tug[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); } }); addEventListener('keyup', e => { er.tug[e.code] = false; });
  const api = {
    ism(s) { ism = s; ekranChiz(); er.n = 0; }, uch() { hol = 'uch'; yt = 0; sal = 2.4; nav = .5; eshF = 0; er.n = 0; roll = 0; },
    ot() { if (hol === 'uch') { yt = TUG - .01; } }, erkin() { hol = 'erkin'; const e = new T.Euler().setFromQuaternion(cam.quaternion, 'YXZ'); er.yaw = e.y; er.pit = e.x; er.v = 6; er.qayt = 0; },
    qutiOch() { if (hol !== 'oxir' && hol !== 'erkin') return; er.p0 = cam.position.clone(); er.q0 = cam.quaternion.clone(); er.bos = false; er.qayt = 0; hol = 'quti'; ochT = vaqt; opt.jaring && opt.jaring(); }, qutiJoy() { qq.set(SQ.x, 9.6, SQ.z); const d = qq.distanceTo(cam.position); qq.project(cam); return { x: (qq.x + 1) / 2 * innerWidth, y: (1 - qq.y) / 2 * innerHeight, bor: qq.z < 1 && Math.abs(qq.x) < .97 && Math.abs(qq.y) < .97 && d < 210 }; },
    qayt() { if (hol !== 'erkin' && hol !== 'quti') return; ochT = -1; er.p0 = cam.position.clone(); er.q0 = cam.quaternion.clone(); er.qayt = 1; hol = 'oxir'; yt = TUG; er.bos = false; roll = 0; }, bayram() { for (let i = 0; i < 16; i++) setTimeout(() => uchir(V((Math.random() * 2 - 1) * 45, 40 + Math.random() * 45, -30 - Math.random() * 30), 1.2), i * 210); },
    qadam, chiz: chizish, pasay, get daraja() { return daraja; }, get hol() { return hol; }, olcham, get DPR() { return DPR; }, tezlik(k) { er.k = k; }, get tez() { return hol === 'erkin' ? Math.min(1.6, er.v / 19) : hol === 'uch' ? .75 : 0; }, get chanaga() { return cam.position.distanceTo(chana.position); }, sifat(d) { DPR = d; olcham(); }, kam: cam, info: R.info };
  if (document.fonts) await document.fonts.load('700 60px Philosopher', 'Aбo').catch(() => {}); api.ism('');
  R.compile(S, cam); if (!opt.qolda) requestAnimationFrame(kadr); return api;
}
