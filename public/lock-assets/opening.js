// Sabathia WS 잠금 화면: 파티클 오프닝 (2026-12-26, 승찬님 아티팩트 'Sabathia 파티클 오프닝'을 옮김)
// 성운(NGC 5189 허블 사진) 입자 → 숫자마다 컨택트맵 1/4 → 맞으면 빛·글자·흩어짐 → WS. PIN 확인은 서버(/lock POST, JSON)
// 사진: NASA, ESA, Hubble Heritage Team
const SH={"vs": "precision highp float;\nattribute vec4 aG;            // 성운: 사진 속 자리 x,y · 난수 둘\nattribute vec4 aN;            // 성운: 사진 속 색 · 대각선 자리(0~1)\nattribute vec4 aM;            // 도착점 x,y · 몇 번째 묶음(0~3 지도, 4 글자, 5 가스) · 출발 순서\nattribute vec4 aC;            // 도착 색 · 도착 크기(지도 칸 기준)\nuniform float uT,uDpr,uIn,uW,uBurst,uFade,uSweep,uErr,uWpx;\nuniform float uStar,uPush;\nuniform vec2 uRes,uWord; uniform vec4 uGal,uQ,uE; uniform vec3 uMap;\nvarying vec4 vC; varying float vK,vS;\nvec4 wave(float r){vec4 x=(vec4(r)-uE*1.05)*9.;return exp(-x*x)*(1.-uE)*smoothstep(0.,.06,uE);}   // 빛의 메아리\nvoid main(){\n  float s=aG.w,s2=aG.z,s3=fract(s*131.7);\n  // 성운: 가운데 별에서 바깥으로 아주 천천히 밀려 나간다(실제 행성상 성운처럼)\n  float ph=fract(uT*(.028+.03*s2)+s),flow=.93+.14*ph,fl=smoothstep(0.,.2,ph)*(1.-smoothstep(.75,1.,ph));\n  vec2 c0=vec2(.02,-.05),v0=aG.xy-c0;float rr=length(v0);\n  // 태어남: 별 하나에서 가스가 터져 나와 제자리까지 간다. 넘치지도 되돌아오지도 않는다\n  float b=clamp((uIn*2.35-rr*1.1-pow(s,1.6)*.62)/1.,0.,1.);b=1.-(1.-b)*(1.-b)*(1.-b);\n  vec2 g=(c0+v0*flow*b)*uGal.zw;\n  g+=vec2(sin(uT*.31+aG.y*21.+s*2.),cos(uT*.27+aG.x*19.+s2*2.))*uGal.z*.005;\n  float word=step(3.5,aM.z)*step(aM.z,4.5),gas=step(4.5,aM.z),dp=s3*s3;\n  // 통과: 남은 가스가 앞으로 밀려와 화면 밖으로 지나간다\n  g=c0*uGal.zw+(g-c0*uGal.zw)*(1.+uPush*uPush*(.5+3.4*dp)*mix(.25,1.,gas))+uGal.xy;\n  // 도착점\n  float q=mix(dot(uQ,vec4(aM.z<.5,aM.z>.5&&aM.z<1.5,aM.z>1.5&&aM.z<2.5,aM.z>2.5&&aM.z<3.5)),uW,word)*(1.-gas);\n  float k=clamp((q-aM.w*.5)/.5,0.,1.);k=k*k*(3.-2.*k);\n  vec2 m=mix(uMap.xy+aM.xy*uMap.z,uWord+aM.xy,word),d=m-g,p=g+d*k;\n  p+=vec2(-d.y,d.x)*sin(3.14159*k)*(.05+.12*s2);\n  // 끝: 입자가 조용히 풀려 나간다\n  float an=s3*6.2832;\n  p+=vec2(cos(an),sin(an))*uBurst*(6.+uRes.y*.17*s*s2);\n  float cell=uMap.z/28.,big=pow(s2,9.);\n  float gs=uGal.z*(.0030+.0034*s2*s2+.008*big),ms=mix(aC.w*cell,uWpx,word);\n  gl_PointSize=max(1.,mix(gs*1.7*(1.+1.8*uPush*dp),ms,k)*uDpr);\n  gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);\n  // 숫자를 누를수록 성운이 왼쪽 위부터 차례로 옅어진다\n  float eaten=smoothstep(aN.w-.12,aN.w+.12,dot(uQ,vec4(.25))*1.24-.12);\n  float rest=1.-eaten*mix(.55,.93,gas);rest=mix(rest,.8,smoothstep(0.,.35,uPush)*gas);\n  vec3 gc=aN.rgb*(.80+.20*sin(uT*1.1+s*70.))*mix(1.,1.3,big)*rest*fl;\n  gc*=1.+1.6*dot(wave(rr),vec4(1.));gc*=1.-smoothstep(.4,1.,uPush)*gas;\n  float sw=exp(-pow((aM.x+aM.y-uSweep)*5.5,2.))*(1.-word);\n  vec3 mc=aC.rgb*(1.+.9*sw)+sw*.35*step(.5,aC.w*3.);\n  vec3 c=mix(gc*.66,mc,k)+aN.rgb*sin(3.14159*k)*1.1;\n  c=mix(c,vec3(1.,.36,.30)*max(c.r,max(c.g,c.b)),uErr*k);\n  float out_=1.-uBurst;\n  vC=vec4(c*uFade*max(b*b*smoothstep(0.,.7,b),k)*out_*mix(1.,out_,k),1.);vK=k*out_;vS=.3*(1.-gas)*(1.-word);\n  if(aM.z>6.5){              // 먼 별밭: 화면 전체에 깔린다\n    vec2 o=aG.xy*uRes,q0=uGal.xy+c0*uGal.zw;o=q0+(o-q0)*(1.+uPush*uPush*(.12+.5*s2));\n    gl_Position=vec4(o.x/uRes.x*2.-1.,1.-o.y/uRes.y*2.,0.,1.);gl_PointSize=(1.3+2.6*pow(s2,6.))*uDpr;\n    vC=vec4(mix(vec3(.62,.80,1.),vec3(1.,.82,.62),s)*(.10+.42*pow(s2,4.))*(.65+.35*sin(uT*(.6+s)+s*80.))*smoothstep(0.,.35,uIn)*uFade*(1.-uBurst),1.);vK=0.;vS=0.;return;\n  }\n  if(aM.z>5.5){              // 가운데 별\n    vec2 o=uGal.xy+c0*uGal.zw;vec4 e=exp(-uE*5.)*smoothstep(0.,.05,uE)*(1.-uE);\n    gl_Position=vec4(o.x/uRes.x*2.-1.,1.-o.y/uRes.y*2.,0.,1.);gl_PointSize=uGal.z*.62*uDpr;\n    vC=vec4(vec3(1.,.96,.88)*(uStar+.55*dot(e,vec4(1.))*step(.001,uStar)),1.);vS=1.;\n  }\n}", "gv": "precision highp float;attribute vec2 a;uniform vec2 uRes;uniform vec4 uGal;uniform float uPush;varying vec2 uv;\nvoid main(){float z=1.+uPush*uPush*1.9;vec2 c=vec2(.02,-.05),q=(a*.58-c)*z+c;uv=q+.5;vec2 p=uGal.xy+q*uGal.zw;\n  gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);}", "gf": "precision highp float;varying vec2 uv;uniform sampler2D uTex;uniform float uT,uIn,uPush,uBase,uErr,uFade;uniform vec4 uQ,uE;\nconst vec2 C=vec2(.52,.45);\nvec3 tx(vec2 p){return texture2D(uTex,clamp(p,.002,.998)).rgb;}\nvoid main(){\n  float b=clamp(uIn*1.7-.12,0.,1.);b=1.-(1.-b)*(1.-b)*(1.-b);if(b<.01||uBase<.004)discard;\n  vec2 d=uv-C;float z=1.+uPush*uPush*1.9;d/=z*max(b,.03);float r=length(d);vec2 p=C+d;float ed=min(min(p.x,1.-p.x),min(p.y,1.-p.y));if(ed<0.)discard;\n  // 흐름: 바깥으로 밀리면서 결을 따라 휘감긴다. 두 장을 엇갈려 섞어 이음매가 없다\n  vec2 f=d*.085+.011*vec2(sin(p.y*19.+uT*.21+2.*sin(p.x*8.)),cos(p.x*17.-uT*.18+2.*sin(p.y*9.)));\n  float a1=fract(uT*.052),a2=fract(a1+.5),w=abs(a1*2.-1.);\n  vec3 c=mix(tx(p-f*(a1-.5)),tx(p-f*(a2-.5)),w);\n  if(uPush>.01){vec2 s=d*uPush*.05;c=(c+tx(p-s)+tx(p-s*2.)+tx(p-s*3.))*.25;}    // 지나갈 때만 바깥으로 번진다\n  c=max(c-.035,0.)*1.04;c*=.62+.52*dot(c,vec3(.33));\n  vec4 x=(vec4(r)-uE*1.05)*7.;c*=1.+.75*dot(exp(-x*x)*(1.-uE)*smoothstep(0.,.06,uE),vec4(1.));\n  float dg=(d.x+.02+d.y-.05)*.75+.5;c*=1.-.96*smoothstep(dg-.16,dg+.16,dot(uQ,vec4(.25))*1.36-.18)*(1.-.5*smoothstep(0.,.3,uPush));\n  c=mix(c,vec3(1.,.34,.28)*dot(c,vec3(.4)),uErr*.7);\n  c*=uBase*smoothstep(0.,.085,ed)*(1.-smoothstep(.56,.70,r))*smoothstep(.45,.98,b)*(1.-smoothstep(.25,.85,uPush))*uFade;\n  gl_FragColor=vec4(1.-exp(-c*1.75),0.);                         // 밝은 곳도 색이 남게 눌러 준다\n}", "fs": "precision mediump float;varying vec4 vC;varying float vK,vS;\nvoid main(){vec2 v=gl_PointCoord*2.-1.;float r=dot(v,v);\n  if(vS>.5){float a=abs(v.x+v.y)*.707,b=abs(v.x-v.y)*.707,\n    l=exp(-r*650.)*1.6+exp(-r*90.)*.32+exp(-r*12.)*.09+(exp(-a*a*9000.-b*8.)+exp(-b*b*9000.-a*8.))*.34;\n    gl_FragColor=vec4(vC.rgb*l*(1.-smoothstep(.5,1.,r)),0.);return;}\n  float soft=exp(-r*3.2)*(1.-smoothstep(.7,1.,r)),hard=1.-smoothstep(.72,1.,r);\n  if(vS>.2)hard=mix(hard,1.-smoothstep(.86,1.,max(abs(v.x),abs(v.y))),vK);\n  gl_FragColor=vec4(vC.rgb*mix(soft*1.25,hard,vK),0.);}       // 알파 0 = 아래 화면에 빛을 더하기만 한다"};
{
const $=i=>document.getElementById(i),lock=$('lock'),sky=$('sky'),halo=$('halo'),cv=$('gl'),br=$('brand'),bn=$('bn'),bf=$('bf'),pad=$('pad'),msg=$('msg'),home=$('home'),au=$('au');
let CFG={};try{CFG=JSON.parse($('cfg').textContent)}catch{}
const MODE=CFG.mode==='setpin'?'setpin':'pin',NEXT=CFG.next||'/decide/ws',HINT=MODE==='setpin'?'새 PIN 4자리':'PIN 4자리';
let first='',err0=CFG.error||'';
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* 서버에 물어본다. PIN은 서버에서만 확인하고(해시 비교) 맞으면 오늘 쿠키를 받는다 */
let goCode=false;
async function verify(pin){
  if(MODE==='setpin'&&pin!==first){fail='두 번 넣은 PIN이 달라요. 처음부터';return false}
  const f=new FormData();f.set('next',NEXT);
  if(MODE==='setpin'){f.set('step','setpin');f.set('pin',first);f.set('pin2',pin)}else{f.set('step','pin');f.set('pin',pin)}
  let r;try{r=await fetch('/lock',{method:'POST',body:f,headers:{Accept:'application/json'},credentials:'same-origin',cache:'no-store'})}catch{fail='연결이 안 돼요. 다시 넣어 주세요';return false}
  let j={};try{j=await r.json()}catch{}
  if(j.ok)return true;
  fail=j.error||'다시 입력해 주세요';goCode=j.mode==='code';return false;
}
let fail='';

/* 컨택트맵: 지금 앱 로고와 같은 데이터(8Å 이내 거리 ×10, 위쪽 삼각형) */
const TRI=[[38,0,0,0,0,0,0,55,44,61,0,0,0,0,0,0,0,0,0,0,0,0,0,76,0,0,0],[37,0,0,0,0,57,40,62,0,79,69,0,0,0,0,0,0,0,0,0,0,0,54,49,0,0],[38,0,0,60,47,58,0,0,0,0,0,71,0,0,0,0,0,0,0,0,0,0,48,45,0],[38,68,50,62,0,0,0,0,0,0,0,0,80,0,0,0,0,0,0,0,0,0,52,47],[38,57,0,0,0,0,0,0,0,0,0,0,0,0,61,72,0,0,0,0,0,72,48],[38,0,0,0,0,0,0,0,0,0,0,0,80,76,0,0,0,0,0,0,0,0],[37,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[38,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[38,0,0,68,0,80,0,0,0,0,0,0,0,0,0,0,0,0,0],[39,71,54,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[38,56,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[37,51,0,0,0,0,0,0,0,0,0,0,79,0,0,0],[38,51,0,0,0,0,0,0,0,0,0,0,0,0,0],[38,52,0,0,0,0,0,0,0,0,0,77,0,0],[38,47,0,0,0,0,0,0,0,0,0,0,0],[38,49,0,0,0,0,0,0,0,0,0,0],[37,52,50,0,0,0,0,0,0,0,0],[38,55,0,0,0,0,0,0,0,0],[38,0,0,0,0,0,0,0,0],[38,0,0,0,0,0,78,62],[38,0,0,0,0,53,41],[38,0,0,56,44,65],[37,56,43,66,0],[38,65,0,0],[38,0,0],[38,0],[38],[]];
const n=28,mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),CR=[255,246,230],TL=[104,190,220],TD=[42,112,144],GO=[250,188,96],OR=[214,104,38],EM=[27,33,37];
/* 성운 사진의 색: 가운데 대각선은 크림빛, 대각선 둘레는 청록 가스, 멀리 떨어진 접촉은 금빛→주황 불꽃 */
const WH=[255,255,255],PA=[190,214,234],BA=[58,138,200],DP=[44,98,170],NV=[24,40,76];      // 홈에 도착했을 때의 원래 Sabathia 색
const cells=[];
for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const d=i===j?0:TRI[Math.min(i,j)][Math.abs(i-j)-1]/10,on=i===j||d>0,x=Math.min(1,Math.max(0,(d-3.8)/4.2));
  cells.push({i,j,on,c:i===j?CR:!on?EM:Math.abs(i-j)<=4?(x<.45?mix(CR,TL,x/.45):mix(TL,TD,(x-.45)/.55)):mix(GO,OR,x),
    f:i===j?WH:!on?NV:x<.35?mix(WH,PA,x/.35):x<.7?mix(PA,BA,(x-.35)/.35):mix(BA,DP,(x-.7)/.3)});
}

/* 키패드 */
pad.innerHTML=['1','2','3','4','5','6','7','8','9','','0','del'].map((k,i)=>k?`<button class="k" data-k="${k}" style="--i:${i}"${k==='del'?' aria-label="지우기"':''}>${k==='del'?'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg>':k}</button>`:'<span></span>').join('');

/* 배치 + 완성된 로고 그림(입자가 도착하면 이 선명한 그림으로 바뀐다) */
let W,H,G,dpr=1,IW=520,IH=555;
function measure(){
  W=innerWidth;H=innerHeight;
  const pw=Math.min(W-32,380),ph=Math.max(244,Math.min(H*.43,344)),py=H-ph-18,top=py-46;
  const map=Math.min(W*.6,top*.56,330);
  pad.style.cssText=`left:${(W-pw)/2}px;top:${py}px;width:${pw}px;height:${ph}px`;
  msg.style.top=py-38+'px';
  let x=bn.getContext('2d');const F1='700 100px "Inter Tight",Arial,sans-serif',F2='400 100px "Inter Tight",Arial,sans-serif',ls=(v)=>{if('letterSpacing' in x)x.letterSpacing=v+'px'};
  x.font=F1;ls(-3.5);const w1=x.measureText('Sabathia').width,cap=(x.measureText('S').actualBoundingBoxAscent||73)/100;
  x.font=F2;ls(-1);const w2=x.measureText('WS').width,tw=w1+26+w2;
  const m=Math.min(W*.84/(1.32+tw/(cap*100)),64),fs=m/cap,gap=m*.32,bw=m+gap+tw*fs/100;
  const S=Math.min(4,Math.max(2,devicePixelRatio||1)+1),pd=4;
  for(const [cv2,key,c1,c2] of [[bn,'c','#FFF6E6','#FABC60'],[bf,'f','#fff','#BED6EA']]){
    cv2.width=Math.ceil((bw+pd*2)*S);cv2.height=Math.ceil((m*1.3+pd*2)*S);cv2.style.width=cv2.width/S+'px';cv2.style.height=cv2.height/S+'px';
    x=cv2.getContext('2d');x.setTransform(S,0,0,S,pd*S,pd*S);const cs=m/n;
    for(const c of cells){const g=c.on?0:cs*.14;x.fillStyle=`rgb(${c[key].map(Math.round)})`;x.fillRect(c.j*cs+g/2,c.i*cs+g/2,cs-g,cs-g)}
    x.fillStyle=c1;x.font=F1.replace('100px',fs+'px');ls(-.035*fs);x.fillText('Sabathia',m+gap,m);
    x.fillStyle=c2;x.font=F2.replace('100px',fs+'px');ls(-.01*fs);x.fillText('WS',m+gap+(w1+26)*fs/100,m);
  }
  G={pw,ph,py,top,map,m,bw,pd,S,gx:W/2,gy:Math.max(top*.5,map*.5+34),nh:Math.min(top*1.12,W*1.22,760),bx:(W-bw)/2,by:Math.max(top*.5,map*.5+34)-m/2,wsX:gap+m+(w1+18)*fs/100,fs};
  G.nw=G.nh*IW/IH;
}
/* 글자를 점으로 */
function wordPoints(cnt,rnd){
  const d=bn.getContext('2d').getImageData(0,0,bn.width,bn.height).data,P=[];const from=Math.floor((G.pd+G.m*1.16)*G.S);
  for(let y=0;y<bn.height;y++)for(let x=from;x<bn.width;x++)if(d[(y*bn.width+x)*4+3]>130)P.push(x/G.S-G.pd,y/G.S-G.pd);
  const o=[];for(let i=0;i<cnt;i++){const k=Math.floor((i+rnd())/cnt*P.length/2)*2;o.push([P[k]??0,P[k+1]??0])}return o;
}

/* ── WebGL: 위치 계산은 전부 GPU가 한다. CPU는 숫자 스무 개만 넘긴다 ── */
let gl,U={},V={},N=0,bufs,pr,gas,quad,loc=[];const NW=2600,NG=7500,NS=280;
const uni=['uT','uDpr','uIn','uW','uBurst','uFade','uSweep','uErr','uWpx','uRes','uWord','uGal','uQ','uMap','uE','uStar','uPush'];
function initGL(){
  gl=cv.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,powerPreference:'high-performance'});if(!gl)return false;
  const sh=(t,i)=>{const o=gl.createShader(t);gl.shaderSource(o,SH[i]);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o},p=gl.createProgram();
  gl.attachShader(p,sh(gl.VERTEX_SHADER,'vs'));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'fs'));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))return false;
  gl.useProgram(p);uni.forEach(u=>U[u]=gl.getUniformLocation(p,u));
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE);      // 스크린 합성: 겹쳐도 하얗게 타지 않는다
  pr=p;gl.clearColor(0,0,0,0);
  bufs=['aG','aM','aC','aN'].map(k=>{const b=gl.createBuffer(),l=gl.getAttribLocation(p,k);gl.bindBuffer(gl.ARRAY_BUFFER,b);loc.push(l);return b});
  gas=gl.createProgram();gl.attachShader(gas,sh(gl.VERTEX_SHADER,'gv'));gl.attachShader(gas,sh(gl.FRAGMENT_SHADER,'gf'));gl.linkProgram(gas);
  if(!gl.getProgramParameter(gas,gl.LINK_STATUS))return false;
  for(const u of ['uRes','uGal','uPush','uT','uIn','uBase','uErr','uFade','uQ','uE'])V[u]=gl.getUniformLocation(gas,u);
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
  for(const c of cells){const q=Math.min(3,Math.floor((c.i+c.j)/2/n*4)),k=c.on?SUB:1;
    for(let a=0;a<k;a++)for(let b=0;b<k;b++){
      M.push((c.j+.5+(c.on?((b+.5)/k-.5)*.86:0))/n-.5,(c.i+.5+(c.on?((a+.5)/k-.5)*.86:0))/n-.5,q,rnd());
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
  const NN=[];src.forEach(s=>{GA.push(s[0],s[1],rnd(),rnd());NN.push(s[2],s[3],s[4],Math.min(1,Math.max(0,(s[0]+s[1])*.75+.5)))});
  for(let i=N-NS;i<N;i++){GA[i*4]=rnd();GA[i*4+1]=rnd()}
  [GA,M,C,NN].forEach((d,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,bufs[i]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW)});
}
function size(){dpr=Math.min(dpr,devicePixelRatio||1);cv.width=Math.ceil(W*dpr);cv.height=Math.ceil(H*dpr);gl.viewport(0,0,cv.width,cv.height)}

/* ── 상태 ── */
const S={gy:0,in:0,q0:0,q1:0,q2:0,q3:0,w:0,base:0,star:0,push:0,e0:0,e1:0,e2:0,e3:0,burst:0,fade:1,sweep:-1.6,err:0,mx:0,my:0,ms:0};
let T=0;
function draw(){
  if(!gl)return;gl.clear(gl.COLOR_BUFFER_BIT);if(S.burst>=1||S.fade<=0)return;
  // 1) 가스
  gl.useProgram(gas);for(const l of loc.slice(1))gl.disableVertexAttribArray(l);
  const ga=gl.getAttribLocation(gas,'a');gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(ga);gl.vertexAttribPointer(ga,2,gl.FLOAT,false,0,0);
  gl.uniform2f(V.uRes,W,H);gl.uniform4f(V.uGal,G.gx,G.gy,G.nw,G.nh);gl.uniform4f(V.uQ,S.q0,S.q1,S.q2,S.q3);gl.uniform4f(V.uE,S.e0,S.e1,S.e2,S.e3);
  gl.uniform1f(V.uT,T);for(const [u,k] of [['uPush','push'],['uIn','in'],['uBase','base'],['uErr','err'],['uFade','fade']])gl.uniform1f(V[u],S[k]);
  if(S.base>.004)gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  // 2) 입자
  gl.useProgram(pr);loc.forEach((l,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,bufs[i]);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,0,0)});
  gl.uniform1f(U.uT,T);gl.uniform1f(U.uDpr,dpr);gl.uniform2f(U.uRes,W,H);
  gl.uniform4f(U.uGal,G.gx,G.gy,G.nw,G.nh);gl.uniform4f(U.uQ,S.q0,S.q1,S.q2,S.q3);gl.uniform4f(U.uE,S.e0,S.e1,S.e2,S.e3);
  gl.uniform3f(U.uMap,S.mx,S.my,S.ms);gl.uniform2f(U.uWord,G.bx,G.by);gl.uniform1f(U.uWpx,Math.max(1.5,G.fs*.042));
  for(const [u,k] of [['uIn','in'],['uW','w'],['uBurst','burst'],['uFade','fade'],['uSweep','sweep'],['uErr','err'],['uStar','star'],['uPush','push']])gl.uniform1f(U[u],S[k]);
  gl.drawArrays(gl.POINTS,0,N);
}
const bz=(a,b,c,d)=>t=>{if(t<=0)return 0;if(t>=1)return 1;let l=0,h=1,u=t;for(let i=0;i<14;i++){const x=3*(1-u)*(1-u)*u*a+3*(1-u)*u*u*c+u*u*u;x<t?l=u:h=u;u=(l+h)/2}return 3*(1-u)*(1-u)*u*b+3*(1-u)*u*u*d+u*u*u};
const ICE=bz(.16,.84,.24,1),SNAP=bz(.7,0,.16,1),SOFT=bz(.4,0,.3,1),FLOW=bz(.5,0,.12,1),LIN=t=>t;
let tw=[],raf=0,last=0,log=null,slow=0;
const to=(k,v,ms,e=ICE,dl=0)=>{tw=tw.filter(t=>t.k!==k);tw.push({k,v,ms:still?1:ms,e,at:performance.now()+(still?0:dl),a:null})};
function tick(t){
  raf=requestAnimationFrame(tick);
  const dt=last?t-last:16;last=t;T+=Math.min(dt,50)/1000;
  if(log)log.push(dt);
  slow=dt>21&&dt<200?slow+1:Math.max(0,slow-.5);          // 느려지면 해상도부터 낮춘다
  if(slow>5&&dpr>1.25&&gl){dpr=Math.max(1.25,dpr*.82);size();slow=0}
  tw=tw.filter(w=>{if(t<w.at)return true;if(w.a===null)w.a=S[w.k];const u=Math.min(1,(t-w.at)/w.ms);S[w.k]=w.a+(w.v-w.a)*w.e(u);return u<1});
  draw();
}
const run=()=>{if(!raf){last=0;raf=requestAnimationFrame(tick)}},stop=()=>{cancelAnimationFrame(raf);raf=0};
const BASE=1,STAR=.5,dim=()=>{to('star',STAR*(1-.25*pin.length),1200,SOFT)};
const wait=ms=>new Promise(r=>setTimeout(r,still?0:ms));

/* ── 잠금 ── */
let pin='',busy=false,id=0;
function intro(){
  id++;tw=[];pin='';busy=false;try{au.pause();au.currentTime=0}catch{}
  Object.assign(S,{in:0,q0:0,q1:0,q2:0,q3:0,w:0,base:0,star:0,push:0,e0:0,e1:0,e2:0,e3:0,burst:0,fade:1,sweep:-1.6,err:0,gy:G.gy,mx:G.gx,my:G.gy,ms:G.map});
  for(const e of [home,br,bn,bf,sky])e.getAnimations().forEach(a=>a.cancel());
  home.inert=true;lock.hidden=false;lock.className='';first='';say(err0||HINT,!!err0);err0='';
  const me=id;S.star=.001;to('star',1.5,650,bz(.5,0,.2,1),80);to('in',1,3000,bz(.3,.05,.6,1),420);to('base',BASE,700,SOFT,350);run();
  setTimeout(()=>me===id&&!pin&&to('star',STAR,1500,SOFT),still?0:900);
  setTimeout(()=>me===id&&lock.classList.add('in'),still?0:700);
}
function say(t,bad){msg.className=bad?'bad':'';msg.textContent=t}
function press(k){
  if(busy)return;
  const el=pad.querySelector(`[data-k="${k}"]`);el.classList.add('dn');setTimeout(()=>el.classList.remove('dn'),90);
  try{navigator.vibrate&&navigator.vibrate(8)}catch{}
  if(k==='del'){if(pin){pin=pin.slice(0,-1);to('q'+pin.length,0,950,FLOW);dim()}return}
  if(pin.length>3)return;
  if(!pin&&msg.className)say(first?'한 번 더 넣어 주세요':HINT);
  to('q'+pin.length,1,1300,bz(.3,0,.2,1));
  S['e'+pin.length]=0;to('e'+pin.length,1,1500,bz(.2,.3,.5,1));      // 별빛이 가스를 훑고 퍼진다
  pin+=k;dim();if(pin.length===4)(MODE==='setpin'&&!first?again():submit());
}
/* PIN 정하기: 첫 4자리를 받고 입자를 되돌린 뒤 한 번 더 받는다(쉬운 PIN은 여기서 바로 알려 준다) */
const weak=p=>/^(\d)\1{3}$/.test(p)||'0123456789'.includes(p)||'9876543210'.includes(p);
async function again(){
  busy=true;const me=id,p=pin;await wait(700);if(me!==id)return;
  if(weak(p)){fail='너무 쉬운 PIN이에요. 다른 숫자로';return wrong()}
  first=p;say('한 번 더 넣어 주세요');
  to('base',BASE,1300,SOFT);to('star',STAR,1300,SOFT);[3,2,1,0].forEach((i,o)=>to('q'+i,0,1000,FLOW,o*40));await wait(780);if(me!==id)return;
  pin='';busy=false;
}
async function submit(){
  busy=true;const me=id,code=pin,ok=await verify(code).catch(()=>false);if(me!==id)return;
  if(ok&&sound)au.play().catch(()=>{});
  await wait(900);if(me!==id)return;
  ok?open():wrong();
}
async function wrong(){
  const me=id;say(fail||'다시 입력해 주세요',true);fail='';if(MODE==='setpin')first='';try{navigator.vibrate&&navigator.vibrate([20,50,20])}catch{}
  to('err',1,260,SOFT);
  await wait(460);if(me!==id)return;
  to('base',BASE,1300,SOFT);to('star',STAR,1300,SOFT);[3,2,1,0].forEach((i,o)=>to('q'+i,0,1000,FLOW,o*40));await wait(780);if(me!==id)return;
  to('err',0,200);pin='';busy=false;
  if(goCode)location.replace('/lock?next='+encodeURIComponent(NEXT));       // 등록이 풀렸으면 긴 비밀번호 화면으로
}

/* ── 열림: 빛 → 작아지며 글자 → 흩어지며 홈 ── */
let fin=null;
/* 식음: 성운색이 왼쪽부터 원래 Sabathia 색으로 바뀐다 */
const cool=(ms,dl=0)=>{bf.animate([{maskPosition:'100% 0',webkitMaskPosition:'100% 0'},{maskPosition:'0% 0',webkitMaskPosition:'0% 0'}],{duration:ms,delay:dl,easing:'cubic-bezier(.4,0,.4,1)',fill:'both'});
  bn.animate([{opacity:1},{opacity:0}],{duration:1,delay:dl+ms,fill:'both'})};
async function open(){
  const me=id;log=[];lock.classList.add('out');lock.classList.remove('in');
  const slot=$('slot').getBoundingClientRect(),k=22/G.m;
  const at=(x,y,s)=>`translate(${x-G.pd*s}px,${y-G.pd*s}px) scale(${s})`,A=at(G.bx,G.by,1),B=at(slot.left,slot.top,k);
  fin=()=>{fin=null;id++;tw=[];S.burst=1;draw();br.getAnimations().forEach(a=>a.cancel());br.animate([{opacity:1,transform:B},{opacity:1,transform:B}],{duration:1,fill:'forwards'});cool(1);
    home.animate([{opacity:1},{opacity:1}],{duration:1,fill:'forwards'});done()};
  if(!gl||still)return fin();
  to('sweep',1.6,1100,LIN);
  await wait(470);if(me!==id)return;
  to('push',1,1900,bz(.45,0,.75,.8));
  to('mx',G.bx+G.m/2,1150,FLOW);to('ms',G.m,1150,FLOW);   // 높이는 그대로, 왼쪽으로 한 번에
  to('w',1,1550,bz(.4,0,.25,1),260);
  await wait(1640);if(me!==id)return;
  br.animate([{opacity:0,transform:A},{opacity:1,transform:A}],{duration:320,easing:'linear',fill:'forwards'});
  to('burst',1,1150,bz(.35,0,.35,1),120);            // 글자가 선명해진 자리에서 입자가 먼저 풀리고
  cool(1150,260);
  await wait(520);if(me!==id)return;                 // 그다음 로고가 떠난다
  br.animate([{opacity:1,transform:A},{opacity:1,transform:B}],{duration:1050,easing:'cubic-bezier(.5,0,.12,1)',fill:'forwards'});
  sky.animate([{opacity:1},{opacity:0}],{duration:900,easing:'cubic-bezier(.4,0,.4,1)',fill:'forwards'});
  home.animate([{opacity:0},{opacity:1}],{duration:850,delay:250,easing:'cubic-bezier(.3,0,.3,1)',fill:'both'});
  await wait(1130);if(me!==id)return;fin=null;done();
}
function done(){
  stop();lock.hidden=true;if(gl)gl.clear(gl.COLOR_BUFFER_BIT);log=null;
  try{sessionStorage.setItem('sab-opened','1')}catch{}                      // WS의 부팅 화면은 건너뛴다(방금 열었으니)
  location.replace(NEXT);
}

/* ── 입력 ── */
let sound=true;try{sound=localStorage.getItem('sab-snd')!=='0'}catch{}
$('snd').textContent=sound?'소리 켬':'소리 끔';$('snd').setAttribute('aria-pressed',sound);
pad.addEventListener('pointerdown',e=>{const b=e.target.closest('.k');if(b&&!busy){e.preventDefault();e.stopPropagation();press(b.dataset.k)}});
pad.addEventListener('click',e=>{const b=e.target.closest('.k');if(b&&e.detail===0)press(b.dataset.k)});
lock.addEventListener('pointerdown',()=>fin&&fin());          // 여는 도중 아무 데나 누르면 바로 홈
$('snd').addEventListener('click',e=>{sound=!sound;try{localStorage.setItem('sab-snd',sound?'1':'0')}catch{};e.target.textContent=sound?'소리 켬':'소리 끔';e.target.setAttribute('aria-pressed',sound)});
addEventListener('keydown',e=>{if(lock.hidden||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;if(/^\d$/.test(e.key))press(e.key);else if(e.key==='Backspace'){e.preventDefault();press('del')}});
addEventListener('pageshow',e=>{if(e.persisted){build();intro()}});
addEventListener('visibilitychange',()=>{document.hidden?stop():lock.hidden||run()});
const build=()=>{if(!photo&&halo.naturalWidth)readPhoto();measure();if(gl&&photo){size();seed()}};
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(innerWidth===W&&Math.abs(innerHeight-H)<90)return;if(busy)return;const h=lock.hidden;build();if(!h){if(!pin)intro();else Object.assign(S,{gy:G.gy,mx:G.gx,my:G.gy,ms:G.map})}else{const s=$('slot').getBoundingClientRect(),k=22/G.m;br.getAnimations().forEach(a=>a.cancel());cool(1);br.style.opacity=1;br.style.transform=`translate(${s.left-G.pd*k}px,${s.top-G.pd*k}px) scale(${k})`}},150)});

if(!initGL())gl=null;
dpr=Math.min(devicePixelRatio||1,2);
const go=()=>{build();br.style.opacity=0;intro()};
Promise.all([halo.decode().catch(()=>{}),Promise.race([Promise.all([document.fonts.load('700 100px "Inter Tight"','S'),document.fonts.load('400 100px "Inter Tight"','S')]).catch(()=>{}),new Promise(r=>setTimeout(r,1500))])]).then(go);
window.__p={S,press,get N(){return N}};
}
