/* 펭귄과 그리기 도구. 브리핑·브리프가 같이 쓴다. 쓰기 전에 L(배치)과 CAPS(자막)를 정한다. */
let L={W:1080,H:1920,FLOOR:1560,cap:[1752,1706],lim:930},W=1080,H=1920,CAPS=[];
const C={blue:'#00639B',navy:'#06283D',pale:'#D9EAF3',white:'#FFFFFF',sun:'#F5B82E',red:'#E5402B',sky:'#63BDEB',grey:'#8FA3B0',ink:'#141416'};
const PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,u)=>a+(b-a)*u;
const E={io:x=>x<.5?16*x**5:1-((-2*x+2)**5)/2,out:x=>1-(1-x)**4,in:x=>x**4,soft:x=>.5-.5*cos(PI*x),lin:x=>x};
const seg=(t,a,b,e='io')=>E[e](clamp((t-a)/(b-a)));
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const rng=s=>{let a=typeof s==='string'?hash(s):s;return()=>{a|=0;a=a+0x6D2B79F5|0;let z=Math.imul(a^a>>>15,1|a);z=z+Math.imul(z^z>>>7,61|z)^z;return((z^z>>>14)>>>0)/4294967296}};
const mix=(a,b,u)=>{const p=h=>h[0]==='#'?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):h.match(/\d+/g).map(Number),x=p(a),y=p(b);return`rgb(${x.map((v,i)=>Math.round(lerp(v,y[i],u))).join()})`};
let g;
const disc=(x,y,r,c)=>{if(r<=0)return;g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
const line=(pts,w,c,cap='round')=>{g.strokeStyle=c;g.lineWidth=w;g.lineCap=cap;g.lineJoin='round';g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke()};
const at=(x,y,s,r,f)=>{g.save();g.translate(x,y);g.rotate(r);g.scale(s,s);f();g.restore()};
const pill=(w,h,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(-w/2,-h/2,w,h,h/2);g.fill()};

/* ───── 아델리펭귄 (승찬이 그린 캐릭터). 바닥 0, 위로 음수, 오른쪽을 봄. 색 없음, 얇은 잉크 선 ───── */
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],rot=(v,d)=>{const a=d*PI/180;return[v[0]*cos(a)-v[1]*sin(a),v[0]*sin(a)+v[1]*cos(a)]};
function cat(p,cl,n=6){const o=[],N=p.length,ix=i=>cl?p[(i+N)%N]:p[clamp(i,0,N-1)];for(let i=0;i<(cl?N:N-1);i++){const a=ix(i-1),b=ix(i),c=ix(i+1),d=ix(i+2);for(let j=0;j<n;j++){const t=j/n,u=t*t,v=u*t;o.push([0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*u+(3*b[k]-a[k]-3*c[k]+d[k])*v)))}}if(!cl)o.push(p[N-1]);return o}
function wob(p,cl,id,amp){const q=rng(id),n=p.length;let L=0;for(let i=1;i<n;i++)L+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);const k1=cl?Math.max(2,Math.round(L/150)):L/150,k2=cl?Math.max(3,Math.round(L/60)):L/60,a=q()*6,b=q()*6;
 return p.map((z,i)=>{const s=cl?p[(i-1+n)%n]:p[Math.max(0,i-1)],e=cl?p[(i+1)%n]:p[Math.min(n-1,i+1)],dx=e[0]-s[0],dy=e[1]-s[1],l=Math.hypot(dx,dy)||1,u=i/n;let f=amp*(.7*sin(TAU*k1*u+a)+.3*sin(TAU*k2*u+b));if(!cl)f*=sin(PI*u);return[z[0]-dy/l*f,z[1]+dx/l*f]})}
let HALO=0;
const tr=(p,cl)=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));if(cl)g.closePath()};
function ink(p,cl,id,w,fill,amp=1.1,col=C.ink){p=wob(cat(p,cl),cl,id,amp);g.lineCap=g.lineJoin='round';if(HALO){if(cl){tr(p,1);g.strokeStyle='#fff';g.lineWidth=11;g.stroke()}return p}
 if(fill){g.fillStyle=fill;tr(p,cl);g.fill()}if(!w)return p;g.strokeStyle=col;
 if(cl&&fill===C.ink){tr(p,1);g.lineWidth=w;g.stroke();return p}
 const a=rng(id+'w')()*6,n=p.length,m=cl?n:n-1,st=3;for(let i=0;i<m;i+=st){const u=i/n;let k=1+.28*sin(TAU*(cl?2:1.5)*u+a);if(!cl)k*=.55+.45*Math.min(1,Math.min(u+.05,1-u)*6);g.lineWidth=w*k;g.beginPath();g.moveTo(...p[i]);for(let j=1;j<=st&&i+j<=m;j++)g.lineTo(...p[(i+j)%n]);g.stroke()}return p}
/* 몸은 척추를 따라 휘고(rot, arch, hb), 엎드리면 배가 바닥에 눌린다(press). 모든 점은 몸 좌표 → 화면 좌표로 옮긴 뒤 그린다. */
const RAD=PI/180,sm=x=>{x=clamp(x);return x*x*(3-2*x)},HEAD=.72;
const PB={body:[[-50,-300],[-24,-325],[18,-329],[48,-312],[59,-284],[55,-258],[56,-236],[74,-200],[92,-150],[93,-96],[76,-46],[36,-21],[-16,-19],[-58,-31],[-82,-70],[-89,-124],[-80,-180],[-63,-226],[-55,-250],[-57,-278]],
edge:[[57,-250],[34,-240],[6,-212],[-10,-164],[-13,-104],[-6,-54],[10,-16]],
flip:[[12,-6],[17,24],[12,66],[0,104],[-12,122],[-19,112],[-18,70],[-14,28],[-6,-4]],
foot:[[-7,-12],[9,-12],[17,-6],[31,-1],[29,4],[17,3],[13,7],[4,4],[-4,7],[-11,3],[-10,-4]]};
function rig(o){const a0=(o.rot||0)*RAD,ar=(o.arch||0)*RAD,hb=(o.hb||0)*RAD,cr=o.crouch||0,br=o.breath||0,p=Math.max(0,o.press||0),dg=o.drag||0;
 const th=h=>a0+ar*sm((h-50)/170)+hb*sm((h-185)/95),S=[[0,0]];for(let h=0;h<360;h+=10){const a=th(h+5),q=S[S.length-1];S.push([q[0]+10*sin(a),q[1]-10*cos(a)])}
 const raw=q=>{let x=q[0],h=-q[1];if(h>238){const k=lerp(1,HEAD,sm((h-238)/26));x=4+(x-4)*k;h=238+(h-238)*k}
  x*=1-.1*Math.exp(-(((h-236)/24)**2));if(x>0)x*=1+.03*br*Math.exp(-(((h-110)/60)**2));x*=1+.07*cr*Math.exp(-(((h-80)/80)**2));h*=1-.1*cr;
  const a=th(h),i=clamp(Math.floor(h/10),0,35),f=h<0?h/10:h/10-i,b=S[i],c=S[i+1]||b;return[lerp(b[0],c[0],f)+x*cos(a),lerp(b[1],c[1],f)+x*sin(a)]};
 const B=cat(PB.body,1,2).map(raw);let my=-1e9;B.forEach(q=>my=Math.max(my,q[1]));const lift=o.air?0:Math.max(0,my-p),sx=-135*sin(a0),cx=sx+150*sin(a0);
 const T=q=>{let[x,y]=raw(q);x+=sx;y-=lift;if(p>.5&&y>-p*2){const n=Math.exp(-(((y+p*.6)/(p*1.1))**2));x+=clamp((x-cx)/130,-.45,1.2)*p*.6*n-dg*n;if(y>-p){const u=clamp((y+p)/(2*p));y=-p+p*(2*u-u*u)}}return[x,y]};
 return{T,th:h=>th(h)}}
function penguin(x,y,s,o,id){const w=2.4,K=C.ink,R=rig(o),T=R.T,M=a=>a.map(T),sl=sm(((o.rot||0)-15)/60),wind=o.wind||0;
 const put=(q,a,kx,ky,f)=>{const z=T(q);g.save();g.translate(z[0],z[1]);g.rotate(a);g.scale(kx,ky);f();g.restore()};
 const l2=(l,k,lw,c='#fff',am=.4)=>ink(M([[l[0],l[1]],[l[2],l[3]]]),0,id+k,lw,0,am,c);
 const pass=()=>{
  {const a=(o.tail||0)-48*sl,q=z=>add([-50,-46],rot([z[0]+50,z[1]+46],a));ink(M([[-58,-66],[-92,-34],[-122,-9],[-104,-7],[-76,-16],[-44,-26]].map(q)),1,id+'tl',w,K,.6);if(!HALO){ink(M([[-100,-22],[-84,-26]].map(q)),0,id+'t1',1.5,0,.3,'#fff');ink(M([[-94,-14],[-74,-22]].map(q)),0,id+'t2',1.5,0,.3,'#fff')}}
  [0,1].forEach(i=>{const d=o.step?o.step[i]:[0,0,0],k=o.kick?o.kick[i]:[0,0],b=T([[-12,6][i],-20]),up=[[-26,34][i]+d[0],d[1]-6,d[2]||0],dn=[b[0]-8-24*k[1],lerp(o.air?b[1]:Math.min(b[1],-24),-15,k[0]),lerp(158,104,k[0])];
   const fx=lerp(up[0],dn[0],sl),fy=lerp(up[1],dn[1],sl);if(sl>.3){const L=[[b[0]+16,b[1]+4],[fx+2,fy]];line(L,HALO?22:15,HALO?'#fff':K);if(!HALO)line(L,10.5,'#fff')}
   g.save();g.translate(fx,fy);g.rotate(lerp(up[2],dn[2],sl)*RAD);ink(PB.foot,1,id+'ft'+i,w,'#fff',.4);ink([[6,-5],[12,2]],0,id+'fa'+i,1.5,0,.2);ink([[0,-4],[1,3]],0,id+'fb'+i,1.5,0,.2);g.restore()});
  put([lerp(74,14,sl),-196],R.th(196)+((o.far!==undefined?o.far:-(o.flap||0))*1-12*(1-sl)-(o.point||0))*RAD,-.8,.84,()=>ink(PB.flip,1,id+'ff',w/.82,K,.5));
  const B=M(PB.body),P=ink(B,1,id+'bd',0,'#fff',1.1);
  if(!HALO){const ed=wob(cat(M(PB.edge),0),0,id+'ed',.9);g.save();tr(P,1);g.clip();g.beginPath();ed.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));[[10,30],[-60,30],[-115,0]].forEach(q=>g.lineTo(...T(q)));for(let h=40;h<=345;h+=20)g.lineTo(...T([-115,-h]));[[-60,-352],[20,-352],[95,-345],[110,-300],[100,-256]].forEach(q=>g.lineTo(...T(q)));g.closePath();g.fillStyle=K;g.fill();g.restore();ink(B,1,id+'bd',w,0,1.1);
   [[34,-150],[56,-138],[42,-112],[64,-98],[30,-84],[52,-66]].forEach((p,i)=>ink(M([[-4,-2],[0,2.4],[4.4,-1.6]].map(q=>add(p,q))),0,id+'f'+i,1.6,0,.2));
   [[-68,-168,-64,-146],[-74,-120,-70,-96],[-66,-72,-60,-54]].forEach((l,i)=>l2(l,'b'+i,1.5));
   if(o.press>8)[[70,-172,82,-158],[80,-60,70,-48]].forEach((l,i)=>l2(l,'pr'+i,1.8,K,.3))}
  if(o.scarf){const b=T([-50,-236]),a=(wind*52+(o.flut||0))*RAD,q=z=>add(b,rot(z,a/RAD)),F=(o.flut||0)*.6;
   ink([[-6,-4],[4,14],[24,14],[14,44],[-14,84+F],[-40,76+F],[-22,38]].map(q),1,id+'st',w,'#fff',.6);if(!HALO)[[-26,58+F*.7,-2,66+F*.7],[-34,69+F,-8,76+F]].forEach((l,i)=>ink([q([l[0],l[1]]),q([l[2],l[3]])],0,id+'ss'+i,1.8,0,.3));
   ink(M([[-66,-262],[-22,-246],[30,-245],[62,-260],[72,-238],[38,-216],[-18,-213],[-74,-232]]),1,id+'sc',w,'#fff',.6);if(!HALO)[[-46,-251,-52,-224],[-20,-244,-22,-215],[8,-244,10,-215],[38,-248,44,-220]].forEach((l,i)=>l2(l,'sk'+i,1.8,K,.3))}
  put([-34,-204],R.th(200)+(8+(o.flap||0))*RAD,1,1,()=>{if(!HALO){tr(wob(cat(PB.flip,1),1,id+'fn',.5),1);g.strokeStyle='#fff';g.lineWidth=7;g.lineJoin='round';g.stroke()}ink(PB.flip,1,id+'fn',w,K,.5);if(!HALO)ink([[4,14],[4,50],[-4,88]],0,id+'fl',1.5,0,.5,'#fff')});
  put([56,-284],R.th(280),.9,.9,()=>{ink([[-4,-9],[11,-11],[27,-18],[21,-3],[1,8]],1,id+'bk',w,K,.3);
   if(o.card>0){g.translate(22,-14);g.rotate(.14);g.scale(o.card,o.card);const A=[[-6,-6],[50,-6],[50,60],[-6,60]];if(HALO){g.strokeStyle='#fff';g.lineWidth=11;g.lineJoin='round';g.strokeRect(-6,-6,56,66)}else{g.fillStyle='#fff';g.fillRect(-6,-6,56,66);A.forEach((q,i)=>ink([q,A[(i+1)%4]],0,id+'c'+i,2.2,0,.5));[[6,10,38],[6,24,34],[6,38,26]].forEach((l,i)=>ink([[l[0],l[1]],[l[2],l[1]]],0,id+'cl'+i,1.8,0,.4))}}});
  if(!HALO)put([26,-289],R.th(285),.88,.88,()=>{if(o.eye)ink(o.eye==='happy'?[[-10,4],[0,-6],[10,4]]:[[-9,-1],[0,4],[9,-1]],0,id+'e',2.8,0,.3,'#fff');
   else{ink(Array.from({length:9},(_,i)=>[10.5*cos(i/9*TAU),10*sin(i/9*TAU)]),1,id+'er',0,'#fff',.3);disc(1.4+(o.look?o.look[0]:0),o.look?o.look[1]:0,4.8,K)}})};
 g.save();g.translate(x,y);g.scale(s,s);if(o.slope)g.rotate(o.slope);HALO=1;pass();HALO=0;pass();g.restore()}

const PENG=(c,...a)=>{g=c;penguin(...a)}; // 자기 g 를 따로 쓰는 파일용
/* ───── 움직임. 실제 아델리펭귄의 동작을 본떴다. 돌려주는 값은 penguin 의 pose ───── */
const bump=(t,a,up,dn)=>t<a?0:t<a+up?sm((t-a)/up):Math.exp(-(t-a-up)/dn);
/* 새는 머리를 흔들지 않는다. 휙 돌리고 멈춰서 본다 */
const glance=(t,id,every=.8,amp=6)=>{const n=Math.floor(t/every),r=k=>(rng(id+k)()*2-1)*amp;return lerp(r(n-1),r(n),sm((t-n*every)/.14))};
const idle=(t,talk=0)=>({breath:.5+.5*sin(t*TAU/3.1),rot:1.1*sin(t*.8),hb:glance(t,'gl',1.7,5)*(1-talk*.4)+talk*glance(t+.3,'tk',.46,6),tail:3*sin(t*1.7)+9*sin(t*26)*bump((t+1.2)%6.1,0,.1,.22),flap:1.2*sin(t*1.3)+talk*glance(t,'fp',.7,5),flut:3*sin(t*1.6),look:[1.6,-1],eye:t%3.9>3.77?'blink':0});
/* 걷기: dist=지금까지 걸은 거리(몸 단위). 디딘 발은 땅에 붙어 있다. amp 0~1 */
const walk=(dist,amp=1)=>{const S=56,c=dist/(2*S),r=sin(TAU*c+.6);return{step:[0,1].map(i=>{const p=((c+i*.5)%1+1)%1;if(p<.56)return[lerp(.56*S,-.56*S,p/.56)*amp-[-10,14][i]*amp,0,0];const u=(p-.56)/.44;return[lerp(-.56*S,.56*S,sm(u))*amp-[-10,14][i]*amp,-17*sin(PI*u)*amp,lerp(20,-14,u)*sin(PI*u)*amp]}),rot:(2+4.6*r)*amp,hb:(-2-4.2*r+2.4*sin(2*TAU*c))*amp,flap:(10+7*r)*amp,far:-(10-7*r)*amp,tail:-7*r*amp,crouch:(.25+.25*cos(2*TAU*c))*amp}};
/* 배 미끄럼: 두 걸음 → 앞으로 넘어짐 → 배가 눌림 → 발로 밀기 세 번 → 멈추며 가슴부터 일어남.
   TOB.dur 초 동안. at(τ,거리) → {u:간 거리 0~1, cam:카메라용 0~1, v:속도 0~1, pose} */
const TOB=(()=>{const dur=2.05,HIT=.5,KICK=[.66,.9,1.13],UP=1.42,N=246,U=[0],V=[0];let v=0;for(let i=1;i<=N;i++){const t=i/N*dur,dt=dur/N;let a=0;if(t<.28)a=2.2;else if(t<HIT)a=9;KICK.forEach(k=>{const z=(t-k)/.13;if(z>0&&z<1)a+=7*sin(PI*z)});v+=(a-1.5*v)*dt;const e=v*(1-.95*sm((t-1.22)/.5))*(1-sm((t-1.75)/.3));V.push(e);U.push(U[i-1]+e*dt)}
 const tot=U[N],vm=Math.max(...V),pick=(A,t)=>{const f=clamp(t/dur)*N,i=Math.min(N-1,Math.floor(f));return lerp(A[i],A[i+1],f-i)};
 const pos=t=>pick(U,t)/tot,cam=t=>{let s=0;for(let i=-6;i<=6;i++)s+=pos(t+i*.045);return s/13};
 const at=(t,dist=1700)=>{const u=pos(t),sp=pick(V,t)/vm,fall=clamp((t-.24)/(HIT-.24))**2.1,rise=sm((t-UP)/.42),pr=88*fall*(1-rise),low=clamp(pr/88);
  const hit=bump(t,HIT-.03,.07,.1),kick=KICK.map(k=>clamp((t-k+.06)/.24)),foot=[0,1].map(i=>{let d=0,e=0;KICK.forEach((k,j)=>{if(j%2===i){const z=kick[j];if(z>0&&z<1){d=sin(PI*z);e=sm(z*1.3)*(1-sm((z-.7)/.3))}}});return[d,e]}),push=Math.max(foot[0][0],foot[1][0]);
  const upright=1-sm(pr/25),w=walk(u*dist,upright*clamp(sp*9)),arch=-24*low+13*hit*low-16*(bump(t,UP-.12,.2,.16)),rot=pr-3.5*bump(t,.02,.1,.08)+w.rot;
  const brace=sm((t-.26)/.14)*(1-sm((t-HIT-.02)/.2)),prop=sm((t-UP+.1)/.14)*(1-sm((t-UP-.24)/.22)),st=t-UP-.36;
  return{u,cam:cam(t),v:sp,low,pose:{rot,arch,hb:lerp(w.hb,clamp(6-pr-arch,-62,12),sm(pr/18))+12*hit*low+4*push,press:low>.55?(30+18*hit-4*push)*sm((low-.55)/.4):0,drag:-9*hit+13*push+7*bump(t,1.24,.2,.15),crouch:w.crouch+.8*bump(t,.04,.18,.06)*(1-low)+.7*bump(t,UP+.36,.08,.13),
   step:w.step,kick:foot,flap:w.flap-78*brace-30*push*low-58*prop+8*low+10*sin(st*22)*(st>0?Math.exp(-st*7):0),far:lerp(w.far,-4,low)-50*brace*(1-low),tail:w.tail+(st>0?16*sin(st*30)*Math.exp(-st*5):0),wind:Math.min(1,sm((t-.2)/.3)*1.1*sp**.6),flut:(5*sin(t*23)+3*sin(t*37))*sp,look:[2,-.6],eye:hit>.5&&t<HIT+.1?'blink':0,breath:.5}}};
 return{dur,HIT,KICK,UP,at,pos}})();
/* 그 밖의 동작. q 는 0~1 */
const shake=(t,a)=>{const m=bump(t,a,.08,.2);return{rot:3.2*sin(t*46)*m,hb:-9*sin(t*46-.9)*m,flap:(16+14*sin(t*46-.5))*m,far:-(16-14*sin(t*46-.5))*m,tail:20*sin(t*46-1.6)*m}}; // 눈·물 털기
const stretch=q=>{const m=sm(q/.3)*(1-sm((q-.72)/.28));return{hb:-38*m,arch:-9*m,flap:66*m,far:-60*m,breath:1.6*m,crouch:-.25*m}}; // 고개 들고 날개 뒤로 쭉
const swim=(t,f=1.5)=>{const p=t*f*TAU,s=sin(p)+.25*sin(2*p);return{air:1,rot:82-5*cos(p),arch:-6,hb:-50+4*cos(p),flap:10+58*s,far:-(6+40*s),tail:4*sin(p-1),kick:[[0,.2],[0,.35]],wind:1,flut:6*sin(p*2),look:[2,0]}}; // 물속 날갯짓. y 는 몸 가운데가 아니라 발 쪽 기준
const blend=(a,b,m)=>{if(m<=0)return a;if(m>=1)return{...a,...b};const o={...a};for(const k in b){const x=a[k],y=b[k];if(typeof y==='number')o[k]=lerp(typeof x==='number'?x:0,y,m);else if(k==='step'||k==='kick')o[k]=y.map((r,i)=>r.map((v,j)=>lerp(x?x[i][j]:0,v,m)));else o[k]=m>.5?y:x}return o};
const plus=(a,b)=>{const o={...a};for(const k in b)o[k]=typeof b[k]==='number'?(typeof a[k]==='number'?a[k]:0)+b[k]:b[k];return o};

/* ───── 자막: CAPS=[[시작,끝,'글 |강조| 글',강조색]] ───── */
const SANS='"Noto Sans CJK KR","Noto Sans KR",sans-serif',SERIF='"Noto Serif CJK KR","Noto Serif KR",serif';
function layout(s){g.font=`900 66px ${SANS}`;let hl=0;const words=[];s.replace(/\|[^|]*\|/g,m=>m.replace(/ /g,'\u00a0')).split(' ').forEach(w=>{const parts=[];let cur='';for(const ch of w){if(ch==='|'){if(cur)parts.push([cur,hl]);cur='';hl^=1}else cur+=ch}if(cur)parts.push([cur,hl]);
  words.push({parts,w:parts.reduce((a,p)=>a+g.measureText(p[0]).width+(p[1]?22:0),0),open:hl})});
 const sp=g.measureText(' ').width,tot=words.reduce((a,w)=>a+w.w+sp,-sp);const lines=[[]];let x=0,lim=tot<=L.lim?L.lim:Math.max(tot*.56,560);
 words.forEach(w=>{if(x&&x+w.w>lim&&lines.length<2){lines.push([]);x=0}w.x=x;x+=w.w+sp;lines[lines.length-1].push(w)});
 return{lines,sp}}
function caption(t){for(const c of CAPS){const[a,b,s,col]=c;if(t<a||t>b+.25)continue;const{lines,sp}=layout(s),out=seg(t,b,b+.22,'in');let k=0;
  lines.forEach((ln,li)=>{const w=ln[ln.length-1].x+ln[ln.length-1].w,x0=(W-w)/2,y=(lines.length>1?L.cap[1]:L.cap[0])+li*92;g.save();g.beginPath();g.rect(0,y-74,W,96);g.clip();g.textBaseline='alphabetic';g.textAlign='left';
   const bars=[];ln.forEach(o=>{let px=x0+o.x;const u=seg(t,a+k*.055,a+k*.055+.42,'out');o.y=y+(1-u)*90-out*96;k++;o.parts.forEach(p=>{const pw=g.measureText(p[0]).width+(p[1]?22:0);if(p[1]){const L=bars[bars.length-1];if(L&&L.go){L.b=px+pw}else bars.push({a:px,b:px+pw,go:1})}else if(bars.length)bars[bars.length-1].go=0;o['p'+px]=1;p.px=px+(p[1]?11:0);px+=pw})});
   bars.forEach(q=>{const u=seg(t,a+.42,a+.85);box(q.a,y-62-out*96,(q.b-q.a-3)*u,82,col)});
   ln.forEach(o=>o.parts.forEach(p=>{const u=p[1]?seg(t,a+.42,a+.85):0;g.fillStyle=p[1]&&col!==C.sun?mix(C.navy,C.white,u):C.navy;g.fillText(p[0],p.px,o.y)}));g.restore()})}}

