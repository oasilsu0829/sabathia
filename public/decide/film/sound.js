/* 소리. 피아노만 진짜 녹음(piano.js)이고 나머지는 코드로 만든다. 영화가 내놓는 sound={music,amb,fx} 를 읽어 처음부터 끝까지 한 번에 굽는다.
   fx: [시각(초), 이름, 세기 0~1, 옵션]   옵션 pan -1~1, dur 초, env 0~1 배열(slide 용), f 음높이 */
window.SOUND=(()=>{
const PI=Math.PI,TAU=PI*2,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const seed=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}h>>>=0;return()=>{h=h+0x6D2B79F5|0;let z=Math.imul(h^h>>>15,1|h);z=z+Math.imul(z^z>>>7,61|z)^z;return((z^z>>>14)>>>0)/4294967296}};
function* make(film,sr,P){const PK=P?Object.keys(P).map(Number):[];const S=film.sound||{},D=film.DUR,N=Math.ceil(D*sr),A=new Float32Array(N),B=new Float32Array(N),V=new Float32Array(N),R=seed(film.text||'a');let ns=22222;const nz=()=>(ns=Math.imul(ns,1664525)+1013904223|0)/2147483648;
 /* 줄어드는 사인파 하나 */
 const ping=(t,f,dec,g,pan=0,rev=.3,att=.004)=>{const i0=Math.round(t*sr);if(f>sr*.45)return;const r=Math.exp(-1/(dec*sr)),w=TAU*f/sr,k=2*r*Math.cos(w),q=r*r,n=Math.min(N-i0,Math.floor(dec*6*sr)),a=Math.max(1,att*sr),l=g*(1-pan)*.7,rr=g*(1+pan)*.7;let y1=0,y2=-Math.sin(w)/r;for(let i=0;i<n;i++){const y=k*y1-q*y2;y2=y1;y1=y;const j=i0+i;if(j<0)continue;const e=i<a?i/a:1,z=y*e;A[j]+=z*l;B[j]+=z*rr;V[j]+=z*g*rev}};
 /* 걸러 낸 잡음 한 토막: fc(u) 가운데 주파수, env(u) 크기, u 0~1 */
 const hiss=(t,dur,fc,Q,env,g,pan=0,rev=.12,low=0)=>{const i0=Math.round(t*sr),n=Math.min(N-i0,Math.round(dur*sr));let a=0,b=0,f=0,e=0,de=0;const l=g*(1-pan)*.7,r=g*(1+pan)*.7,d=1/Q;for(let i=0;i<n;i++){if(i%32===0){f=2*Math.sin(PI*Math.min(.16,fc(i/n)/sr));de=(env(Math.min(1,(i+32)/n))-e)/32}e+=de;b+=f*a;const h=nz()-b-d*a;a+=f*h;const j=i0+i;if(j<0)continue;const z=(low?b:a)*e;A[j]+=z*l;B[j]+=z*r;V[j]+=z*g*rev}};
 const hump=u=>Math.sin(PI*cl(u))**2,fall=u=>u<.04?u/.04:(1-u)**2.4;
 const grains=(t,span,n,lo,hi,g,pan)=>{for(let i=0;i<n;i++)hiss(t+R()*span,.012+R()*.03,(f=>()=>f)(lo+R()*(hi-lo)),1.4,fall,g*(.4+R()*.6),pan+(R()-.5)*.2)};
 const FX={
  step:(t,g,o)=>{grains(t,.085,7,1500,4300,g*.5,o.pan);hiss(t,.09,()=>210,.8,fall,g*.8,o.pan,.05,1)},
  flop:(t,g,o)=>{const p=o.pan;ping(t,82,.06,g*.3,p,.15,.006);ping(t+.004,196,.03,g*.26,p,.15,.005);hiss(t,.26,u=>520-300*u,.7,fall,g*.75,p,.2,1);grains(t+.01,.2,16,1200,3800,g*.42,p)},
  slide:(t,g,o)=>{const E=o.env||[0,1,.7,0],at=u=>{const k=cl(u)*(E.length-1),i=Math.min(E.length-2,Math.floor(k));return E[i]+(E[i+1]-E[i])*(k-i)};hiss(t,o.dur||1,u=>700+1900*at(u),.7,u=>at(u)**1.2,g*.42,o.pan,.12);hiss(t,o.dur||1,u=>180+160*at(u),.7,u=>at(u),g*.5,o.pan,.05,1)},
  push:(t,g,o)=>{hiss(t,.17,u=>1500+1400*u,.9,hump,g*.7,o.pan);grains(t+.03,.1,5,1800,4200,g*.3,o.pan)},
  paper:(t,g,o)=>{const d=o.dur||.4,k=Array.from({length:14},()=>R()**1.6);hiss(t,d,u=>3300+1500*Math.sin(u*9),.8,u=>hump(u)*(.25+k[Math.min(13,Math.floor(u*14))]),g*.6,o.pan,.15);ping(t+d*.7,310,.018,g*.25,o.pan,.1)},
  pencil:(t,g,o)=>{const d=o.dur||.5,n=Math.max(2,Math.round(d*7)),k=Array.from({length:n+1},()=>.45+R()*.55);hiss(t,d,u=>2500+700*Math.sin(u*n*3),1.6,u=>{const z=u*n,i=Math.min(n-1,Math.floor(z));return k[i]*Math.sin(PI*(z-i))**.6*(u>.97?0:1)},g*.4,o.pan,.08)},
  whoosh:(t,g,o)=>{const d=o.dur||.5;hiss(t,d,u=>350+1700*Math.sin(PI*u*.8),1.1,hump,g*.5,o.pan,.2)},
  tap:(t,g,o)=>{const f=o.f||420;ping(t,f,.028,g*.55,o.pan,.25,.001);ping(t,f*2.42,.012,g*.2,o.pan,.2,.001);hiss(t,.014,()=>2600,1,fall,g*.25,o.pan)},
  tick:(t,g,o)=>{ping(t,2300,.007,g*.55,o.pan,.2,.0005);ping(t,1250,.012,g*.45,o.pan,.2,.0005)},
  pop:(t,g,o)=>{const f=o.f||520;for(let i=0;i<4;i++)ping(t+i*.009,f*(1+i*.16),.014,g*.28,o.pan,.25,.003)},
  bell:(t,g,o)=>{const f=o.f||660;[[1,1.1,.5],[2.01,.7,.2],[3.02,.4,.1],[4.2,.22,.05]].forEach(p=>ping(t,f*p[0],p[1]*.8,g*.7*p[2],o.pan,.6,.003))},
  stone:(t,g,o)=>{const d=o.dur||1.4;hiss(t,d,u=>330-90*u,1.6,u=>(1-u)**.7*Math.min(1,u*8),g*1.1,o.pan,.25,1);hiss(t,d,u=>2100-900*u,1,u=>.3*(1-u)*Math.min(1,u*8),g*.3,o.pan,.2)},
  water:(t,g,o)=>{const d=o.dur||.9;hiss(t,d,u=>900+900*u,1.4,hump,g*.4,o.pan);for(let i=0;i<d*26;i++){const u=R();ping(t+u*d,(420+u*620)*(.85+R()*.4),.014+R()*.016,g*.42*(.4+R()*.6),o.pan,.25,.002)}},
  shake:(t,g,o)=>{for(let i=0;i<8;i++)hiss(t+i*.052,.05,()=>1300+R()*900,.9,hump,g*.5*(1-i/9),o.pan);grains(t+.05,.35,8,3000,6000,g*.16,o.pan)},
  flap:(t,g,o)=>{hiss(t,.2,u=>500+500*u,.8,hump,g*.7,o.pan,.15,1)},
  sparkle:(t,g,o)=>{for(let i=0;i<9;i++)ping(t+i*.05+R()*.03,[1175,1319,1568,1760,2093,2349][Math.floor(R()*6)],.12,g*.09,(R()-.5)*1.2,.6,.002)}};
 /* 배경: 바람, 방 안, 물속 */
 const amb=S.amb||{};if(amb.type!=='none'){const g=(amb.gain??.5)*.16,ph=R()*9,T={wind:[380,260,.9],room:[170,30,.7],water:[240,90,1.2]}[amb.type||'room'];for(let s=0;s<2;s++){hiss(0,D,u=>T[0]+T[1]*(.6*Math.sin(u*D*.37+ph+s)+.4*Math.sin(u*D*.83+ph*2)),T[2],u=>(.62+.38*Math.sin(u*D*.29+ph+s*1.3))*Math.min(1,u*D/2,(1-u)*D/2.5),g,s?.7:-.7,.1,1);yield}}
 for(const f of S.fx||[]){if(f[0]>=0&&f[0]<D&&FX[f[1]])FX[f[1]](f[0],f[2]??.5,{pan:0,...f[3]});yield}
 /* 음악: 스탠다드 재즈 트리오. 피아노가 멜로디, 워킹 베이스, 브러시. AABA 형식이고 가락은 seed 마다 새로 만든다.
    music:{style:'swing'|'waltz'|'bossa', bpm, key 0~11, A:0~3, B:0~2, seed, gain} */
 const M=S.music||{};if(M!=='none'&&M.type!=='none'){const Q=seed((M.seed||film.text||'m')+'q'),pick=a=>a[Math.floor(Q()*a.length)],sty=M.style||pick(['swing','waltz','bossa']),nb=sty==='waltz'?3:4,sw=sty==='bossa'?.5:sty==='waltz'?.63:.645,key=M.key??Math.floor(Q()*12),g=(M.gain??.5)*.36,hz=m=>440*2**((m-69)/12);
  /* 피아노 한 음. 가장 가까운 녹음을 골라 높이를 맞춘다. end 에서 건반을 뗀다 */
  const note=(t,m,v,pan,end=1e9)=>{t+=(Q()-.5)*.012;if(!PK.length){const f=hz(m),d=1.5*2**((60-m)/26);[[1,1,1],[2.002,.42,.6],[3.006,.16,.42],[4.013,.07,.3]].forEach(p=>ping(t,f*p[0],Math.min(d*p[2],(end-t)*.5+.05),g*v*p[1]*.5,pan,.3,.005));return}
   const k=PK.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a),z=P[k],st=2**((m-k)/12)*32000/sr,i0=Math.max(0,Math.round(t*sr)),n=Math.min(N-i0,Math.floor((z.length-2)/st)),off=Math.max(.07,end-t)*sr,rel=.11*sr,h=g*v*2.4,l=h*(1-pan)*.7,r=h*(1+pan)*.7;
   for(let i=0;i<n;i++){const q=i*st,w=q|0;let y=z[w]+(z[w+1]-z[w])*(q-w);if(i>off){const e=1-(i-off)/rel;if(e<=0)break;y*=e}A[i0+i]+=y*l;B[i0+i]+=y*r;V[i0+i]+=y*h*.16}};
  const bassN=(t,m,v,len)=>{const f=hz(m);[[1,.42,.5],[2,.36,.42],[3,.2,.22],[4,.07,.14],[5,.03,.08]].forEach(p=>ping(t,f*p[0],Math.min(p[1]*.8,len*.6),g*v*p[2]*1.25,.04,.05,.009));hiss(t,.02,()=>900,.9,fall,g*v*.35,.04,.02)};
  const ride=(t,v)=>{hiss(t,.16,()=>5000,.9,fall,g*v*.5,.3,.12);ping(t,3170,.05,g*v*.05,.3,.1,.001);ping(t,4410,.04,g*v*.04,.3,.1,.001)},brush=(t,v,d=.2)=>hiss(t,d,u=>2300+900*u,.8,hump,g*v*.75,-.2,.12),hat=(t,v)=>hiss(t,.045,()=>5100,1.1,fall,g*v*.7,-.25,.05),rim=(t,v)=>{ping(t,820,.012,g*v*.5,-.2,.2,.001);ping(t,1730,.008,g*v*.3,-.2,.2,.001)};
  /* 화성: 5도권과 투파이브로 된 흔한 진행. 숫자=으뜸음에서 반음, M 장7 m 단7 d 속7 */
  const AS=['0M 9d|2m 7d|4m 9d|2m 7d|0M 0d|5M 5m|0M 9d|2m 7d','0M|9d|2m|7d|4m|9d|2m 7d|0M','2m|7d|0M|9m|2m|7d|4m 9d|2m 7d','0M|4m 9d|2m|7d|0d|5M|2m 7d|0M 7d'],BS=['4d|4d|9d|9d|2d|2d|7d|7d','5M|5m|4m|9d|2d|2d|2m|7d','5m|10d|3M|3M|4m|9d|2m|7d'],
  prs=s=>s.split('|').map(b=>b.split(' ').map(c=>({r:(parseInt(c)+key)%12,q:c.slice(-1)}))),FA=prs(AS[M.A??Math.floor(Q()*AS.length)]),FB=prs(BS[M.B??Math.floor(Q()*BS.length)]);
  const IV={M:[0,4,7,9,2],m:[0,3,7,10,2],d:[0,4,7,10,2]},SC={M:[0,2,4,5,7,9,11],m:[0,2,3,5,7,9,10],d:[0,2,4,5,7,9,10]},V4={M:[4,7,9,14],m:[3,7,10,14],d:[4,9,10,14]};
  const T0=.12,end=D-2.4,want=60/(M.bpm||(sty==='waltz'?160:sty==='bossa'?132:142))*nb,bars=Math.max(4,Math.round((end-T0)/want)),bar=(end-T0)/bars,bt=bar/nb,at=(i,e)=>T0+i*bar+(Math.floor(e/2)+(e%2?sw:0))*bt; // e=8분음 칸
  const secOf=i=>{const k=Math.floor(i/8)%4;return k===2?'B':'A'},cell=i=>(secOf(i)==='B'?FB:FA)[i%8],ch=(i,beat)=>{if(i>=bars)return FA[0][0].q==='M'?FA[0][0]:{r:key,q:'M'};if(i===bars-1)return{r:(key+(beat<nb/2?2:7))%12,q:beat<nb/2?'m':'d'};const c=cell(i);return c[c.length>1&&beat>=nb/2?1:0]};
  /* 멜로디: 두 마디 리듬을 부르고 답한다. A 는 돌아올 때마다 같은 가락이라 귀에 남는다 */
  const RH=nb===3?[[[0,2,3,4],[0]],[[1,2,3,4,5],[0,3]],[[0,3,4],[0,2,3]],[[2,3,4],[0,3]],[[0,1,2,4],[0,1,3]]]:[[[0,3,4,6],[0,3]],[[1,2,3,5],[0,1,3]],[[0,2,3,5,7],[2,3]],[[2,3,4,5,7],[0,3,4]],[[0,1,2,3,5],[1,4]],[[3,4,5,6,7],[0,3]]];
  const line=(nm)=>{const q=seed((M.seed||'m')+nm),pk=a=>a[Math.floor(q()*a.length)],a=pk(RH),b=pk(RH.filter(x=>x!==a)),pl=[a,a,b,a],F=nm==='B'?FB:FA,ev=[];for(let i=0;i<8;i++)for(const e of pl[i>>1][i%2])ev.push({i,e});
   let p=nm==='B'?79:74,dir=1;const inC=(c,m,set)=>set.includes(((m-c.r)%12+12)%12),cAt=x=>{const c=F[x.i];return c[c.length>1&&x.e/2>=nb/2?1:0]};
   ev.forEach((x,k)=>{const nx=ev[k+1],long=!nx||(nx.i-x.i)*nb*2+nx.e-x.e>=2;x.long=long;if(!(x.e%2===0||long))return;const c=cAt(x),set=long?IV[c.q].slice(1):IV[c.q];if(p>84)dir=-1;if(p<69)dir=1;if(q()<.25)dir=-dir;let m=p+dir*pk([1,2,3,4]);for(let z=0;z<12&&!inC(c,m,set);z++)m+=dir;while(m>88)m-=12;while(m<65)m+=12;p=x.m=m});
   for(let k=ev.length-1;k>=0;k--){const x=ev[k];if(x.m)continue;const n=ev[k+1].m,c=cAt(x),d=q()<.5?-1:1;let m=n+(q()<.45?-1:d);if(m!==n-1)for(let z=0;z<3&&!inC(c,m,SC[c.q]);z++)m+=d;x.m=m}
   return ev};
  const LA=line('A'),LB=line('B');
  for(let i=0;i<bars;i++){const s=secOf(i),pass=Math.floor(i/8),dyn=.86+.14*Math.sin(PI*i/bars),last=i===bars-1;
   const L=(s==='B'?LB:LA),ev=L.filter(x=>x.i===i%8);
   if(!last)ev.forEach(x=>{const k=L.indexOf(x),n=L[k+1],gap=n?(n.i-x.i)*nb*2+n.e-x.e:3,t=at(i,x.e),e=t+Math.min(gap*.5,2.2)*bt*(x.long?.92:.98),v=(x.e%2?.98:.86)*(x.long?1.06:.94)*dyn;
     if(x.long&&x.e%2===0&&Q()<.3)note(t-.055,x.m-1,v*.55,.1,t);note(t,x.m,v,.1,e);
     if(pass%4===3||s==='B'&&x.long){const c=ch(i,x.e/2);let m=x.m-3;while(!IV[c.q].includes(((m-c.r)%12+12)%12))m--;note(t+.004,m,v*.62,.05,e)}});
   /* 왼손 */
   const cp=last?[0,nb-1]:nb===3?pick([[1.5,2.5],[1],[0,1.5],[1,2]]):sty==='bossa'?pick([[0,1.5,3],[.5,2,3.5]]):pick([[0,1.5],[1.5,3.5],[0,2.5],[.5,2],[1.5]]);
   cp.forEach(b=>{const off=b%1>0,ant=b>=nb-.5,c=ant?ch(i+1,0):ch(i,b),t=T0+i*bar+(Math.floor(b)+(off?sw:0))*bt;V4[c.q].forEach((k,j)=>{let m=c.r+k+36;while(m<52)m+=12;while(m>64)m-=12;note(t+j*.004,m,(.34+.08*Q())*dyn,-.22,t+bt*(off?.42:.7))})});
   /* 베이스 */
   const low=r=>{let m=r+24;while(m<30)m+=12;return m};
   if(sty==='bossa')[[0,0,1.4],[1.5,7,.5],[2,7,1.4],[3.5,0,.5]].forEach(([b,k,l])=>{const c=ch(i,b);bassN(T0+i*bar+b*bt,low(c.r)+k,.9*dyn,l*bt)});
   else for(let b=0;b<nb;b++){const c=ch(i,b),n=b===nb-1?ch(i+1,0):ch(i,b+1),first=b===0||ch(i,b-1)!==c&&ch(i,b-1).r!==c.r;let m=low(c.r);if(!first){if(n.r!==c.r){const w=low(n.r);m=w+(w>38?-1:pick([1,-1]))}else m+=pick(IV[c.q].slice(1,3).concat(b===2?[12]:[]))}while(m>50)m-=12;while(m<28)m+=12;bassN(T0+i*bar+b*bt,m,(b%2?1:.92)*dyn,bt*1.05)}
   /* 드럼 */
   const u=.62*dyn;if(sty==='bossa'){for(let e=0;e<8;e++)hat(at(i,e),u*(e%2?.4:.6));(i%2?[1,2.5]:[0,1.5,3]).forEach(b=>rim(T0+i*bar+b*bt,u*.8))}
   else if(nb===3){ride(at(i,0),u);ride(at(i,2),u*.7);ride(at(i,3),u*.6);ride(at(i,4),u*.75);brush(at(i,2)-.03,u*.6);hat(at(i,2),u*.7)}
   else{[0,2,3,4,6,7].forEach(e=>ride(at(i,e),u*(e===2||e===6?1:e%2?.55:.75)));[2,6].forEach(e=>{brush(at(i,e)-.04,u*.85);hat(at(i,e),u)})}
   if(i%8===7&&!last)(nb===3?[3,4,5]:[5,6,7]).forEach((e,j)=>brush(at(i,e)-.02,u*(.7+.15*j),.11));yield}
  /* 끝: 살짝 끊고 6/9 화음 */
  bassN(end,28+((key-4)%12+12)%12,1,1.6);ride(end,.8);[36+key%12,52,55,57,62].forEach((m,j)=>note(end+j*.028,j?m+(key>6?key-12:key):m+(m<36?12:0),.6,-.15+j*.06));note(end+.17,79+(key>6?key-12:key),.85,.12);note(end+bt*1.5,84+(key>6?key-12:key),.6,.15);yield}
 /* 옅은 울림 */
 for(const [ds,fb,out] of[[[.0297,.0411,.0531],.74,A],[[.0313,.0437,.0553],.74,B]]){for(const d of ds){const n=Math.round(d*sr),z=new Float32Array(n);let i=0,lp=0;for(let q=0;q<N;q++){const y=z[i];lp+=.38*(y-lp);z[i]=V[q]+lp*fb;if(++i===n)i=0;out[q]+=y*.3}yield}}
 let p=0;for(let i=0;i<N;i++){const m=Math.max(Math.abs(A[i]),Math.abs(B[i]));if(m>p)p=m}const k=film.sound&&film.sound.level||2.1,fo=sr*1.2;for(let i=0;i<N;i++){const e=Math.min(1,(N-i)/fo);A[i]=Math.tanh(A[i]*k)*.92*e;B[i]=Math.tanh(B[i]*k)*.92*e}
 return[A,B,p]}
/* 화면이 끊기지 않게 조금씩 나눠서 굽는다 */
let bank=null;
const piano=()=>bank||(bank=(async()=>{if(!window.PIANO)await new Promise((a,b)=>{const e=document.createElement('script');e.src='piano.js';e.onload=a;e.onerror=b;document.head.append(e)});const oc=new OfflineAudioContext(1,1,32000),o={};await Promise.all(Object.entries(PIANO).map(async([k,v])=>{const d=await oc.decodeAudioData(Uint8Array.from(atob(v),c=>c.charCodeAt(0)).buffer);o[k]=onset(d.getChannelData(0))}));return o})().catch(()=>{bank=null;return null}));
const onset=a=>{let p=0;for(const x of a)p=Math.max(p,Math.abs(x));let i=0;while(i<a.length&&Math.abs(a[i])<p*.02)i++;return a.subarray(Math.max(0,i-90))};
const bake=async(film,sr,slice=9)=>{const it=make(film,sr,await piano());for(;;){const s=performance.now();while(performance.now()-s<slice){const r=it.next();if(r.done)return r.value}await new Promise(r=>setTimeout(r,4))}};
const now=(film,sr,P)=>{const it=make(film,sr,P);let r;do r=it.next();while(!r.done);return r.value};
return{bake,now,onset}})();
/* 걷는 발소리 시각: dist(t)=걸은 거리(walk 에 넣은 값) */
const stepTimes=(dist,a,b)=>{const o=[];let k=Math.floor(dist(a)/56);for(let t=a;t<b;t+=.01){const n=Math.floor(dist(t)/56);if(n>k){o.push(t);k=n}}return o};
/* 배 미끄럼 한 번에 나는 소리 묶음. t0=TOB 시작 */
const tobSound=(t0,pan=-.15,g=1)=>[[t0+.1,'step',.35*g,{pan}],[t0+.24,'step',.45*g,{pan}],[t0+TOB.HIT-.02,'flop',.8*g,{pan}],[t0+TOB.HIT,'slide',.62*g,{pan,dur:1.4,env:Array.from({length:29},(_,i)=>TOB.at(TOB.HIT+i*.05).v*(i>27?0:1))}],...TOB.KICK.map(k=>[t0+k,'push',.4*g,{pan}]),[t0+TOB.UP+.3,'step',.4*g,{pan}],[t0+TOB.UP+.46,'step',.3*g,{pan}]];
