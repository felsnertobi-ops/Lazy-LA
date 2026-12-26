/* weather. One small piece of shader goes into every outdoor surface: snow lies on what faces up, rain makes it dark and wet.
   The four numbers live in one array that all materials share, so a change costs nothing. Indoors stays dry */
(function () {
'use strict';
const u = new Float32Array([0, 0, 0, 0]), WX = window.WX = { u, kind: 'clear', ov: 0, fog: 1 }, L = THREE.ShaderLib, H = THREE.ShaderChunk;
for (const k of ['physical', 'standard']) L[k].uniforms.uWx = { value: u };
const IN = 'bool wxIn(vec3 p){return p.x>-6.35&&p.x<6.35&&p.z>-3.65&&p.z<3.65&&p.y>7.&&p.y<10.8||p.x>-12.6&&p.x<7.1&&p.z>.15&&p.z<8.1&&p.y<3.15||p.x>-1.&&p.x<5.2&&p.z>-.6&&p.z<5.&&p.y>3.&&p.y<8.1;}';
H.normalmap_pars_fragment += `
#ifdef STANDARD
uniform vec4 uWx;float wxh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float wxn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wxh(i),wxh(i+vec2(1.,0.)),f.x),mix(wxh(i+vec2(0.,1.)),wxh(i+vec2(1.,1.)),f.x),f.y);}${IN}
#endif`;
H.normal_fragment_maps += `
#ifdef STANDARD
if(uWx.x+uWx.y>0.){vec3 wp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;if(!wxIn(wp)){vec3 wn=inverseTransformDirection(normal,viewMatrix);float n=wxn(wp.xz*.45)*.6+wxn(wp.xz*2.3)*.4;
if(uWx.x>0.){float up=smoothstep(.38,.78,wn.y+(n-.5)*.35)*(1.-min(1.,metalnessFactor*1.1))*smoothstep(0.,.3,uWx.x*1.3-n*.55);float k=wp.y<.5&&wp.y>.1?.72:.96;up*=k;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90)*(.93+.1*n),up);roughnessFactor=mix(roughnessFactor,.82,up);
#ifdef USE_EMISSIVEMAP
#endif
}
if(uWx.y>0.){float up=smoothstep(.2,.8,wn.y)*uWx.y,pud=smoothstep(.66,.76,wxn(wp.xz*.22)+.1*n)*(step(wp.y,.1)+step(.94,wp.y)*step(wp.y,1.06));diffuseColor.rgb*=mix(1.,.56-.2*pud,max(up,.45*uWx.y));roughnessFactor=mix(roughnessFactor,mix(.5,.24,pud),up);if(pud>.2&&wn.y>.6)normal=normalize(mix(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),pud*.8));}}}
#endif`;
const KIND = { clear: [0, 0, 0, 1], cloudy: [0, 0, 1, 1.6, .86], fog: [0, .25, 1, 9, .84], rain: [0, 1, 1, 3, .56], snow: [1, 0, 1, 3.6, .95] }; WX.KIND = KIND;
WX.set = k => { const q = KIND[k] || KIND.clear; WX.kind = KIND[k] ? k : 'clear'; u[0] = q[0]; u[1] = q[1]; WX.ov = q[2]; WX.fog = q[3]; WX.dk = q[4] || 1; if (WX.flakes) { WX.flakes.visible = k === 'snow'; WX.drops.visible = k === 'rain'; } };
/* flakes and drops live in a box that goes along with the eye */
WX.build = scene => { const B = 'const vec3 B=vec3(46.,24.,46.);', un = { t: { value: 0 }, c: { value: new THREE.Vector3() }, l: { value: 1 }, h: { value: 800 } }; WX.un = un; const rnd = Math.random, n = 9000, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = rnd() * 46; p[i * 3 + 1] = rnd() * 24; p[i * 3 + 2] = rnd() * 46; s[i] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); WX.flakes = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, vertexShader: `${B}${IN}attribute float s;uniform float t,h;uniform vec3 c;varying float a;void main(){vec3 q=position+vec3(sin(t*.7+s*40.)*.6+t*.7,-t*(.9+s*.7),cos(t*.6+s*60.)*.5+t*.25);q=mod(q-c,B)-B*.5+c;vec4 m=viewMatrix*vec4(q,1.);gl_Position=wxIn(q)||q.y<0.?vec4(2.,2.,2.,1.):projectionMatrix*m;float d=-m.z;gl_PointSize=clamp((.022+.026*s)*h/max(d,.4),1.2,16.);a=smoothstep(23.,12.,d)*smoothstep(.4,1.4,d);}`, fragmentShader: 'varying float a;uniform float l;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.93,.95,1.)*l,a*smoothstep(.5,.18,r)*.9);}' }));
  const m = 7000, q = new Float32Array(m * 6), e = new Float32Array(m * 2), z = new Float32Array(m * 2); for (let i = 0; i < m; i++) { const x = rnd() * 46, y = rnd() * 24, w = rnd() * 46, k = rnd(); q.set([x, y, w, x, y, w], i * 6); e.set([0, 1], i * 2); z.set([k, k], i * 2); } const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(q, 3)); g2.setAttribute('e', new THREE.BufferAttribute(e, 1)); g2.setAttribute('s', new THREE.BufferAttribute(z, 1));
  WX.drops = new THREE.LineSegments(g2, new THREE.ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, vertexShader: `${B}${IN}attribute float s,e;uniform float t;uniform vec3 c;varying float a;void main(){float v=8.5+s*2.5;vec3 q=position+vec3(t*1.1,-t*v,t*.4);q=mod(q-c,B)-B*.5+c;q+=vec3(-.05,.42,-.02)*e;vec4 m=viewMatrix*vec4(q,1.);gl_Position=wxIn(q)||q.y<0.?vec4(2.,2.,2.,1.):projectionMatrix*m;float d=-m.z;a=smoothstep(22.,9.,d)*smoothstep(.5,1.6,d)*(1.-e*.8);}`, fragmentShader: 'varying float a;uniform float l;void main(){gl_FragColor=vec4(vec3(.72,.78,.86)*l,a*.34);}' })); for (const o of [WX.flakes, WX.drops]) { o.frustumCulled = false; o.renderOrder = 8; o.visible = false; scene.add(o); } WX.set(WX.kind); };
WX.frame = (now, cam, light, h) => { if (!WX.un) return; WX.un.t.value = now / 1000 % 4000; WX.un.c.value.copy(cam); WX.un.l.value = light; WX.un.h.value = h; };
})();
