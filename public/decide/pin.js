// Sabathia WS PIN 오프닝(2026-12-25). 등록한 기기에서 그날 처음 WS를 열 때만 나온다.
// 시안: 아티팩트 'Sabathia PIN 오프닝' https://claude.ai/artifact/Nwk9Vx4koZ4hYiVvcWZQ5E (사용자가 고름)
// - 서버(src/lock.js lockedShell)가 <html data-lock="pin"> 을 붙여 ws.html 을 내준다. 표시가 없으면 이 파일은 아무것도 하지 않고 boot.js 가 돈다
// - 흐름: 렌즈가 날짜를 훑고 네 점으로 갈라짐 → 숫자마다 점이 흰 면으로 참 → POST /lock(JSON) → 네 점이 하나로 합쳐져 화면 전체로 열리며 WS가 드러남
//   큰 날짜는 사라지지 않고 WS '오늘' 슬라이드의 날짜 자리로 옮겨 간다
// - WS 데이터(/api/*)는 PIN이 맞아야 온다. ws.js 는 window.sabPin.ok 를 기다렸다가 불러온다
// - 그림: 평면만(음영·그림자·광택 없음, 사용자 결정). 배경 그림은 캔버스에 한 번 그리고, 움직이는 유리·점은 WebGL 셰이더 하나가 값이 바뀌는 동안에만 그린다.
//   방울·키패드는 화면 해상도 그대로, 전체로 열릴 때는 미리 잰 기기 속도에 맞춘 해상도(느려지면 더 낮춤). backdrop-filter 는 쓰지 않는다(A17에서 끊김)
// - WebGL이 없거나 동작 줄이기면 같은 화면에서 서서히 사라지기만 한다. 오류가 나면 글자 입력 화면(/lock?plain=1)으로 보낸다
(function(){
const root=document.documentElement;
if(root.dataset.lock!=='pin')return;
const here=()=>location.pathname+location.search;
const bail=e=>{console.error(e);location.replace('/lock?plain=1&next='+encodeURIComponent(here()))};
let pass;window.sabPin={ok:new Promise(r=>pass=r)};
try{
root.classList.add('sab-pin','sab-booting');      // sab-booting: glass.js 가 열린 뒤에 굴절을 계산하게
const st=document.createElement('style');st.textContent=`html.sab-pin,html.sab-pin body{overflow:hidden}
/* 열리는 동안 아래 WS는 가볍게: 뒤 흐림을 끄고 그림 움직임을 멈춘다 */
html.sab-pin .sb-glass,html.sab-pin .sb-glass *{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
html.sab-pin #stage *{animation-play-state:paused!important}
#sab-pin{position:fixed;inset:0;z-index:2147483000;overflow:hidden;background:#026395;color:#fff;letter-spacing:0;font:15px/1.4 Inter,"Noto Sans KR",system-ui,sans-serif;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}
#sab-pin.see{background:none}
#sab-pin canvas{position:absolute;left:0;top:0;display:block;transform-origin:0 0}
#sab-pin h1,#sab-pin .probe{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#sab-pin .probe{width:auto;white-space:nowrap;font:700 24px/31px "Noto Serif KR",serif;letter-spacing:0;visibility:hidden}
#sab-pin .msg{position:absolute;font-size:14px;color:rgba(255,255,255,.92);white-space:nowrap;opacity:0;transition:opacity .35s}
#sab-pin.in .msg{opacity:1}
#sab-pin .pad{position:absolute;display:grid;grid-template:repeat(4,1fr)/repeat(3,1fr);padding:10px;border-radius:32px;touch-action:none;user-select:none;-webkit-user-select:none;will-change:transform}
#sab-pin .k{position:relative;font:400 30px/1 Inter,sans-serif;color:inherit;text-align:center;display:grid;place-items:center;isolation:isolate;opacity:0;transform:translateY(18px);transition:opacity .4s cubic-bezier(.16,.84,.24,1),transform .6s cubic-bezier(.16,.84,.24,1),color .3s;transition-delay:calc(var(--i)*22ms);touch-action:none}
#sab-pin .k.alt{font:500 13px/1.3 Inter,"Noto Sans KR",sans-serif;text-decoration:none}
#sab-pin.in .k{opacity:1;transform:none}
#sab-pin .k::before{content:"";position:absolute;z-index:-1;width:64px;height:64px;max-height:94%;border-radius:32px;background:#fff;opacity:0;transition:opacity .3s}
#sab-pin .k.dn{color:#0A1A2B;transition-duration:.04s;transition-delay:0s}
#sab-pin .k.dn::before{opacity:1;transition-duration:.04s}
#sab-pin .k:focus-visible{outline:2px solid #fff;outline-offset:-8px;border-radius:28px}
#sab-pin.out .k,#sab-pin.out .msg{opacity:0;transition-duration:.16s;transition-delay:0s}
#sab-pin .pd{display:none}
#sab-pin.nogl .gl{display:none}
#sab-pin.nogl .pad{background:rgba(8,22,40,.42)}
#sab-pin.nogl .pd{display:block;position:absolute;width:52px;height:52px;margin:-26px;border-radius:50%;background:#0A1A2B;transition:background .2s}
#sab-pin.nogl .pd.f{background:#fff}
@media (prefers-reduced-motion:reduce){#sab-pin .k,#sab-pin .k::before,#sab-pin .msg{transition-duration:.01ms!important;transition-delay:0s!important}}`;document.head.appendChild(st);
const lock=document.createElement('div');lock.id='sab-pin';
lock.innerHTML='<canvas class="bg" aria-hidden="true"></canvas><canvas class="gl" aria-hidden="true"></canvas><h1>Sabathia WS 잠금 화면</h1><span class="probe" aria-hidden="true"></span>'
  +'<i class="pd"></i><i class="pd"></i><i class="pd"></i><i class="pd"></i><p class="msg" role="status">PIN 4자리</p><div class="pad" role="group" aria-label="PIN 키패드"></div>';
document.body.appendChild(lock);
const q=s=>lock.querySelector(s),bg=q('.bg'),cv=q('.gl'),pad=q('.pad'),msg=q('.msg'),probe=q('.probe'),dots=[...lock.querySelectorAll('.pd')];
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const FS=`precision highp float;
uniform vec2 uRes; uniform float uS,uTop;
uniform sampler2D uArt;
uniform vec3 uB[4]; uniform float uF[4];
uniform vec4 uPane; uniform float uPr;
uniform float uK,uBez,uDisp,uMag,uWhite,uHole,uFull,uErr,uLine,uInk;
uniform vec2 uSkip;                          // 방울이 끝나는 높이, 키패드가 시작하는 높이
// 음영·그림자·광택 없이 면과 굴절만 쓴다
const vec3 INK=vec3(.039,.102,.169),GROUND=vec3(.008,.388,.584);
// 날짜: 잠금 화면 자리(uOrg)에서 지금 자리(uNow: x, y, 배율)로 옮겨 그린다. 0 큰 숫자, 1 월·일, 2 요일. uCol은 WS에 닿았을 때의 글자색(a=0이면 갈 자리가 없음)
uniform sampler2D uMask; uniform vec4 uReg,uBox[3],uCol[3]; uniform vec2 uOrg[3]; uniform vec3 uNow[3];
float glyph(vec2 p,vec3 n,vec2 g,vec4 b){
  vec2 s=(p-n.xy)/n.z+g;
  if(s.x<b.x||s.y<b.y||s.x>b.z||s.y>b.w)return 0.;
  return texture2D(uMask,(s-uReg.xy)/uReg.zw).r;}

vec3 sm(vec3 a,vec3 b,float k){float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.);return vec3(mix(b.x,a.x,h)-k*h*(1.-h),mix(b.yz,a.yz,h));}
vec3 ci(vec2 p,vec2 c,float r){vec2 v=p-c;float l=length(v)+1e-3;return vec3(l-r,v/l);}
vec3 drops(vec2 p){vec3 d=ci(p,uB[0].xy,uB[0].z);for(int i=1;i<4;i++)d=sm(d,ci(p,uB[i].xy,uB[i].z),uK);return d;}
float fills(vec2 p){
  if(uWhite>0.)return length(p-uB[0].xy)-uWhite;
  vec3 d=vec3(1e3,0.,1.);
  for(int i=0;i<4;i++)d=sm(d,ci(p,uB[i].xy,(uB[i].z+1.5)*uF[i]-(4.+uK*.7)*(1.-uF[i])),uK);
  return d.x;}
vec3 pane(vec2 p){
  vec2 v=p-uPane.xy,s=vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.),q=abs(v)-uPane.zw+uPr;
  if(q.x>0.&&q.y>0.){float l=length(q);return vec3(l-uPr,q/l*s);}
  return q.x>q.y?vec3(q.x-uPr,s.x,0.):vec3(q.y-uPr,0.,s.y);}
vec3 art(vec2 p){return texture2D(uArt,p/uRes).rgb;}
float cov(float d){return clamp(.5-d*uS,0.,1.);}

void main(){
  vec2 p=vec2(gl_FragCoord.x,uTop-gl_FragCoord.y)/uS;
  float hole=uHole>0.?length(p-uB[0].xy)-uHole:1e3;
  float m0=glyph(p,uNow[0],uOrg[0],uBox[0]),m1=glyph(p,uNow[1],uOrg[1],uBox[1]),m2=glyph(p,uNow[2],uOrg[2],uBox[2]),m=max(m0,max(m1,m2));
  vec4 land=vec4(uCol[0].rgb,1.)*m0*uCol[0].a+vec4(uCol[1].rgb,1.)*m1*uCol[1].a+vec4(uCol[2].rgb,1.)*m2*uCol[2].a;   // 구멍 안(WS 위)의 날짜
  if(hole<-2.){gl_FragColor=land;return;}
  vec4 o=uFull>.5?vec4(mix(art(p),vec3(1.),m),1.):vec4(0.);
  if(p.y>uSkip.y){
    vec3 q=pane(p);
    if(q.x<3.){
      float t=clamp(1.+q.x/30.,0.,1.);
      o=mix(o,vec4(art(p-q.yz*t*t*40.)*.74,1.),cov(q.x));
    }
  }
  if(p.y<uSkip.x){
    vec3 b=drops(p);
    if(b.x<3.){
      float t=clamp(1.+b.x/uBez,0.,1.);
      vec3 c=art(p-b.yz*t*t*uDisp-(p-uB[0].xy)*uMag);
      c=mix(c,INK,uInk);
      if(uFull>.5)c=mix(c,vec3(1.),m);
      c=mix(c,vec3(1.),cov(abs(b.x+1.)-.9)*uLine);
      c=mix(c,mix(mix(vec3(1.),vec3(.843,.149,.239),uErr),GROUND,m),cov(fills(p)));   // 흰 면 위에서는 날짜가 파랑으로 뒤집힌다
      o=mix(o,vec4(c,1.),cov(b.x));
    }
  }
  gl_FragColor=mix(o,land,cov(hole));
}`;

/* ── 서버 확인 ── 답: {ok} · {left} · {gone}(등록 풀림) · {wait}(잠깐 막힘) · {off}(연결 안 됨) */
async function check(code){
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),8000);
  try{
    const f=new FormData();f.set('step','pin');f.set('pin',code);
    const r=await fetch('/lock',{method:'POST',body:f,headers:{Accept:'application/json'},credentials:'same-origin',signal:ac.signal});
    const d=await r.json();
    if(!d.ok)return d.gone||d.wait||d.left?d:{off:true};
  }catch{return{off:true}}finally{clearTimeout(t)}
  pass();                                          // ws.js 가 데이터를 불러오기 시작한다
  // 열리는 도중에 그리느라 끊기지 않게, 첫 화면이 그려질 때까지 잠깐(최대 1.2초) 기다린다
  const t0=performance.now();
  while(performance.now()-t0<1200&&!document.querySelector('#b-brief .bf-num,#b-brief .bf-btn'))await new Promise(r=>setTimeout(r,40));
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  return{ok:true};
}

/* ── 키패드 ── */
pad.innerHTML=['1','2','3','4','5','6','7','8','9','','0','del'].map((k,i)=>k?`<button type="button" class="k" data-k="${k}" style="--i:${i}"${k==='del'?' aria-label="지우기"':''}>${k==='del'?'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg>':k}</button>`:`<a class="k alt" style="--i:${i}" href="/lock?reset=1&amp;next=${encodeURIComponent(here())}">PIN 변경</a>`).join('');

/* ── 배치 ── */
let W,H,G;
function measure(){
  W=innerWidth;H=innerHeight;
  const col=Math.min(W,420),ph=Math.max(248,Math.min(H*.44,348)),pw=col-32;
  const py=H-16-ph,by=py-Math.max(44,Math.min(H*.075,62));
  G={col,x0:(W-col)/2,pw,ph,px:W/2,py,by,r:26,gap:Math.min(74,pw/5)};
  pad.style.cssText=`left:${G.px-pw/2}px;top:${py}px;width:${pw}px;height:${ph}px;transform:translateY(${S.pane}px)`;
  dots.forEach((d,i)=>{d.style.left=G.px+(i-1.5)*G.gap+'px';d.style.top=by+'px'});
}

/* ── 배경 그림: 한 번만 그리고 유리의 재료로 쓴다 ── */
const K=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date()).map(p=>[p.type,+p.value]));
const now=new Date(K.year,K.month-1,K.day),wd='일월화수목금토'[now.getDay()]+'요일',dd=String(now.getDate());
const week=(()=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());d.setDate(d.getDate()+3-(d.getDay()+6)%7);const f=new Date(d.getFullYear(),0,4);return 1+Math.round(((d-f)/864e5-3+(f.getDay()+6)%7)/7)})();
const D={num:null,ttl:null,home:null};        // 날짜의 잠금 화면 자리와 홈 자리
const setNum=(x,z)=>{x.font=`400 ${z}px "Instrument Serif",serif`;if('letterSpacing' in x)x.letterSpacing=-z*.045+'px'};
const setTtl=x=>{x.font='700 24px "Noto Serif KR",serif';if('letterSpacing' in x)x.letterSpacing='0px'};
const line1=`${now.getMonth()+1}월 ${dd}일`;
function measureDate(x){
  const n=D.num;setNum(x,n.size);n.w=x.measureText(dd).width;
  // 띄어쓰기 폭은 화면 글자에서 재야 WS 날짜와 겹칠 때 글자가 튀지 않는다
  probe.textContent=line1;const g=document.createRange(),tn=probe.firstChild,sp=line1.indexOf(' ')+1,at=i=>{g.setStart(tn,i);g.setEnd(tn,i+1);return g.getBoundingClientRect().left};
  const gap=at(sp)-at(0);
  setTtl(x);D.ttl={gap,x:n.x+n.w+14,y:n.y-58,w:Math.max(x.measureText(line1).width,x.measureText(wd).width)};
}
function date(x){
  const n=D.num,t=D.ttl;x.fillStyle='#fff';x.textBaseline='alphabetic';
  setNum(x,n.size);x.fillText(dd,n.x,n.y);setTtl(x);const [m1,m2]=line1.split(' ');x.fillText(m1,t.x,t.y);x.fillText(m2,t.x+t.gap,t.y);x.fillText(wd,t.x,t.y+31);
}
/* WS '오늘' 슬라이드의 날짜(.bf-num, .bf-h)가 놓인 자리·크기·색을 잰다. 없거나 화면 밖이면 null(날짜는 구멍에 쓸려 사라진다) */
function aim(){
  D.home=null;
  const a=document.querySelector('#b-brief .bf-num'),h=document.querySelector('#b-brief .bf-h'),w=h&&h.querySelector('span');
  if(!w||a.textContent.trim()!==dd)return;
  const at=el=>{const m=document.createElement('i');m.style.cssText='display:inline-block;width:0;height:0;letter-spacing:0';el.prepend(m);const q=m.getBoundingClientRect();m.remove();
    const c=getComputedStyle(el);return{x:q.left,y:Math.round(q.bottom*native)/native,z:parseFloat(c.fontSize),c:(c.color.match(/[\d.]+/g)||[0,0,0]).slice(0,3).map(v=>v/255)}};
  const n=at(a),t=at(h),y=at(w);
  if(n.y>H||n.y<60||n.x<0||n.x>W)return;
  D.home=[{...n,s:n.z/D.num.size},{...t,s:t.z/24},{...y,s:y.z/24}];
}
function paint(c,s,withDate=true){
  c.width=Math.ceil(W*s);c.height=Math.ceil(H*s);
  const x=c.getContext('2d');x.scale(s,s);
  const {x0,by,py,ph,r}=G,disc=(cx,cy,rr,f)=>{x.beginPath();x.arc(cx,cy,rr,0,7);x.fillStyle=f;x.fill()};
  x.fillStyle='#026395';x.fillRect(0,0,W,H);
  x.textBaseline='alphabetic';
  if('letterSpacing' in x)x.letterSpacing='-8px';
  x.fillStyle='rgba(255,255,255,.13)';x.font='italic 290px "Instrument Serif",serif';x.fillText('Sabathia',x0+G.col*.13,Math.min(210,by*.62));
  x.beginPath();x.arc(x0+G.col+22,by*.34,104,0,7);x.lineWidth=14;x.strokeStyle='#F26B3A';x.stroke();
  disc(x0+G.col*.66,by*.3,24,'#FFD166');
  disc(x0+G.col*.02,py+ph*.36,ph*.36+(py-by)+r*1.5,'#F26B3A');
  x.fillStyle='#0A1A2B';x.fillRect(0,by-6,W,12);
  // 제호
  if('letterSpacing' in x)x.letterSpacing='0px';
  x.fillStyle='#fff';x.font='italic 36px "Instrument Serif",serif';x.fillText('Sabathia',x0+24,54);
  if('letterSpacing' in x)x.letterSpacing='1.6px';
  x.fillStyle='rgba(255,255,255,.88)';x.font='400 11px Inter,sans-serif';x.fillText(`ISSUE ${week} · ${now.getFullYear()}.${String(now.getMonth()+1).padStart(2,'0')}`,x0+25,76);
  // 큰 날짜
  const base=by-r-30,size=Math.max(96,Math.min((base-104)/.7,G.col*.56));
  D.num={x:x0+20,y:base,size};measureDate(x);
  if(withDate)date(x);
  const tx=D.ttl.x;
  msg.style.left=tx+'px';msg.style.top=base-18+'px';
}

/* ── WebGL ── */
let gl,U={},native=1,near=1,wide=1,texOK=false;   // native: 방울·키패드 해상도(폰 화면 그대로), wide: 화면 전체로 열릴 때의 해상도
const uni=['uRes','uS','uTop','uArt','uB','uF','uPane','uPr','uK','uBez','uDisp','uMag','uWhite','uHole','uFull','uErr','uLine','uInk','uMask','uReg','uBox','uOrg','uNow','uCol','uSkip'];
function initGL(){
  gl=cv.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,powerPreference:'high-performance'});
  if(!gl)return false;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
  const pr=gl.createProgram();
  gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  const f=sh(gl.FRAGMENT_SHADER,FS);gl.attachShader(pr,f);gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){console.error(gl.getShaderInfoLog(f));return false}
  gl.useProgram(pr);uni.forEach(n=>U[n]=gl.getUniformLocation(pr,n));
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  ['uArt','','uMask'].forEach((n,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    if(n)gl.uniform1i(U[n],i)});
  return true;
}
function build(){
  measure();
  native=Math.min(devicePixelRatio||1,3);
  paint(bg,native);bg.style.width=bg.width/native+'px';bg.style.height=bg.height/native+'px';
  if(!gl)return;
  // 굴절 재료는 2의 거듭제곱 크기로 만들어 밉맵을 쓴다: 가장자리에서 그림이 심하게 눌려도 계단이 안 생긴다
  const po=v=>Math.min(2048,2**Math.ceil(Math.log2(v*native*.8))),tmp=document.createElement('canvas'),art=document.createElement('canvas');
  art.width=po(W);art.height=po(H);const ax=art.getContext('2d');ax.imageSmoothingQuality='high';
  paint(tmp,native,false);
  [bg,tmp].forEach((c,i)=>{                    // 0: 날짜 있는 배경, 1: 날짜가 빠진 배경(열릴 때)
    ax.drawImage(c,0,0,W*native,H*native,0,0,art.width,art.height);gl.activeTexture(gl.TEXTURE0+i);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,art);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)});
  // 날짜만 따로 뽑은 그림
  const n=D.num,t=D.ttl,rx=n.x-6,ry=n.y-n.size*.8,rw=t.x+t.w+6-rx,rh=n.size*.8+14;
  tmp.width=Math.ceil(rw*native);tmp.height=Math.ceil(rh*native);
  const mx=tmp.getContext('2d');mx.fillRect(0,0,tmp.width,tmp.height);mx.setTransform(native,0,0,native,-rx*native,-ry*native);date(mx);
  gl.activeTexture(gl.TEXTURE2);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,gl.LUMINANCE,gl.UNSIGNED_BYTE,tmp);
  const cut=(n.x+n.w+t.x)/2;
  gl.uniform4f(U.uReg,rx,ry,tmp.width/native,tmp.height/native);
  gl.uniform4fv(U.uBox,[rx,ry,cut,ry+rh,cut,ry,rx+rw,t.y+7,cut,t.y+7,rx+rw,ry+rh]);
  gl.uniform2fv(U.uOrg,[n.x,n.y,t.x,t.y,t.x,t.y+31]);
  cv.width=Math.ceil(W*native);cv.height=Math.ceil(H*native);cv.style.width=cv.width/native+'px';cv.style.height=cv.height/native+'px';
  near=native;wide=Math.min(wide,native);cur=0;texOK=true;
}
/* 캔버스 크기는 그대로 두고 그리는 칸만 줄였다 늘린다: 도중에 바꿔도 메모리를 다시 잡지 않는다 */
let cur=0;
function res(s){
  if(s===cur)return;cur=s;
  gl.viewport(0,cv.height-Math.ceil(H*s),Math.ceil(W*s),Math.ceil(H*s));
  gl.uniform2f(U.uRes,W,H);gl.uniform1f(U.uS,s);gl.uniform1f(U.uTop,cv.height);
  cv.style.transform=s===native?'':`scale(${native/s})`;
}
function part(x0,y0,x1,y1){          // 유리가 있는 네모만 그린다
  x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(W,x1);y1=Math.min(H,y1);if(x1<=x0||y1<=y0)return;
  gl.scissor(Math.floor(x0*cur),Math.floor(cv.height-y1*cur),Math.ceil((x1-x0)*cur)+1,Math.ceil((y1-y0)*cur)+1);gl.drawArrays(gl.TRIANGLES,0,3);
}
/* 시작 전에 전체 화면 장면의 속도를 재 둔다. 셰이더 첫 컴파일도 여기서 끝난다 */
function tune(){
  const px=new Uint8Array(4),sync=()=>gl.readPixels(0,cv.height-1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  B.forEach(b=>Object.assign(b,{x:W/2,y:H/2,r:H}));S.full=1;   // 유리가 화면을 다 덮는 가장 무거운 장면
  for(const s of [native,2,1.6,1.3].filter((v,i)=>!i||v<native)){
    wide=s;for(let i=0;i<3;i++)draw();sync();
    const t=performance.now();for(let i=0;i<5;i++)draw();sync();
    if((performance.now()-t)/5<8)break;
  }
  S.full=0;
}

/* ── 상태와 움직임: 값이 바뀌는 동안에만 그린다 ── */
const S={pane:0,k:14,bez:26,disp:30,mag:0,white:0,hole:0,full:0,err:0,line:0,ink:0,sx:0,go:0,wave:0,wt:0};
const B=[0,1,2,3].map(()=>({x:0,y:0,r:0,f:0}));
const fb=new Float32Array(12),ff=new Float32Array(4);
function draw(){
  if(!gl||!texOK)return;
  res(S.full?wide:near);
  B.forEach((b,i)=>{
    const u=((S.wt/1.15-i*.13)%1+1)%1,hop=S.wt>i*.15&&u<.5?Math.sin(u*2*Math.PI)**2:0;
    fb[i*3]=b.x+S.sx;fb[i*3+1]=b.y-12*S.wave*hop;fb[i*3+2]=b.r;ff[i]=b.f});
  gl.uniform3fv(U.uB,fb);gl.uniform1fv(U.uF,ff);
  gl.uniform4f(U.uPane,G.px,G.py+G.ph/2+S.pane,G.pw/2,G.ph/2);gl.uniform1f(U.uPr,32);
  gl.uniform1f(U.uK,Math.max(S.k,.01));gl.uniform1f(U.uBez,S.white?Math.max(1,B[0].r-S.white):S.bez);gl.uniform1f(U.uDisp,S.white?Math.max(0,B[0].r-S.white)*.85:S.disp);gl.uniform1f(U.uMag,S.mag);
  gl.uniform1f(U.uWhite,S.white);gl.uniform1f(U.uHole,S.hole);gl.uniform1f(U.uLine,S.line);gl.uniform1f(U.uInk,S.ink);gl.uniform1f(U.uFull,S.full);gl.uniform1f(U.uErr,S.err);
  gl.uniform1i(U.uArt,S.full?1:0);
  const n=D.num,t=D.ttl,from=[n,t,{x:t.x,y:t.y+31}],h=D.home,k=h?S.go:0;
  const now3=from.map((a,i)=>k?[a.x+(h[i].x-a.x)*k,a.y+(h[i].y-a.y)*k,1+(h[i].s-1)*k]:[a.x,a.y,1]);
  // 요일은 월·일 아래에서 옆으로 옮겨 간다: 먼저 옆으로 비킨 뒤 올라와야 글자가 겹치지 않는다
  if(k)now3[2]=[now3[1][0]+(h[2].x-h[1].x)*(1-(1-k)**4),now3[1][1]+31+(h[2].y-h[1].y-31)*k**4,now3[2][2]];
  gl.uniform3fv(U.uNow,now3.flat());
  gl.uniform4fv(U.uCol,from.flatMap((a,i)=>h?[...h[i].c,1]:[0,0,0,0]));
  gl.uniform2f(U.uSkip,Math.max(...B.map(b=>b.y+b.r))+S.k*.5+42,G.py+S.pane-24);
  gl.disable(gl.SCISSOR_TEST);gl.clear(gl.COLOR_BUFFER_BIT);
  if(S.full){gl.drawArrays(gl.TRIANGLES,0,3);return}
  gl.enable(gl.SCISSOR_TEST);
  part(G.px-G.pw/2-32,G.py+S.pane-22,G.px+G.pw/2+32,G.py+G.ph+S.pane+42);
  const m=S.k*.5+30,xs=B.map(b=>b.x+S.sx),ys=B.map(b=>b.y),rs=B.map(b=>b.r),rr=Math.max(...rs)+m;
  part(Math.min(...xs)-rr,Math.min(...ys)-rr,Math.max(...xs)+rr,Math.max(...ys)+rr+12);
}
const bz=(a,b,c,d)=>t=>{if(t<=0)return 0;if(t>=1)return 1;let l=0,h=1,u=t;for(let i=0;i<14;i++){const x=3*(1-u)*(1-u)*u*a+3*(1-u)*u*u*c+u*u*u;x<t?l=u:h=u;u=(l+h)/2}return 3*(1-u)*(1-u)*u*b+3*(1-u)*u*u*d+u*u*u};
const ICE=bz(.16,.84,.24,1),SNAP=bz(.62,0,.18,1),SOFT=bz(.4,0,.3,1),LIN=t=>t;
let tw=[],raf=0,last=0,slow=0;
function to(o,k,v,ms,e=ICE,dl=0){tw=tw.filter(t=>t.o!==o||t.k!==k);tw.push({o,k,v,ms:still?1:ms,e,at:performance.now()+(still?0:dl),a:null});if(!raf){last=0;raf=requestAnimationFrame(tick)}}
function tick(t){
  if(last){const dt=t-last;
    // 도중에 느려지면 해상도를 낮춘다. 방울은 1.9배 밑으로는 안 내려서 계단이 안 보인다
    slow=dt>21&&dt<200?slow+1:Math.max(0,slow-.5);if(slow>4&&gl){if(S.full)wide=Math.max(1.2,wide*.8);else near=Math.max(Math.min(native,1.9),near*.86);slow=0}}
  last=t;
  const pane0=S.pane;
  tw=tw.filter(w=>{if(t<w.at)return true;if(w.a===null)w.a=w.o[w.k];const u=Math.min(1,(t-w.at)/w.ms);w.o[w.k]=w.a+(w.v-w.a)*w.e(u);return u<1});
  if(S.pane!==pane0)pad.style.transform=`translateY(${S.pane}px)`;
  draw();
  raf=tw.length?requestAnimationFrame(tick):0;
}
const wait=ms=>new Promise(r=>setTimeout(r,still?0:ms));

/* ── 1막: 렌즈 하나가 날짜를 훑고 내려와 네 방울로 갈라진다 ── */
let pin='',busy=false,run=0,over=false;
function intro(){
  tw=[];pin='';busy=false;const id=++run;
  Object.assign(S,{pane:G.ph+70,k:60,bez:62,disp:64,mag:.2,white:0,hole:0,full:0,err:0,line:1,ink:0,sx:0,go:0,wave:0,wt:0});
  const sx=G.x0+G.col*.94,sy=G.by*.16;
  B.forEach(b=>Object.assign(b,{x:sx,y:sy,r:0,f:0}));
  lock.className=gl?'':'nogl';bg.style.visibility='';cv.style.visibility='';msg.textContent='PIN 4자리';
  dots.forEach(d=>d.classList.remove('f'));
  pad.style.transform=`translateY(${S.pane}px)`;draw();
  const hy=G.by-84,hx=G.x0+G.col*.27;
  B.forEach(b=>{
    to(b,'r',58,520);to(b,'x',hx,760,SOFT);to(b,'y',hy,760,SOFT);
  });
  setTimeout(()=>{if(id!==run)return;
    B.forEach((b,i)=>{to(b,'x',G.px+(i-1.5)*G.gap,760,SNAP,Math.abs(i-1.5)*30);to(b,'y',G.by,620,SOFT);to(b,'r',G.r,640,SOFT)});
    to(S,'k',14,760,SOFT);to(S,'bez',26,640,SOFT);to(S,'disp',30,640,SOFT);to(S,'mag',0,500,SOFT);to(S,'ink',1,300,SOFT,60);to(S,'line',0,260,SOFT,160);
    to(S,'pane',0,820,ICE,120);
    setTimeout(()=>id===run&&lock.classList.add('in'),still?0:260);
  },still?0:700);
}

/* ── 2막: 숫자마다 방울이 흰 면으로 찬다 ── */
function press(k){
  if(busy)return;
  const el=pad.querySelector(`[data-k="${k}"]`);
  el.classList.add('dn');setTimeout(()=>el.classList.remove('dn'),90);
  try{navigator.vibrate&&navigator.vibrate(8)}catch{}
  if(k==='del'){if(pin){pin=pin.slice(0,-1);to(B[pin.length],'f',0,220,SOFT);dots[pin.length].classList.remove('f')}return}
  if(pin.length>3)return;
  const b=B[pin.length];to(b,'f',1,300);dots[pin.length].classList.add('f');pin+=k;
  msg.textContent='PIN 4자리';
  if(pin.length===4)submit();
}
async function submit(){
  busy=true;const id=run,code=pin;let end=false,waiting=false;
  const ask=check(code).then(v=>{end=true;return v});
  await wait(240);
  if(!end){                                    // 바로 답이 오면 건너뛰고, 늦을 때만 네 점이 차례로 뛴다
    await Promise.race([ask,wait(180)]);
    if(!end&&id===run){waiting=true;msg.textContent='확인하는 중';S.wt=0;S.wave=1;if(!still)to(S,'wt',12,12000,LIN)}
  }
  const v=await ask;if(id!==run)return;
  if(waiting){to(S,'wave',0,200,SOFT);await wait(210);if(id!==run)return;tw=tw.filter(t=>t.k!=='wt');S.wt=0}
  if(v.ok)return open();
  if(v.off)return empty('연결을 확인해 주세요');
  if(v.wait)return empty('15분 뒤에 다시 해 주세요');
  await wrong(v.gone?'이 기기 등록이 풀렸어요':`틀렸어요 · ${v.left}번 남음`);
  if(v.gone){busy=true;await wait(900);location.replace('/lock?next='+encodeURIComponent(here()))}
}
/* 틀린 게 아닐 때(연결 끊김·잠깐 막힘): 빨강 없이 비우기만 한다 */
async function empty(text){
  const id=run;msg.textContent=text;
  B.forEach((b,i)=>{to(b,'f',0,260,SOFT,(3-i)*45);dots[i].classList.remove('f')});
  await wait(420);if(id!==run)return;pin='';busy=false;
}
async function wrong(text){
  const id=run;msg.textContent=text;
  try{navigator.vibrate&&navigator.vibrate([20,50,20])}catch{}
  to(S,'err',1,120);
  for(const v of still?[]:[-15,12,-8,4,0]){to(S,'sx',v,72,SOFT);await wait(72)}
  await wait(200);if(id!==run)return;
  B.forEach((b,i)=>{to(b,'f',0,260,SOFT,(3-i)*45);dots[i].classList.remove('f')});
  await wait(420);if(id!==run)return;
  S.err=0;pin='';busy=false;
}

/* ── 3막: 네 방울이 하나로 합쳐져 화면 전체로 열린다 ── */
async function open(){
  const id=run;last=0;
  lock.classList.add('out');lock.classList.remove('in');
  aim();
  if(!gl||still){await lock.animate([{opacity:1},{opacity:0}],{duration:260,fill:'none'}).finished;return done()}
  const cx=G.px,cy=H*.46;
  to(S,'pane',G.ph+70,520,SNAP);
  B.forEach(b=>to(b,'x',cx,460,SNAP));
  to(S,'k',46,420,SOFT);
  await wait(300);if(id!==run)return;
  B.forEach(b=>{to(b,'y',cy,340,SOFT);to(b,'r',50,340,SOFT)});
  to(S,'bez',54,340,SOFT);to(S,'disp',52,340,SOFT);
  await wait(270);if(id!==run)return;
  // 여기서부터 유리 층이 배경까지 맡아 그리고, 가운데 구멍으로 다음 화면이 보인다
  const far=Math.hypot(Math.max(cx,W-cx),Math.max(cy,H-cy));
  const grown=B[0].r+S.k*.483;                 // 겹친 네 방울이 실제로 보이는 반지름
  tw=tw.filter(t=>t.o!==S||t.k!=='k');B.forEach(b=>b.r=grown);
  S.k=.01;S.ink=0;S.white=grown+2;S.full=1;draw();bg.style.visibility='hidden';
  const ms=760;
  // 굴절 띠 → 흰 띠 → 다음 화면, 세 원이 시간차로 번진다
  B.forEach(b=>to(b,'r',far+90,ms,SNAP));
  to(S,'white',far+20,ms,SNAP,50);
  to(S,'hole',far+20,ms,SNAP,150);
  to(S,'go',1,ms+100,SNAP,60);const head=document.querySelector('#b-brief .bf-head');if(head&&D.home)head.style.visibility='hidden';   // 날짜는 이 층이 옮기고, 도착하면 WS 글자와 바꾼다
  const stage=document.getElementById('stage');lock.classList.add('see');
  stage.animate([{transform:'scale(1.12)'},{transform:'none'}],{duration:ms+300,easing:'cubic-bezier(.3,0,.12,1)'});
  await wait(ms+180);if(id!==run)return;
  done();
}
function done(){
  tw=[];cancelAnimationFrame(raf);raf=0;over=true;
  const head=document.querySelector('#b-brief .bf-head');if(head)head.style.visibility='';
  const ext=gl&&gl.getExtension('WEBGL_lose_context');lock.remove();st.remove();root.classList.remove('sab-pin','sab-booting');delete root.dataset.lock;
  if(ext)ext.loseContext();
}

/* ── 입력 ── */
pad.addEventListener('pointerdown',e=>{const b=e.target.closest('button.k');if(b){e.preventDefault();press(b.dataset.k)}});
pad.addEventListener('click',e=>{const b=e.target.closest('button.k');if(b&&e.detail===0)press(b.dataset.k)});
addEventListener('keydown',e=>{if(over)return;e.stopImmediatePropagation();   // 뒤의 WS(1·2·3 키로 넘기기)가 PIN 숫자를 듣지 않게
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;if(/^\d$/.test(e.key))press(e.key);else if(e.key==='Backspace'){e.preventDefault();press('del')}},true);
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(over||(innerWidth===W&&innerHeight===H))return;build();if(!over&&!S.full){tw=[];B.forEach((b,i)=>Object.assign(b,{x:G.px+(i-1.5)*G.gap,y:G.by,r:G.r}));Object.assign(S,{pane:0,k:14,bez:26,disp:30,mag:0});pad.style.transform='';lock.classList.add('in');draw()}},140)});
cv.addEventListener('webglcontextlost',()=>{gl=null;lock.classList.add('nogl','in');S.pane=0;pad.style.transform=''});

addEventListener('visibilitychange',()=>{last=0;if(!document.hidden&&!over)draw()});

/* ── 시작 ── */
if(!initGL())gl=null;
build();
const F=document.fonts,need=Promise.all([F.load('400 100px "Instrument Serif"',dd),F.load('italic 36px "Instrument Serif"','Sabathia'),F.load('700 24px "Noto Serif KR"',`${dd}월${wd}`),F.load('400 11px Inter','ISSUE')]).catch(()=>{});
let started=false;
const go=()=>{if(started)return;started=true;build();if(gl)tune();intro()};
need.then(()=>{if(started){build();draw()}else go()});
setTimeout(go,1400);

/* 자정을 넘겨 돌아오면 날짜를 다시 그린다 */
addEventListener('visibilitychange',()=>{if(document.hidden||over||busy)return;if(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',day:'numeric'}).format(new Date())!==dd)location.reload()});
}catch(e){bail(e)}
})();
