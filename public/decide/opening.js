// Sabathia WS 오프닝: 성운 NGC 5189 → 터치 → 로고 (2026-12-29 사용자 요청으로 PIN 입력을 없앰. 4자리 PIN 판은 커밋 8ca1f38 의 pin.js)
// 처음 시안: 아티팩트 'Sabathia 파티클 오프닝' https://claude.ai/artifact/G44GviHhRNxHUMKY6qKwbp (사용자가 고름)
// - 서버(src/lock.js lockedShell)가 <html data-lock="touch"> 를 붙여 ws.html 을 내준다. 표시가 없으면 이 파일은 아무것도 하지 않고 boot.js 가 돈다
// - 흐름: 별 하나에서 성운이 태어남 → 터치 → 입자가 휘감기며 가운데로 모여 도는 공이 됨 → 돌면서 컨택트맵 로고로 펴지고 정면에서 멈춤
//   → 작아지며 글자가 되고 성운색이 원래 Sabathia 색으로 식으며 WS 머리줄(#wsLogo) 자리에 내려앉음. 여는 도중 한 번 더 누르면 바로 WS
// - 사용자 결정: 튀는 움직임(바운스·흔들림·넘침) 금지, 성운 색은 오프닝에서만, 마지막 로고는 원래 색
// - 터치하면 POST /lock(step=touch)로 등록한 기기인지 확인하고 하루 쿠키를 받는다. 데이터(/api/*)는 그 뒤에 온다. ws.js 는 window.sabPin.ok 를 기다린다
// - 그림: 캔버스 하나에 프로그램 둘(사진 가스 한 장 + 입자 약 1만 6천 개). 위치 계산은 전부 정점 셰이더가 하고 CPU는 숫자 몇 개만 넘긴다. 느리면 해상도부터 낮춘다
// - 사진 ngc5189.webp: NASA, ESA, Hubble Heritage Team (STScI/AURA). 화면 왼쪽 위에 출처를 적는다
// - WebGL·사진이 없거나 동작 줄이기면 멈춘 로고를 보여 주고 터치하면 서서히 사라진다. 오류가 나면 /lock?plain=1 로 보내 오프닝 없이 연다
(function(){
const root=document.documentElement;
if(root.dataset.lock!=='touch')return;
const here=()=>location.pathname+location.search;
const bail=e=>{console.error(e);location.replace('/lock?plain=1&next='+encodeURIComponent(here()))};
let pass;window.sabPin={ok:new Promise(r=>pass=r)};
try{
const L=window.sabLogo,BASEURL=(document.currentScript&&document.currentScript.src)||location.href;
root.classList.add('sab-pin','sab-booting');      // sab-booting: glass.js 가 열린 뒤에 굴절을 계산하게
const theme=document.querySelector('meta[name="theme-color"]'),theme0=theme&&theme.content;if(theme)theme.content='#080707';
const st=document.createElement('style');st.textContent=`html.sab-pin,html.sab-pin body{overflow:hidden}
/* 열리는 동안 아래 WS는 가볍게: 뒤 흐림을 끄고 그림 움직임을 멈춘다. 머리줄 로고는 내려앉을 때까지 비워 둔다 */
html.sab-pin .sb-glass,html.sab-pin .sb-glass *{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
html.sab-pin #stage *{animation-play-state:paused!important}
html.sab-pin #wsLogo{visibility:hidden}
#sab-pin{position:fixed;inset:0;z-index:2147483000;overflow:hidden;color:#f1f0ec;letter-spacing:0;font:16px/1.45 "Inter Tight","Noto Sans KR",system-ui,sans-serif;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}
#sab-pin button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
#sab-pin h1{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#sab-pin .sky{position:absolute;inset:0;background:#080707;will-change:opacity}
#sab-pin .gl{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
#sab-pin .br{position:absolute;left:0;top:0;transform-origin:0 0;opacity:0;pointer-events:none;will-change:transform,opacity}
#sab-pin .br canvas{position:absolute;left:0;top:0;display:block}
#sab-pin .bf{-webkit-mask:linear-gradient(105deg,#000 36%,transparent 62%) 100% 0/300% 100% no-repeat;mask:linear-gradient(105deg,#000 36%,transparent 62%) 100% 0/300% 100% no-repeat}
#sab-pin .msg{position:absolute;left:0;right:0;margin:0;text-align:center;font-size:15px;color:rgba(255,255,255,.82);transition:opacity .3s,color .2s}
#sab-pin .hit{position:absolute;inset:0;width:100%;height:100%;touch-action:manipulation}
#sab-pin .hit:focus-visible{outline:2px solid rgba(255,255,255,.5);outline-offset:-8px}
#sab-pin .msg{opacity:0;pointer-events:none}#sab-pin.in .msg{opacity:1;transition-duration:.9s}
#sab-pin .snd{position:absolute;right:8px;top:calc(env(safe-area-inset-top) + 8px);height:44px;padding:0 14px;font-size:14px;color:rgba(255,255,255,.72);transition:opacity .4s}
#sab-pin .cr{position:absolute;left:22px;top:calc(env(safe-area-inset-top) + 8px);margin:0;font-size:11px;line-height:44px;color:rgba(255,255,255,.5);transition:opacity .4s}
#sab-pin.out .msg,#sab-pin.out .snd,#sab-pin.out .cr{opacity:0;transition-duration:.4s}
#sab-pin.nogl .gl,#sab-pin.nogl .cr{display:none}
@media (prefers-reduced-motion:reduce){#sab-pin .msg{transition-duration:.01ms!important}}`;document.head.appendChild(st);

const lock=document.createElement('div');lock.id='sab-pin';
const HINT=matchMedia('(hover:hover) and (pointer:fine)').matches?'눌러서 열기':'터치해서 열기';
lock.innerHTML='<div class="sky"></div><h1>Sabathia WS</h1><canvas class="gl" aria-hidden="true"></canvas><div class="br" aria-hidden="true"><canvas class="bn"></canvas><canvas class="bf"></canvas></div>'
  +'<button type="button" class="hit" aria-label="Sabathia WS 열기"></button><p class="cr">NGC 5189 · NASA, ESA, Hubble Heritage</p><p class="msg" role="status">'+HINT+'</p><button type="button" class="snd"></button>';
document.body.appendChild(lock);
const q=s=>lock.querySelector(s),sky=q('.sky'),cv=q('.gl'),br=q('.br'),bn=q('.bn'),bf=q('.bf'),hit=q('.hit'),msg=q('.msg'),snd=q('.snd');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const halo=new Image();halo.src=new URL('ngc5189.webp',BASEURL).href;

/* 소리(boot.mp3): 터치했을 때. 중간부터 틀 수 있게 blob으로 받아 둔다. 끈 것은 이 기기에 기억한다 */
let sound=true;try{sound=localStorage.getItem('sabathia.ws.snd')!=='0'}catch{}
const au=new Audio();au.preload='auto';fetch(new URL('boot.mp3',BASEURL).href).then(r=>r.ok?r.blob():null).then(b=>{if(b)au.src=URL.createObjectURL(b)}).catch(()=>{});
const label=()=>{snd.textContent=sound?'소리 켬':'소리 끔';snd.setAttribute('aria-pressed',sound)};label();
snd.addEventListener('click',()=>{sound=!sound;label();try{localStorage.setItem('sabathia.ws.snd',sound?'1':'0')}catch{}});

/* ── 서버 확인 ── 답: {ok} · {gone}(등록 안 됨) · {off}(연결 안 됨) */
async function check(){
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),8000);
  try{
    const f=new FormData();f.set('step','touch');
    const r=await fetch('/lock',{method:'POST',body:f,headers:{Accept:'application/json'},credentials:'same-origin',signal:ac.signal});
    const d=await r.json();
    if(!d.ok)return d.gone?d:{off:true};
  }catch{return{off:true}}finally{clearTimeout(t)}
  pass();                                   // ws.js 가 데이터를 불러오기 시작한다
  // 열리는 도중에 그리느라 끊기지 않게, 첫 화면이 그려질 때까지 잠깐(최대 1.2초) 기다린다
  const t0=performance.now();
  while(performance.now()-t0<1200&&!document.querySelector('#b-brief .bf-num,#b-brief .bf-btn'))await new Promise(r=>setTimeout(r,40));
  return{ok:true};
}

/* ── 배치 + 완성된 로고 그림(입자가 도착하면 이 선명한 그림으로 바뀐다) ── */
const {n,cells}=L;
let W,H,G,dpr=1,IW=520,IH=555;
function measure(){
  W=innerWidth;H=innerHeight;
  const map=Math.min(W*.62,H*.44,340),gx=W/2,gy=H*.45;
  msg.style.top=Math.min(H-56,H*.91)+'px';
  const m=Math.min(L.fit(W*.84),64),S=Math.min(4,Math.max(2,devicePixelRatio||1)+1),b=L.draw(bn,m,'c',S);L.draw(bf,m,'f',S);
  G={...b,S,map,gx,gy,nh:Math.min(H*.86,W*1.5,980),bx:(W-b.bw)/2,by:gy-m/2};
  G.nw=G.nh*IW/IH;
}
const GL={
vs:`precision highp float;
attribute vec4 aG;            // 성운: 사진 속 자리 x,y · 난수 둘
attribute vec4 aN;            // 성운: 사진 속 색 · 로고에서 들어갈 칸 번호(0~783)
attribute vec4 aM;            // 도착점 x,y · 묶음(0 지도, 4 글자, 5 가스, 6 별, 7 별밭) · 출발 순서
attribute vec4 aC;            // 도착 색 · 도착 크기(지도 칸 기준)
uniform float uT,uDpr,uIn,uW,uBurst,uFade,uSweep,uWpx,uG,uF,uSpin;
uniform float uStar,uPush;
uniform vec2 uRes,uWord; uniform vec4 uGal; uniform float uE; uniform vec3 uMap;
varying vec4 vC; varying float vK,vS;
void main(){
  float s=aG.w,s2=aG.z,s3=fract(s*131.7);
  // 성운: 가운데 별에서 바깥으로 아주 천천히 밀려 나간다(실제 행성상 성운처럼)
  float ph=fract(uT*(.028+.03*s2)+s),flow=.93+.14*ph,fl=smoothstep(0.,.2,ph)*(1.-smoothstep(.75,1.,ph));
  vec2 c0=vec2(.02,-.05),v0=aG.xy-c0;float rr=length(v0);
  // 태어남: 별 하나에서 가스가 터져 나와 제자리까지 간다. 넘치지도 되돌아오지도 않는다
  float b=clamp((uIn*2.35-rr*1.1-pow(s,1.6)*.62)/1.,0.,1.);b=1.-(1.-b)*(1.-b)*(1.-b);
  vec2 g=(c0+v0*flow*b)*uGal.zw;
  g+=vec2(sin(uT*.31+aG.y*21.+s*2.),cos(uT*.27+aG.x*19.+s2*2.))*uGal.z*.005;
  float word=step(3.5,aM.z)*step(aM.z,4.5),gas=step(4.5,aM.z),dp=s3*s3;
  vec2 ce=uGal.xy+c0*uGal.zw,v=g-c0*uGal.zw;
  // 1) 터치: 휘감기며 가운데로 모여 공이 된다. 안쪽부터 떠난다
  float q=clamp(uG*1.35-min(rr,.7)*.36-s*.10,0.,1.);q=q*q*(3.-2.*q);
  float z3=2.*fract(s*57.31+s2*3.)-1.,rad=uMap.z*.56*mix(.62,1.,pow(s3,.35)),rho=sqrt(max(0.,1.-z3*z3))*rad;
  float an=atan(v.y,v.x+1e-4)+2.6*q,len=mix(length(v),rho,q);
  vec3 P=vec3(cos(an)*len,sin(an)*len,z3*rad*q);
  // 2) 도는 채로 로고 칸으로 펴진다
  float f=clamp(uF*1.4-mix(aM.w,s2,max(word,gas))*.4,0.,1.);f=f*f*(3.-2.*f);
  float ci=floor(aN.w/28.),cj=aN.w-ci*28.;
  vec2 cellp=(vec2(cj,ci)+vec2(s,s3))/28.-.5;
  P=mix(P,vec3(mix(aM.xy,cellp,max(word,gas))*uMap.z,0.),f);
  float a=uSpin*q,ca=cos(a),sa=sin(a);P=vec3(P.x*ca+P.z*sa,P.y,P.z*ca-P.x*sa);
  float tl=.38*q*(1.-uF),ct=cos(tl),st=sin(tl);P=vec3(P.x,P.y*ct-P.z*st,P.y*st+P.z*ct);
  float dz=P.z/max(rad,1.),per=1./(1.-P.z/(uMap.z*3.4));
  vec2 p=mix(ce,uMap.xy,q)+P.xy*per;
  // 3) 글자
  float k=clamp((uW-aM.w*.5)/.5,0.,1.)*word;k=k*k*(3.-2.*k);
  vec2 d=uWord+aM.xy-p;p+=d*k+vec2(-d.y,d.x)*sin(3.14159*k)*(.05+.10*s2);
  // 끝: 입자가 조용히 풀려 나간다
  float bn=s3*6.2832;
  p+=vec2(cos(bn),sin(bn))*uBurst*(6.+uRes.y*.17*s*s2);
  float cell=uMap.z/28.,big=pow(s2,9.),bal=q*(1.-f);
  float gs=uGal.z*(.0030+.0034*s2*s2+.008*big)*1.7,ss=uMap.z*(.0105+.012*s2*s2);
  float sz=mix(mix(gs,ss,q)*mix(1.,per,q),mix(aC.w*cell*per,uMap.z*.006,max(word,gas)),f);
  gl_PointSize=max(1.,mix(sz,uWpx,k)*uDpr);
  gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);
  vec3 gc=aN.rgb*(.80+.20*sin(uT*1.1+s*70.))*mix(1.,1.3,big)*mix(fl,1.,q);
  float wv=(rr-uE*1.05)*9.;gc*=1.+1.6*exp(-wv*wv)*(1.-uE)*smoothstep(0.,.06,uE);      // 터치한 순간 빛이 한 번 퍼진다
  gc*=mix(.66,mix(3.,.8,clamp(.5-.5*dz,0.,1.)),q);                                 // 공: 앞쪽이 밝고 뒤쪽이 어둡다
  float sw=exp(-pow((aM.x+aM.y-uSweep)*5.5,2.))*(1.-word);
  vec3 mc=aC.rgb*(1.+.9*sw)+sw*.35*step(.5,aC.w*3.);
  vec3 c=mix(gc,mix(mc,gc*.5,max(word,gas)),f);
  c*=mix(1.,1.-smoothstep(.45,1.,f),gas)*mix(1.,1.-f,word);c=mix(c,aC.rgb,k);
  float out_=1.-uBurst;
  vC=vec4(c*uFade*max(b*b*smoothstep(0.,.7,b),q)*out_*mix(1.,out_,max(f,k)),1.);vK=max(f*(1.-gas)*(1.-word),k)*out_;vS=.3*(1.-gas)*(1.-word);
  if(aM.z>6.5){              // 먼 별밭: 화면 전체에 깔린다
    vec2 o=aG.xy*uRes,q0=uGal.xy+c0*uGal.zw;o=q0+(o-q0)*(1.+uPush*uPush*(.12+.5*s2));
    gl_Position=vec4(o.x/uRes.x*2.-1.,1.-o.y/uRes.y*2.,0.,1.);gl_PointSize=(1.3+2.6*pow(s2,6.))*uDpr;
    vC=vec4(mix(vec3(.62,.80,1.),vec3(1.,.82,.62),s)*(.10+.42*pow(s2,4.))*(.65+.35*sin(uT*(.6+s)+s*80.))*smoothstep(0.,.35,uIn)*uFade*(1.-uBurst),1.);vK=0.;vS=0.;return;
  }
  if(aM.z>5.5){              // 가운데 별
    vec2 o=mix(uGal.xy+c0*uGal.zw,uMap.xy,uG);float e=exp(-uE*5.)*smoothstep(0.,.05,uE)*(1.-uE);
    gl_Position=vec4(o.x/uRes.x*2.-1.,1.-o.y/uRes.y*2.,0.,1.);gl_PointSize=uGal.z*.62*uDpr;
    vC=vec4(vec3(1.,.96,.88)*(uStar+.55*e*step(.001,uStar)),1.);vS=1.;
  }
}`,
gv:`precision highp float;attribute vec2 a;uniform vec2 uRes;uniform vec4 uGal;varying vec2 uv;
void main(){vec2 q=a*.58;uv=q+.5;vec2 p=uGal.xy+q*uGal.zw;
  gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);}`,
gf:`precision highp float;varying vec2 uv;uniform sampler2D uTex;uniform float uT,uIn,uBase,uFade,uG,uE;
const vec2 C=vec2(.52,.45);
vec3 tx(vec2 p){return texture2D(uTex,clamp(p,.002,.998)).rgb;}
void main(){
  float b=clamp(uIn*1.7-.12,0.,1.);b=1.-(1.-b)*(1.-b)*(1.-b);if(b<.01||uBase<.004)discard;
  // 터치하면 사진도 입자와 같이 휘감기며 줄어들고 사라진다
  vec2 d=uv-C;float an=-2.4*uG*(1.3-length(d)),ca=cos(an),sa=sin(an);d=vec2(d.x*ca-d.y*sa,d.x*sa+d.y*ca);d/=max(b,.03)*(1.-.72*uG);float r=length(d);vec2 p=C+d;float ed=min(min(p.x,1.-p.x),min(p.y,1.-p.y));if(ed<0.)discard;
  // 흐름: 바깥으로 밀리면서 결을 따라 휘감긴다. 두 장을 엇갈려 섞어 이음매가 없다
  vec2 f=d*.085+.011*vec2(sin(p.y*19.+uT*.21+2.*sin(p.x*8.)),cos(p.x*17.-uT*.18+2.*sin(p.y*9.)));
  float a1=fract(uT*.052),a2=fract(a1+.5),w=abs(a1*2.-1.);
  vec3 c=mix(tx(p-f*(a1-.5)),tx(p-f*(a2-.5)),w);
  c=max(c-.035,0.)*1.04;c*=.62+.52*dot(c,vec3(.33));
  float x=(r-uE*1.05)*7.;c*=1.+.75*exp(-x*x)*(1.-uE)*smoothstep(0.,.06,uE);
  c*=uBase*smoothstep(0.,.085,ed)*(1.-smoothstep(.56,.70,r))*smoothstep(.45,.98,b)*(1.-smoothstep(.12,.72,uG))*uFade;
  gl_FragColor=vec4(1.-exp(-c*1.75),0.);                         // 밝은 곳도 색이 남게 눌러 준다
}`,
fs:`precision mediump float;varying vec4 vC;varying float vK,vS;
void main(){vec2 v=gl_PointCoord*2.-1.;float r=dot(v,v);
  if(vS>.5){float a=abs(v.x+v.y)*.707,b=abs(v.x-v.y)*.707,
    l=exp(-r*650.)*1.6+exp(-r*90.)*.32+exp(-r*12.)*.09+(exp(-a*a*9000.-b*8.)+exp(-b*b*9000.-a*8.))*.34;
    gl_FragColor=vec4(vC.rgb*l*(1.-smoothstep(.5,1.,r)),0.);return;}
  float soft=exp(-r*3.2)*(1.-smoothstep(.7,1.,r)),hard=1.-smoothstep(.72,1.,r);
  if(vS>.2)hard=mix(hard,1.-smoothstep(.86,1.,max(abs(v.x),abs(v.y))),vK);
  gl_FragColor=vec4(vC.rgb*mix(soft*1.25,hard,vK),0.);}       // 알파 0 = 아래 화면에 빛을 더하기만 한다`};
/* 글자를 점으로 */
function wordPoints(cnt,rnd){
  const d=bn.getContext('2d').getImageData(0,0,bn.width,bn.height).data,P=[];const from=Math.floor((G.pd+G.m*1.16)*G.S);
  for(let y=0;y<bn.height;y++)for(let x=from;x<bn.width;x++)if(d[(y*bn.width+x)*4+3]>130)P.push(x/G.S-G.pd,y/G.S-G.pd);
  const o=[];for(let i=0;i<cnt;i++){const k=Math.floor((i+rnd())/cnt*P.length/2)*2;o.push([P[k]??0,P[k+1]??0])}return o;
}

/* ── WebGL: 위치 계산은 전부 GPU가 한다. CPU는 숫자 스무 개만 넘긴다 ── */
let gl,U={},V={},N=0,bufs,pr,gas,quad,loc=[];const NW=2600,NG=7500,NS=280;
const uni=['uT','uDpr','uIn','uW','uBurst','uFade','uSweep','uWpx','uRes','uWord','uGal','uMap','uE','uStar','uPush','uG','uF','uSpin'];
function initGL(){
  gl=cv.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,powerPreference:'high-performance'});if(!gl)return false;
  const sh=(t,i)=>{const o=gl.createShader(t);gl.shaderSource(o,GL[i]);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o},p=gl.createProgram();
  gl.attachShader(p,sh(gl.VERTEX_SHADER,'vs'));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'fs'));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))return false;
  gl.useProgram(p);uni.forEach(u=>U[u]=gl.getUniformLocation(p,u));
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE);      // 스크린 합성: 겹쳐도 하얗게 타지 않는다
  pr=p;gl.clearColor(0,0,0,0);
  bufs=['aG','aM','aC','aN'].map(k=>{const b=gl.createBuffer(),l=gl.getAttribLocation(p,k);gl.bindBuffer(gl.ARRAY_BUFFER,b);loc.push(l);return b});
  gas=gl.createProgram();gl.attachShader(gas,sh(gl.VERTEX_SHADER,'gv'));gl.attachShader(gas,sh(gl.FRAGMENT_SHADER,'gf'));gl.linkProgram(gas);
  if(!gl.getProgramParameter(gas,gl.LINK_STATUS))return false;
  for(const u of ['uRes','uGal','uT','uIn','uBase','uFade','uG','uE'])V[u]=gl.getUniformLocation(gas,u);
  quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  return true;
}
let photo=null;
function readPhoto(){            // 사진을 한 번 읽어 밝기 누적표를 만든다
  const c=document.createElement('canvas');c.width=IW=520;c.height=IH=Math.round(520*halo.naturalHeight/halo.naturalWidth);if(gl)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,halo);
  const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(halo,0,0,IW,IH);const d=x.getImageData(0,0,IW,IH).data,cum=new Float32Array(IW*IH);let t=0;
  for(let i=0;i<cum.length;i++){const l=(d[i*4]*.32+d[i*4+1]*.5+d[i*4+2]*.18)/255;t+=Math.pow(Math.max(0,l-.07),.85);cum[i]=t}
  photo={d,cum,t};
}
function seed(){
  let z=20261225;const rnd=()=>{z=z+0x6D2B79F5|0;let t=Math.imul(z^z>>>15,1|z);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},nor=()=>(rnd()+rnd()+rnd()-1.5)*1.15;
  const M=[],C=[],GA=[],SUB=5;
  for(const c of cells){const k=c.on?SUB:1;
    for(let a=0;a<k;a++)for(let b=0;b<k;b++){
      M.push((c.j+.5+(c.on?((b+.5)/k-.5)*.86:0))/n-.5,(c.i+.5+(c.on?((a+.5)/k-.5)*.86:0))/n-.5,0,rnd());
      C.push(...c.c.map(v=>v/255*(c.on?.92:1.6)),c.on?.184:.22)}}
  for(const [x,y] of wordPoints(NW,rnd)){M.push(x,y,4,Math.min(1,Math.max(0,(x-G.m)/(G.bw-G.m)*.75+rnd()*.25)));C.push(...(x>G.wsX?[.96,.70,.34]:[.97,.93,.86]),0)}
  for(let i=0;i<NG;i++){M.push(0,0,5,0);C.push(0,0,0,0)}
  M.push(0,0,6,0);C.push(0,0,0,0);            // 별
  for(let i=0;i<NS;i++){M.push(0,0,7,0);C.push(0,0,0,0)}
  N=M.length/4;
  // 사진에서 N개를 뽑고, 지도는 왼쪽 위 → 오른쪽 아래 순서로 가까운 입자를 데려간다
  const {d,cum,t}=photo,P=[];
  for(let i=0;i<N;i++){const v=rnd()*t;let a=0,b=cum.length-1;while(a<b){const m=a+b>>1;cum[m]<v?a=m+1:b=m}
    const px=a%IW,py=a/IW|0,r=d[a*4]/255,g=d[a*4+1]/255,bl=d[a*4+2]/255,mx=Math.max(r,g,bl,.01),br=.09+.27*mx,sat=1.45,l=(r+g+bl)/3;
    P.push([(px+rnd())/IW-.5,(py+rnd())/IH-.5,...[r,g,bl].map(c=>Math.max(0,l+(c-l)*sat)/mx*br)])}
  const mapN=N-NW-NG-1-NS,ord=[...Array(mapN).keys()].sort((a,b)=>M[a*4]+M[a*4+1]-M[b*4]-M[b*4+1]),near=P.splice(0,mapN).sort((a,b)=>a[0]+a[1]-b[0]-b[1]),src=Array(N);
  ord.forEach((o,i)=>src[o]=near[i]);for(let i=mapN;i<N;i++)src[i]=P[i-mapN];
  const NN=[],on=cells.filter(c=>c.on);src.forEach(s=>{const c=on[Math.floor(rnd()*on.length)];GA.push(s[0],s[1],rnd(),rnd());NN.push(s[2],s[3],s[4],c.i*n+c.j)});
  for(let i=N-NS;i<N;i++){GA[i*4]=rnd();GA[i*4+1]=rnd()}
  [GA,M,C,NN].forEach((d,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,bufs[i]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW)});
}
function size(){dpr=Math.min(dpr,devicePixelRatio||1);cv.width=Math.ceil(W*dpr);cv.height=Math.ceil(H*dpr);gl.viewport(0,0,cv.width,cv.height)}

/* ── 상태 ── */
const S={in:0,g:0,f:0,spin:0,e:0,w:0,base:0,star:0,push:0,burst:0,fade:1,sweep:-1.6,mx:0,my:0,ms:0};
let T=0;
function draw(){
  if(!gl)return;gl.clear(gl.COLOR_BUFFER_BIT);if(S.burst>=1||S.fade<=0)return;
  // 1) 가스
  gl.useProgram(gas);for(const l of loc.slice(1))gl.disableVertexAttribArray(l);
  const ga=gl.getAttribLocation(gas,'a');gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(ga);gl.vertexAttribPointer(ga,2,gl.FLOAT,false,0,0);
  gl.uniform2f(V.uRes,W,H);gl.uniform4f(V.uGal,G.gx,G.gy,G.nw,G.nh);
  gl.uniform1f(V.uT,T);for(const [u,k] of [['uIn','in'],['uBase','base'],['uFade','fade'],['uG','g'],['uE','e']])gl.uniform1f(V[u],S[k]);
  if(S.base>.004&&S.g<.75)gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  // 2) 입자
  gl.useProgram(pr);loc.forEach((l,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,bufs[i]);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,0,0)});
  gl.uniform1f(U.uT,T);gl.uniform1f(U.uDpr,dpr);gl.uniform2f(U.uRes,W,H);
  gl.uniform4f(U.uGal,G.gx,G.gy,G.nw,G.nh);
  gl.uniform3f(U.uMap,S.mx,S.my,S.ms);gl.uniform2f(U.uWord,G.bx,G.by);gl.uniform1f(U.uWpx,Math.max(1.5,G.fs*.042));
  for(const [u,k] of [['uIn','in'],['uW','w'],['uBurst','burst'],['uFade','fade'],['uSweep','sweep'],['uStar','star'],['uPush','push'],['uG','g'],['uF','f'],['uSpin','spin'],['uE','e']])gl.uniform1f(U[u],S[k]);
  gl.drawArrays(gl.POINTS,0,N);
}
const bz=(a,b,c,d)=>t=>{if(t<=0)return 0;if(t>=1)return 1;let l=0,h=1,u=t;for(let i=0;i<14;i++){const x=3*(1-u)*(1-u)*u*a+3*(1-u)*u*u*c+u*u*u;x<t?l=u:h=u;u=(l+h)/2}return 3*(1-u)*(1-u)*u*b+3*(1-u)*u*u*d+u*u*u};
const ICE=bz(.16,.84,.24,1),SNAP=bz(.7,0,.16,1),SOFT=bz(.4,0,.3,1),FLOW=bz(.5,0,.12,1),LIN=t=>t;
let tw=[],raf=0,last=0,slow=0;
const to=(k,v,ms,e=ICE,dl=0)=>{tw=tw.filter(t=>t.k!==k);tw.push({k,v,ms:still?1:ms,e,at:performance.now()+(still?0:dl),a:null})};
function tick(t){
  raf=requestAnimationFrame(tick);
  const dt=last?t-last:16;last=t;if(!still)T+=Math.min(dt,50)/1000;
  slow=dt>21&&dt<200?slow+1:Math.max(0,slow-.5);          // 느려지면 해상도부터 낮춘다
  if(slow>5&&dpr>1.25&&gl){dpr=Math.max(1.25,dpr*.82);size();slow=0}
  tw=tw.filter(w=>{if(t<w.at)return true;if(w.a===null)w.a=S[w.k];const u=Math.min(1,(t-w.at)/w.ms);S[w.k]=w.a+(w.v-w.a)*w.e(u);return u<1});
  draw();
}
const run=()=>{if(!raf&&!over){last=0;raf=requestAnimationFrame(tick)}},stop=()=>{cancelAnimationFrame(raf);raf=0};
const BASE=1,STAR=.5;
const real=ms=>new Promise(r=>setTimeout(r,ms)),wait=ms=>real(still?0:ms);

/* ── 1막: 별 하나에서 성운이 태어난다 ── */
let busy=false,skip=null,id=0,over=false,opening=false;
function intro(){
  const me=++id;tw=[];
  Object.assign(S,{mx:G.gx,my:G.gy,ms:G.map,star:.001});
  to('star',1.5,650,bz(.5,0,.2,1),80);to('in',1,3000,bz(.3,.05,.6,1),420);to('base',BASE,700,SOFT,350);run();
  setTimeout(()=>me===id&&!busy&&to('star',STAR,1500,SOFT),still?0:900);
  setTimeout(()=>me===id&&lock.classList.add('in'),still?0:700);
}

/* ── 2막: 입자가 가운데로 모여 돌다가 로고로 펴진다 ── */
const TURN=Math.PI*4;                                // 두 바퀴. 마지막 반 바퀴에서 로고가 다 펴지고 정면에서 멈춘다
async function touch(){
  if(busy||over||!started)return;
  busy=true;const me=++id,t0=performance.now();tw=[];let end=false,waited=false;
  try{navigator.vibrate&&navigator.vibrate(8)}catch{}
  if(sound&&au.src){try{au.currentTime=0}catch{}au.play().catch(()=>{})}
  lock.classList.remove('in');
  const skipped=new Promise(r=>{skip=()=>{if(performance.now()-t0>350){skip.done=true;r()}}});    // 두 번 톡톡 누른 것은 건너뛰기로 치지 않는다
  const ask=check().then(v=>{end=true;return v});
  to('in',1,500);to('base',BASE,200);S.e=0;to('e',1,1300,bz(.2,.3,.5,1));
  to('g',1,1500,bz(.5,0,.35,1));to('spin',TURN,2750,bz(.42,0,.18,1));
  to('star',.8,700,SOFT);setTimeout(()=>me===id&&to('star',0,900,SOFT),still?0:750);
  to('f',1,1350,SOFT,1200);
  await Promise.race([wait(2480),Promise.all([skipped,ask])]);
  if(!end)await Promise.race([ask,real(250)]);
  while(!end&&me===id){                            // 답이 늦으면 다 모인 로고 위로 빛이 천천히 지나간다
    waited=true;msg.textContent='확인하는 중';lock.classList.add('in');S.sweep=-1.6;to('sweep',1.6,1400,LIN);await Promise.race([ask,real(1700)])}
  const v=await ask;if(me!==id)return;
  if(v.ok)return open(waited);
  if(v.gone){location.replace('/lock?next='+encodeURIComponent(here()));return}
  // 연결이 안 되면 다시 성운으로 풀린다
  msg.textContent='연결을 확인해 주세요';lock.classList.add('in');
  to('f',0,900,SOFT);to('spin',0,1700,SOFT);to('g',0,1700,bz(.4,0,.3,1),250);to('star',STAR,1600,SOFT);
  await wait(1950);if(me===id)busy=false;
}

/* ── 3막: 빛 → 작아지며 글자 → 원래 색으로 식으며 머리줄로 ── */
let fin=null;
const cool=(ms,dl=0)=>{bf.animate([{maskPosition:'100% 0',webkitMaskPosition:'100% 0'},{maskPosition:'0% 0',webkitMaskPosition:'0% 0'}],{duration:ms,delay:dl,easing:'cubic-bezier(.4,0,.4,1)',fill:'both'});
  bn.animate([{opacity:1},{opacity:0}],{duration:1,delay:dl+ms,fill:'both'})};
async function open(waited){
  const me=id;opening=true;lock.classList.add('out');lock.classList.remove('in');
  fin=()=>{fin=null;id++;tw=[];lock.style.pointerEvents='none';lock.animate([{opacity:1},{opacity:0}],{duration:200,easing:'linear',fill:'forwards'}).finished.then(done,done)};
  if(!gl||still)return fin();
  const at=(x,y,s)=>`translate(${x-G.pd*s}px,${y-G.pd*s}px) scale(${s})`,A=at(G.bx,G.by,1);
  if(skip.done)return fin();
  if(!waited){S.sweep=-1.6;to('sweep',1.6,900,LIN)}
  await wait(260);if(me!==id)return;
  to('push',1,1900,bz(.45,0,.75,.8));
  to('mx',G.bx+G.m/2,1150,FLOW);to('ms',G.m,1150,FLOW);   // 높이는 그대로, 왼쪽으로 한 번에
  to('w',1,1550,bz(.4,0,.25,1),260);
  await wait(1640);if(me!==id)return;
  br.animate([{opacity:0,transform:A},{opacity:1,transform:A}],{duration:320,easing:'linear',fill:'forwards'});
  to('burst',1,1150,bz(.35,0,.35,1),120);            // 글자가 선명해진 자리에서 입자가 먼저 풀리고
  cool(1150,260);
  await wait(520);if(me!==id)return;                 // 그다음 로고가 떠난다
  const slot=document.getElementById('wsLogo'),r=slot&&slot.getBoundingClientRect(),k=L.HEAD/G.m,B=r&&r.width?at(r.left+G.pd,r.top+G.pd,k):A;
  br.animate(B===A?[{opacity:1,transform:A},{opacity:0,transform:A}]:[{opacity:1,transform:A},{opacity:1,transform:B}],{duration:1050,easing:'cubic-bezier(.5,0,.12,1)',fill:'forwards'});
  // 가운데는 밝은 카드라 흰 로고가 묻힌다: 로고가 머리줄에 거의 닿은 뒤에 밤하늘을 걷는다
  sky.animate([{opacity:1},{opacity:0}],{duration:800,delay:480,easing:'cubic-bezier(.4,0,.4,1)',fill:'both'});
  await wait(1330);if(me!==id)return;fin=null;done();
}
function done(){
  if(over)return;over=true;tw=[];stop();
  if(theme)theme.content=theme0;
  const ext=gl&&gl.getExtension('WEBGL_lose_context');gl=null;lock.remove();st.remove();root.classList.remove('sab-pin','sab-booting');delete root.dataset.lock;
  if(ext)ext.loseContext();
}

/* ── 입력 ── */
hit.addEventListener('click',touch);
lock.addEventListener('pointerdown',()=>{if(fin)fin();else if(busy&&skip)skip()});          // 여는 도중 아무 데나 누르면 바로 WS
addEventListener('keydown',e=>{if(over)return;e.stopImmediatePropagation();   // 뒤의 WS(1·2·3 키로 넘기기)가 듣지 않게
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target===snd)return;if(e.key==='Enter'||e.key===' '||/^\d$/.test(e.key)){e.preventDefault();if(fin)fin();else touch()}},true);
document.addEventListener('visibilitychange',()=>{document.hidden?stop():run()});

/* ── 시작 ── */
const plain=()=>{gl=null;measure();lock.classList.add('nogl');br.style.opacity=1;bf.style.maskPosition=bf.style.webkitMaskPosition='0% 0';bn.style.opacity=0;br.style.transform=`translate(${G.bx-G.pd}px,${G.by-G.pd}px)`};
const build=()=>{if(!photo&&halo.naturalWidth)readPhoto();measure();if(gl&&photo){size();seed()}else plain()};
// 화면 크기가 바뀌면 자리만 다시 잡는다
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(over||!started||(innerWidth===W&&innerHeight===H))return;if(opening){if(fin)fin();return}build();Object.assign(S,{mx:G.gx,my:G.gy,ms:G.map})},150)});
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!over){plain();if(opening&&fin)fin()}});
if(!initGL())gl=null;
dpr=Math.min(devicePixelRatio||1,2);
let started=false,fonted=false;
L.fonts.then(()=>{fonted=true;if(started&&!opening&&!over)build()});
Promise.all([Promise.race([halo.decode().catch(()=>{}),real(5000)]),Promise.race([L.fonts,real(1500)])]).then(()=>{started=true;build();intro()}).catch(bail);
}catch(e){bail(e)}
})();
