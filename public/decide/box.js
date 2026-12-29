// Daily-boxing(2026-12-29): 문제집을 얼음 블록으로, 그날 빈 시간에 끌어다 놓고 Confirm하면 구글 캘린더(Daily-boxing)로 넘긴다.
// 빈 시간은 /api/box?date= 의 그날 일정(gcal_events)으로 계산한다(boxing.js). 놓기만 한 것은 이 기기에만(localStorage),
// Confirm하면 /api/box 로 보내고, 넘어간 것은 서버(box_place)에 남아 다른 기기에서도 보인다.
// 숙제 답(학원별 숙제)과 완료 표시는 /api/tasks 로 바로 저장한다.
// 모션(스프링·끌기·펼치기)은 승인된 시안(ws-glass/ice-wave-mock.html) 그대로.
import { freeSlots, placedTimes, diff, hm, toMin, cutPoints, isStudy } from './boxing.js?v=2';
import { toBlock, isLate, lecturesOf, dueLabel, daysTo, subj, byAcademy } from './tasks.js?v=2';

const $=s=>document.querySelector(s),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* 웨이브에 뜨는 것: 열린 숙제의 오늘 분량(/api/tasks → tasks.js). 날짜를 바꿀 때마다 새로 만든다 */
let BOOKS=[],TASKS=[],HEARD=new Set(),CUTS=[];
let DAY=[],SLOTS=[],DATE='',ready=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KSTD=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}),kd=ms=>KSTD.format(new Date(ms));
const KHM=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const WD='일월화수목금토',lab=d=>{const x=new Date(d+'T00:00:00Z');return `${x.getUTCMonth()+1}/${x.getUTCDate()} ${WD[x.getUTCDay()]}`};
const short=t=>{t=String(t||'').replace(/\s+/g,' ').trim();return t.length>22?t.slice(0,21)+'…':t};
const mins=(a,b)=>{const[h1,m1]=a.split(':').map(Number),[h2,m2]=b.split(':').map(Number);return h2*60+m2-h1*60-m1};
const dur=m=>m>=60?`${Math.floor(m/60)}시간${m%60?` ${m%60}분`:''}`:`${m}분`;
const KEY=d=>'ws-box-place:'+d,CKEY=d=>'ws-box-cuts:'+d;let place={};
const save=()=>{try{localStorage.setItem(KEY(DATE),JSON.stringify(place))}catch{}};
let sent={};   // 캘린더에 이미 넘어간 것(서버 box_place): id -> {start,end}

/* ── 스프링: 임계 감쇠에 가깝게(튕기지 않고 미끄러지며 멈춤) ── */
function spring(o){return Object.assign({x:0,v:0,to:0,k:520,z:.92},o)}
// 느린 기기에서도 흔들리지 않게 4ms씩 잘게 나눠 계산한다(한 번에 큰 dt로 계산하면 단단한 스프링이 출렁였다)
function step(s,dt){const c=2*Math.sqrt(s.k)*s.z,n=Math.max(1,Math.ceil(dt/.004)),h=dt/n;for(let i=0;i<n;i++){const a=s.k*(s.to-s.x)-c*s.v;s.v+=a*h;s.x+=s.v*h}return Math.abs(s.v)>.5||Math.abs(s.to-s.x)>.3}

/* ── 그리기 ── */
const lane=$('#lane'),day=$('#day');
function blockEl(b,small){const d=document.createElement('div');d.className='ice '+subj(b.sub);d.dataset.id=b.id;
  d.innerHTML=`<div class="nm">${esc(small?b.sh:b.name)}</div><div class="mt">${esc(b.sub)} · ${dur(b.est)}${b.fin?' · 끝냄':b.left==null?'':` · <b class="${b.hot?'hot':''}">${b.left<=0?'오늘 마감':b.left+'일 남음'}</b>`}</div>${small?'':'<span class="tag">캘린더</span>'}`;d.classList.toggle('fin',!!b.fin);return d}
const W=b=>Math.round(Math.max(124,Math.min(230,80+b.est*1.35)));
function slotHtml(s,m,ins,used){return `<div class="cap"><span>${s.t}~${s.e}<em> · ${dur(m)}</em></span><span class="left">${used?(m-used>=0?`${dur(m-used)} 남음`:`${dur(used-m)} 넘침`):'비어 있음'}</span></div>${cutHtml(s)}`}
/* 이어진 시간은 승찬이 고른 자리에서만 나눈다 */
function cutHtml(s){const p=cutPoints([toMin(s.t),toMin(s.e)]),j=CUTS.includes(s.t)&&SLOTS.some(([,b])=>hm(b)===s.t);if(!p.length&&!j)return '';
  return `<div class="cuts">${p.length?'<span>나누기</span>':''}${p.map(t=>`<button type="button" data-cut="${t}" aria-label="${t}에서 나누기">${t}</button>`).join('')}${j?`<button type="button" class="j" data-join="${s.t}">위와 합치기</button>`:''}</div>`}
let built=false;
function renderDay(jel){
  if(!built){built=true;day.innerHTML=`<h2>${lab(DATE)} · 빈 시간에 끌어다 놓기</h2>`+(SLOTS.length?'':'<p class="empty-day">이날은 1시간 넘게 비는 시간이 없어요.</p>');
    for(const s of DAY){const t=document.createElement('div');t.className='t';t.textContent=s.t;day.appendChild(t);
      if(s.k==='ev'){const e=document.createElement('div');e.className='ev lgl';e.innerHTML=`<b>${esc(s.lec.length?'인강':s.n)}</b><span>${s.t}~${s.e}</span>${s.lec.length?`<div class="lecs">${s.lec.map(n=>`<button type="button" data-lec="${esc(n)}" aria-pressed="${HEARD.has(n)}">${esc(n)}</button>`).join('')}</div>`:''}`;day.appendChild(e);continue}
      const m=mins(s.t,s.e),el=document.createElement('div');el.className='slot';el.dataset.slot=s.t;el.style.setProperty('--h',Math.max(76,m*.62)+'px');day.appendChild(el)}
    const cf=document.createElement('div');cf.className='cf idle';cf.id='cf';cf.innerHTML='<span class="st"></span><button type="button"><span>Confirm</span></button>';day.appendChild(cf);
    cf.querySelector('button').addEventListener('click',confirmAll)}
  for(const el of day.querySelectorAll('.slot')){const s=DAY.find(x=>x.k==='slot'&&x.t===el.dataset.slot),m=mins(s.t,s.e);
    const ins=BOOKS.filter(b=>place[b.id]===s.t),used=ins.reduce((a,b)=>a+b.est,0);
    const key=ins.map(b=>b.id).join(',');if(el.dataset.k===key&&el.childElementCount)continue;
    const h0=el.offsetHeight;el.dataset.k=key;
    el.innerHTML=slotHtml(s,m,ins,used);el.classList.toggle('full',used>m);ins.forEach(b=>el.appendChild(blockEl(b,false)));
    if(!h0)continue;
    // 높이가 바뀌면 유리 칸이 그만큼 늘고 준다(튕김 없이)
    el.classList.remove('grow');el.style.height='';const h1=el.offsetHeight;
    if(Math.abs(h1-h0)>1&&!still){el.style.height=h0+'px';el.offsetHeight;el.classList.add('grow');el.style.height=h1+'px';
      el.addEventListener('transitionend',function f(e){if(e.propertyName!=='height')return;el.removeEventListener('transitionend',f);el.classList.remove('grow');el.style.height=''})}
    if(jel&&jel===s.t){el.classList.remove('jel');el.offsetHeight;el.classList.add('jel')}}
  syncSent();
}
/* 놓기만 하면 아직 WS 안에만 있고, Confirm을 눌러야 캘린더로 넘어간다 */
const times=()=>placedTimes(BOOKS,place,SLOTS);
const pending=()=>diff(BOOKS,times(),sent);
const same=(a,b)=>a&&b&&a.start===b.start&&a.end===b.end;
function syncSent(){const t=times();for(const el of day.querySelectorAll('.slot .ice'))el.classList.toggle('sent',!!same(sent[el.dataset.id],t[el.dataset.id]));
  const cf=document.getElementById('cf');if(!cf)return;const p=pending(),btn=cf.querySelector('button'),st=cf.querySelector('.st');
  if(cf.dataset.busy)return;
  const add=p.filter(x=>x.op==='put').length,out=p.length-add;
  st.textContent=p.length?[add&&`${add}개 캘린더에 넣기`,out&&`${out}개 캘린더에서 빼기`].filter(Boolean).join(' · ')+(ready?'':' (캘린더 연결 전)'):(Object.keys(sent).length?'캘린더와 같아요':'');
  btn.disabled=false;btn.lastChild.textContent='Confirm';cf.classList.toggle('idle',!p.length)}
async function confirmAll(){const cf=document.getElementById('cf'),items=pending();if(!items.length||cf.dataset.busy)return;
  cf.dataset.busy=1;const btn=cf.querySelector('button'),st=cf.querySelector('.st');btn.disabled=true;btn.lastChild.textContent='보내는 중';msg('');
  const date=DATE,t=times();let ok=false,j={};
  try{const r=await fetch('/api/box',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({date,items})});
    j=await r.json().catch(()=>({}));ok=r.ok&&j.ok;if(r.status===401)j.error='잠겨 있어요. WS를 PIN으로 다시 연 뒤 눌러 주세요';}
  catch{j.error='인터넷 연결을 확인해 주세요'}
  if(date!==DATE){delete cf.dataset.busy;return}
  if(ok){for(const id of j.done||[]){if(t[id])sent[id]=t[id];else delete sent[id]}
    const fresh=[...day.querySelectorAll('.slot .ice')].filter(el=>same(sent[el.dataset.id],t[el.dataset.id])&&!el.classList.contains('sent'));
    fresh.forEach((el,i)=>setTimeout(()=>el.classList.add('sent'),still?0:i*80));
    btn.lastChild.textContent='보냄';st.textContent=`${(j.done||[]).length}개 캘린더에 반영`;
    if((j.skipped||[]).length)msg(`${j.skipped.length}개는 캘린더가 받지 않았어요. 다시 눌러 주세요`);}
  else{btn.disabled=false;btn.lastChild.textContent='다시';st.textContent='넘기지 못했어요';msg(j.error||'캘린더에 넣지 못했어요')}
  setTimeout(()=>{delete cf.dataset.busy;syncSent()},ok?1400:2600)}
/* 웨이브 줄의 자리(x) */
const L=new Map();          // id -> {el, sx:spring, sc:spring(stretch)}
let raf=0;
function layoutLane(enter){
  const ids=BOOKS.filter(b=>!place[b.id]&&!b.fin);let x=14;const gap=10;
  for(const b of ids){let o=L.get(b.id);
    if(!o){const el=blockEl(b,true);el.style.width=W(b)+'px';lane.appendChild(el);o={el,b,sx:spring({x:lane.clientWidth+40+x*.6,k:240,z:1}),st:spring({x:0,k:300,z:.9})};el.style.transform=`translate3d(${o.sx.x}px,0,0)`;L.set(b.id,o)}
    o.sx.to=x;o.el.classList.toggle('wait',x+W(b)>lane.clientWidth-12);x+=W(b)+gap}   // 줄에 다 들어가지 않는 얼음은 안 보이게 기다린다(가장자리에 잘려 겹쳐 보이지 않게)
  for(const [id,o] of L)if(place[id]){o.el.remove();L.delete(id)}
  lane.classList.toggle('empty',!ids.length);
  const out=[...L.values()].filter(o=>o.sx.to+W(o.b)>lane.clientWidth-12).length,mo=document.getElementById('more');mo.textContent=out?`${out}개 더 기다리는 중`:'';mo.classList.toggle('on',!!out);
  if(enter){let i=0;for(const o of L.values()){o.delay=i++*90}}
  run();
}
function run(){if(!raf){last=0;raf=requestAnimationFrame(tick)}}
let last=0;
function tick(t){const dt=Math.min(.06,last?(t-last)/1000:.016);last=t;let busy=false;
  for(const o of L.values()){if(o.drag)continue;if(o.delay>0){o.delay-=dt*1000;busy=true;continue}
    const was=o.sx.v;const m=step(o.sx,dt);
    o.st.to=Math.max(-.09,Math.min(.09,-o.sx.v/2600));step(o.st,dt);   // 움직이는 쪽으로 살짝 늘어난다
    const s=o.st.x;o.el.style.transform=`translate3d(${o.sx.x}px,0,0) skewX(${s*-40}deg) scaleY(${1-Math.abs(s)*.4})`;   // 옆으로 늘리지 않아 이웃과 겹치지 않는다
    if(m||Math.abs(o.st.x)>.001)busy=true}
  if(drag)busy=dragTick(dt)||busy;
  raf=busy?requestAnimationFrame(tick):0}

/* ── 끌기: 손가락을 따라 미끄러지고, 속도만큼 쭉 늘어난다 ── */
let drag=null;
function down(e){const el=e.target.closest('.ice');if(!el||openId)return;if(drag&&drag.land&&drag.done)drag.done();if(drag)return;e.preventDefault();
  const id=el.dataset.id,b=BOOKS.find(x=>x.id===id),r=el.getBoundingClientRect();
  drag={id,b,src:el,from:place[id]||null,x0:e.clientX,y0:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,w:r.width,h:r.height,moved:false,
    px:spring({x:r.left,to:r.left,k:900,z:.9}),py:spring({x:r.top,to:r.top,k:900,z:.9}),pull:spring({x:0,k:600,z:.85}),rect:r,pid:e.pointerId};
  addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up)}
function move(e){if(!drag||e.pointerId!==drag.pid)return;const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0;
  if(!drag.moved&&Math.hypot(dx,dy)<7)return;
  if(!drag.moved){drag.moved=true;const f=drag.src.cloneNode(true);f.classList.add('lift');f.style.cssText=`position:fixed;left:0;top:0;width:${drag.w}px;height:${drag.h}px;margin:0;z-index:60`;document.body.appendChild(f);drag.f=f;drag.src.classList.add('ghost');document.body.classList.add('dragging');
    drag.pull.x=0;drag.pull.to=1;const o=L.get(drag.id);if(o)o.drag=true;try{navigator.vibrate&&navigator.vibrate(6)}catch{}}
  drag.px.to=e.clientX-drag.ox;drag.py.to=e.clientY-drag.oy;drag.cx=e.clientX;drag.cy=e.clientY;hover();run()}
function hover(){let hot=null;for(const s of day.querySelectorAll('.slot')){const r=s.getBoundingClientRect();if(drag.cx>r.left&&drag.cx<r.right&&drag.cy>r.top&&drag.cy<r.bottom)hot=s}
  for(const s of day.querySelectorAll('.slot'))s.classList.toggle('hot',s===hot);drag.hot=hot}
function dragTick(dt){const d=drag;if(!d||!d.f)return false;
  const a=step(d.px,dt),b=step(d.py,dt);step(d.pull,dt);
  const vx=d.px.v,vy=d.py.v,sp=Math.min(1,Math.hypot(vx,vy)/2400),ang=Math.atan2(vy,vx);
  const k=1+.12*sp*d.pull.x,lift=1+.045*d.pull.x;                // 집는 순간 살짝 커지고, 빨리 끌수록 길게
  const tf=d.land?`translate3d(${d.px.x}px,${d.py.x}px,0) scale(${d.sw},${d.sh})`:
    `translate3d(${d.px.x}px,${d.py.x}px,0) rotate(${ang}rad) scale(${lift*k},${lift/Math.sqrt(k)}) rotate(${-ang}rad)`;
  d.f.style.transform=tf;
  if(d.land){d.sw+=(1-d.sw)*Math.min(1,dt*18);d.sh+=(1-d.sh)*Math.min(1,dt*18);if((!a&&!b)||(Math.abs(d.px.to-d.px.x)<.6&&Math.abs(d.py.to-d.py.x)<.6&&Math.hypot(d.px.v,d.py.v)<40)){d.sw=d.sh=1;d.f.style.transform=`translate3d(${d.px.to}px,${d.py.to}px,0)`;d.done&&d.done();return false}}
  return true}
function up(e){if(!drag||e.pointerId!==drag.pid)return;removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
  const d=drag;document.body.classList.remove('dragging');if(!d.moved){drag=null;return expand(d.src,d.b)}
  for(const s of day.querySelectorAll('.slot'))s.classList.remove('hot');
  const target=d.hot?d.hot.dataset.slot:null;
  if(target)place[d.id]=target;else if(d.from&&e.type==='pointerup'&&d.cy<lane.getBoundingClientRect().bottom+30)delete place[d.id];
  save();
  // 새 자리를 먼저 그려 두고(숨김), 떠 있는 얼음을 그 자리로 미끄러뜨린다
  renderDay(target);layoutLane();
  let dest=target?day.querySelector(`.slot[data-slot="${target}"] .ice[data-id="${d.id}"]`):(L.get(d.id)||{}).el;
  if(!dest&&d.from)dest=day.querySelector(`.slot[data-slot="${d.from}"] .ice[data-id="${d.id}"]`);
  const o=L.get(d.id);if(o){o.drag=true}
  if(dest){dest.classList.add('ghost');const r=dest.getBoundingClientRect();let tx=r.left,ty=r.top;
    if(o){tx=lane.getBoundingClientRect().left+o.sx.to;ty=lane.getBoundingClientRect().top+(r.top-lane.getBoundingClientRect().top)}
    d.px.to=tx;d.py.to=ty;d.px.k=d.py.k=560;d.px.z=d.py.z=1;
    const rw=d.w/r.width,rh=d.h/r.height;d.f.style.transformOrigin='0 0';d.f.style.width=r.width+'px';d.f.style.height=r.height+'px';
    d.f.querySelector('.nm').textContent=target?d.b.name:d.b.sh;
    d.f.classList.add('landing');d.land=true;d.sw=rw*1.05;d.sh=rh*.95;                                 // 크기는 바로 새 자리 크기로 바꾸고, 모양 차이만 천천히 풀어 글자가 겹치지 않게                                     // 놓는 순간 납작했다가 천천히 제 모양(튕김 없음)
    d.done=()=>{if(d.fin)return;d.fin=1;dest.classList.remove('ghost');d.f.remove();if(o){o.drag=false;o.sx.x=o.sx.to;o.sx.v=0;o.el.classList.remove('ghost');o.el.style.transform=`translate3d(${o.sx.x}px,0,0)`}drag=null;run()}}
  else{d.f.remove();d.src.classList.remove('ghost');if(o)o.drag=false;drag=null}
  run()}
document.addEventListener('pointerdown',down);

/* ── 펼치기: 얼음이 그 자리에서 카드로 늘어난다(FLIP + 스프링) ── */
let openId=null;const scrim=$('#scrim');
function expand(src,b){openId=b.id;const r=src.getBoundingClientRect();
  const c=document.createElement('div');c.className='card '+subj(b.sub);c.style.setProperty('--p',Math.round(b.done/b.total*100)+'%');
  const w=Math.min(innerWidth-28,440);const left=(innerWidth-w)/2;
  const pc=Math.round(b.done/b.total*100),live=b.task&&b.task.status==='open';
  c.innerHTML=`<div class="in"><div class="sub">${esc(b.sub)} · 숙제</div><h3>${esc(b.sh)}</h3><p class="now">${b.fin?'끝냈어요':'오늘: '+esc(b.now)}</p>
    ${b.num?`<div class="bar"><b></b></div><div class="pr"><span>${b.done} / ${b.total}${b.unit}</span><span>${pc}%</span></div>`:''}
    <div class="facts"><div><small>블록 길이</small><b>${dur(b.est)}</b></div><div><small>언제까지</small><b>${b.due?dueLabel(b.due):'없음'}</b></div></div>
    ${b.src?`<p class="src">출처: ${esc(b.src)}</p>`:''}
    ${live&&b.num?`<form class="upto"><label for="uptoN">여기까지 했다</label><input id="uptoN" inputmode="numeric" pattern="[0-9]*" placeholder="${b.task.from_n}~${b.task.to_n}" autocomplete="off"><button class="b">저장</button></form>`:''}
    <p class="err" role="alert"></p>
    <div class="acts">${live?'<button class="b" data-a="done">끝냈다</button>':''}${b.fin&&b.task?'<button class="b q" data-a="reopen">되돌리기</button>':''}${place[b.id]&&!b.fin?'<button class="b q" data-a="back">웨이브로</button>':''}<button class="b q" data-a="close">닫기</button></div></div>`;
  c.style.left=left+'px';c.style.width=w+'px';document.body.appendChild(c);
  const h=c.offsetHeight,top=Math.max(18,(innerHeight-h)/2);c.style.top=top+'px';
  // 처음 자리(얼음)에서 시작
  const S={x:spring({x:r.left-left,k:340,z:.94}),y:spring({x:r.top-top,k:340,z:.94}),sx:spring({x:r.width/w,to:1,k:300,z:.9}),sy:spring({x:r.height/h,to:1,k:260,z:.86})};
  src.classList.add('ghost');scrim.classList.add('on');
  let lt=0;const go=t=>{const dt=Math.min(.06,lt?(t-lt)/1000:.016);lt=t;const m=[S.x,S.y,S.sx,S.sy].map(s=>step(s,dt)).some(Boolean);
    c.style.transform=`translate3d(${S.x.x}px,${S.y.x}px,0) scale(${S.sx.x},${S.sy.x})`;if(m)c._raf=requestAnimationFrame(go);else if(c._close)c._close()};
  c._raf=requestAnimationFrame(go);requestAnimationFrame(()=>c.classList.add('open'));
  const close=()=>{if(c._closing)return;c._closing=true;c.classList.remove('open');scrim.classList.remove('on');
    const r2=src.isConnected?src.getBoundingClientRect():r;S.x.to=r2.left-left;S.y.to=r2.top-top;S.sx.to=r2.width/w;S.sy.to=r2.height/h;S.x.k=S.y.k=420;
    c._close=()=>{src.classList.remove('ghost');c.remove();openId=null};cancelAnimationFrame(c._raf);lt=0;c._raf=requestAnimationFrame(go)};
  const act=async body=>{if(c._busy)return;c._busy=1;const er=c.querySelector('.err');er.textContent='';const j=await send(body);c._busy=0;if(!j.ok){er.textContent=j.error;return}close();setTimeout(()=>loadDay(DATE),440)};
  const uf=c.querySelector('.upto');if(uf)uf.addEventListener('submit',e=>{e.preventDefault();const v=uf.querySelector('input').value.trim();if(!v){c.querySelector('.err').textContent='몇 번까지 했는지 넣어 주세요';return}act({op:'upto',id:b.id,n:v})});
  c.addEventListener('click',e=>{const a=e.target.closest('button');if(!a||a.closest('form'))return;if(a.dataset.a==='done'||a.dataset.a==='reopen')return act({op:a.dataset.a,id:b.id});if(a.dataset.a==='back'){delete place[b.id];save();close();setTimeout(()=>{renderDay();layoutLane()},420)}else close()});
  scrim.onclick=close;addEventListener('keydown',function k(e){if(e.key==='Escape'){close();removeEventListener('keydown',k)}})}

/* ── 숙제 확인: 범위를 모르는 수업과, 마감이 지났는데 끝냈는지 모르는 숙제. 물을 것이 없으면 안 보인다 ── */
async function send(body){try{const r=await fetch('/api/tasks',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const j=await r.json().catch(()=>({}));if(r.ok&&j.ok)return j;return{ok:false,error:r.status===401?'잠겨 있어요. WS를 다시 연 뒤 눌러 주세요':j.error||'저장하지 못했어요'}}
  catch{return{ok:false,error:'인터넷 연결을 확인해 주세요'}}}
const tasksEl=$('#tasks');
const rowHtml=()=>`<div class="row"><input name="book" placeholder="교재" aria-label="교재" list="bks" autocomplete="off"><input name="title" placeholder="단원·내용" aria-label="단원이나 내용" autocomplete="off"><input name="from" placeholder="시작" aria-label="시작 번호" inputmode="numeric" autocomplete="off"><input name="to" placeholder="끝" aria-label="끝 번호" inputmode="numeric" autocomplete="off"></div>`;
const nameOf=t=>[t.book,t.title].filter(Boolean).join(' ')||'숙제',dday=t=>{const n=daysTo(TODAY,t.due);return n===0?'D-DAY':n>0?'D-'+n:'D+'+-n};
/* 학원별 숙제: 답할 것(범위 모름·마감 지남)은 입력칸이 펼쳐져 있고, 나머지는 누르면 완료 칸이 열린다 */
function taskHtml(t){const id=esc(t.id),num=t.from_n!=null,late=isLate(t,TODAY),err='<p class="err" role="alert"></p>',upto=num?`<input name="n" inputmode="numeric" placeholder="몇 번까지" aria-label="몇 번까지 했는지" autocomplete="off"><button class="b q">여기까지</button>`:'';
  if(t.status==='ask')return `<div class="tk"><div class="tk-r"><span class="dd">${dday(t)}</span><div><b>${dueLabel(t.assigned)} 수업 숙제</b><small>${esc(t.note||'숙제가 있었나요?')}</small></div></div><form data-id="${id}">${rowHtml()}<div class="ab"><button type="button" class="b q" data-k="more">한 줄 더</button><button type="button" class="b q" data-k="none">숙제 없음</button><button class="b">저장</button></div>${err}</form></div>`;
  const done=num?Math.max(0,(t.done_n||0)-t.from_n+1):0,tot=num?t.to_n-t.from_n+1:0,at=(sent[t.id]||times()[t.id]||{}).start;
  const head=sub=>`<span class="dd">${t.status==='done'?'완료':dday(t)}</span><div><b>${esc(nameOf(t))}</b><small>${sub}</small>${num&&t.status!=='done'?`<span class="pg"><i style="width:${Math.round(done/tot*100)}%"></i></span>`:''}</div>`;
  if(t.status==='done')return `<details class="tk fin" data-t="${id}"><summary class="tk-r">${head(num?`${t.from_n}~${t.to_n}번`:'끝냈어요')}</summary><form data-id="${id}"><div class="ab"><button type="button" class="b q" data-k="reopen">되돌리기</button></div>${err}</form></details>`;
  const rng=num?`${t.from_n}~${t.to_n}번${done?` · ${t.done_n}번까지 했어요`:''}`:'';
  if(late)return `<div class="tk hot"><div class="tk-r">${head([rng,dueLabel(t.due)+' 마감이 지났어요. 끝냈나요?'].filter(Boolean).join(' · '))}</div><form data-id="${id}"><div class="ab">${upto}<button type="button" class="b q" data-k="zero">아직</button><button type="button" class="b" data-k="done">끝냈다</button></div>${err}</form></div>`;
  return `<details class="tk${daysTo(TODAY,t.due)<=1?' hot':''}" data-t="${id}"><summary class="tk-r">${head([rng,dueLabel(t.due)+'까지',at&&`${lab(DATE)} ${at}에 놓음`].filter(Boolean).join(' · '))}</summary><form data-id="${id}"><div class="ab">${upto}<button type="button" class="b" data-k="done">끝냈다</button></div>${err}</form></details>`}
function renderTasks(){const books=[...new Set(TASKS.map(t=>t.book).filter(Boolean))],need=TASKS.filter(t=>t.status==='ask'||isLate(t,TODAY)).length,left=TASKS.filter(t=>t.status!=='done').length;
  // 다시 그려도 쓰던 글자와 열어 둔 줄은 남긴다
  const keep=new Map([...tasksEl.querySelectorAll('form')].map(f=>[f.dataset.id,[...f.querySelectorAll('input')].map(i=>i.value)])),open=new Set([...tasksEl.querySelectorAll('details[open]')].map(d=>d.dataset.t));
  tasksEl.innerHTML=`<datalist id="bks">${books.map(b=>`<option value="${esc(b)}">`).join('')}</datalist><h2>학원별 숙제<small>${left}개 남음${need?` · 답할 것 ${need}개`:''}</small></h2>`+(byAcademy(TASKS,TODAY).map(g=>`<section class="ac ${subj(g.subject)}"><div class="ac-h"><h3><i class="k"></i>${esc(g.name)}</h3><span>${esc(g.subject)}</span><strong aria-label="남은 숙제 ${g.left}개">${g.left}</strong></div>${g.items.map(taskHtml).join('')}</section>`).join('')||'<p class="none">남은 숙제가 없어요.</p>');
  for(const f of tasksEl.querySelectorAll('form')){const v=keep.get(f.dataset.id);if(!v)continue;while(f.querySelector('.row')&&f.querySelectorAll('input').length<v.length)f.querySelector('.ab').insertAdjacentHTML('beforebegin',rowHtml());f.querySelectorAll('input').forEach((i,n)=>{i.value=v[n]||''})}
  for(const d of tasksEl.querySelectorAll('details'))if(open.has(d.dataset.t))d.open=true;
  const bd=$('#bdg');bd.hidden=!need;bd.textContent=need;tape()}
/* 흐르는 라벨. 한 벌이 화면보다 짧으면 되풀이해 채우고, 똑같은 두 벌을 이어 끊김 없이 돈다. 초당 50px */
let tapeKey='';
function tape(){const box=$('#tape').firstElementChild,g=byAcademy(TASKS,TODAY),key=JSON.stringify(g.map(x=>[x.name,x.left,x.items.map(nameOf)]))+innerWidth;if(key===tapeKey)return;tapeKey=key;
  const unit=g.map(x=>`<span class="l ${subj(x.subject)}"><i class="k"></i>${esc(x.name)}<em>${x.left}</em></span>`+x.items.filter(t=>t.status!=='done').map(t=>`<span>${esc(t.status==='ask'?dueLabel(t.assigned)+' 확인':nameOf(t))}<em>${dday(t)}</em></span>`).join('')).join('')||'<span class="l s-etc"><i class="k"></i>TASK<em>0</em></span><span>남은 숙제 없음</span>';
  box.innerHTML=`<p>${unit}</p>`;const n=Math.max(1,Math.ceil(innerWidth/Math.max(1,box.firstElementChild.offsetWidth))),p=`<p>${unit.repeat(n)}</p>`;box.innerHTML=p+p;box.style.setProperty('--d',Math.round(box.firstElementChild.offsetWidth/50)+'s')}
async function answer(f,body){if(f.dataset.busy)return;f.dataset.busy=1;const er=f.querySelector('.err');er.textContent='';const j=await send({id:f.dataset.id,...body});delete f.dataset.busy;if(!j.ok){er.textContent=j.error;return}
  f.querySelectorAll('input').forEach(i=>{i.value=''});await loadDay(DATE);if(body.op==='none'||body.op==='done')undo(f.dataset.id,body.op==='none'?'숙제 없음으로 저장했어요.':'끝낸 숙제로 저장했어요.')}
let undoT;
function undo(id,t){msg(t);const b=document.createElement('button');b.type='button';b.className='undo';b.textContent='되돌리기';b.onclick=async()=>{const j=await send({op:'reopen',id});if(j.ok)loadDay(DATE);else msg(j.error)};msgEl.append(' ',b);clearTimeout(undoT);undoT=setTimeout(()=>{if(b.isConnected)msg('')},8000)}
tasksEl.addEventListener('submit',e=>{e.preventDefault();const f=e.target;if(!f.querySelector('.row')){const n=f.elements.n?f.elements.n.value.trim():'';if(!n){f.querySelector('.err').textContent='몇 번까지 했는지 넣어 주세요';return}return answer(f,{op:'upto',n})}
  answer(f,{op:'fill',items:[...f.querySelectorAll('.row')].map(r=>Object.fromEntries([...r.querySelectorAll('input')].map(i=>[i.name,i.value.trim()])))})});
tasksEl.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;const f=b.closest('form'),k=b.dataset.k;
  if(k==='more'){f.querySelector('.ab').insertAdjacentHTML('beforebegin',rowHtml());return}
  answer(f,k==='zero'?{op:'upto',n:0}:{op:k})});
/* 좁은 화면에서 시간 놓기 / 숙제 */
$('#vtabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;document.body.dataset.view=b.dataset.v;for(const x of e.currentTarget.children)x.setAttribute('aria-pressed',String(x===b));scrollTo(0,0);layoutLane()});

/* 빈 시간 나누기·합치기, 인강 들음 */
day.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||drag||openId)return;
  if(b.dataset.cut){CUTS=[...new Set([...CUTS,b.dataset.cut])].sort();return recut()}
  if(b.dataset.join){const at=b.dataset.join,i=SLOTS.findIndex(([a])=>hm(a)===at);if(i>0)for(const id in place)if(place[id]===at)place[id]=hm(SLOTS[i-1][0]);CUTS=CUTS.filter(c=>c!==at);save();return recut()}
  if(b.dataset.lec!=null){const n=b.dataset.lec,on=!HEARD.has(n);b.setAttribute('aria-pressed',String(on));const j=await send({op:'lecture',date:DATE,title:n,on});if(j.ok)on?HEARD.add(n):HEARD.delete(n);else{b.setAttribute('aria-pressed',String(!on));msg(j.error)}}});
function recut(){try{localStorage.setItem(CKEY(DATE),JSON.stringify(CUTS))}catch{}plan();built=false;day.innerHTML='';renderDay();layoutLane()}

/* 다음 웨이브(내일 문제집)까지 */
const nx=$('#nx');const tickNx=()=>{const n=new Date(),m=new Date(n);m.setHours(24,0,0,0);const s=Math.round((m-n)/60000);nx.textContent=`다음 웨이브 ${Math.floor(s/60)}시간 ${s%60}분 뒤`};tickNx();setInterval(tickNx,30000);
const msgEl=$('#msg');
function msg(t,href){msgEl.textContent='';if(!t)return;msgEl.append(t);if(href){const a=document.createElement('a');a.href=href;a.textContent=' WS 열기';msgEl.append(a)}}
const TODAY=kd(Date.now()),DATES=[0,1,2].map(i=>kd(Date.parse(TODAY+'T12:00:00+09:00')+i*864e5));
const tabs=$('#dtabs');
tabs.innerHTML=DATES.map((d,i)=>`<button type="button" data-d="${d}">${['오늘','내일','모레'][i]} <span>${lab(d)}</span></button>`).join('');
tabs.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.dataset.d!==DATE&&!drag&&!openId)loadDay(b.dataset.d)});
let first=true,seq=0,EVS=[],NOWM=null;
function plan(){SLOTS=freeSlots(EVS,{now:NOWM,cuts:CUTS});
  DAY=[...EVS.filter(e=>toMin(e.start)!=null&&!isStudy(e.title)).map(e=>({t:e.start,e:e.end||e.start,k:'ev',n:short(e.title),lec:lecturesOf(e.title)})),...SLOTS.map(([a,b])=>({t:hm(a),e:hm(b),k:'slot'}))]
    .sort((a,b)=>a.t.localeCompare(b.t)||(a.k==='ev'?-1:1))}
async function loadDay(date){const my=++seq;
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.d===date));
  let j,k;
  try{const[r,q]=await Promise.all(['/api/box','/api/tasks'].map(p=>fetch(p+'?date='+date,{cache:'no-store',credentials:'same-origin'})));
    if(r.status===401||r.status===503){msg('잠겨 있어요. WS를 PIN으로 연 뒤 다시 열어 주세요.','/decide/ws');return}
    if(!r.ok||!q.ok)throw 0;j=await r.json();k=await q.json()}catch{if(my===seq)msg('일정을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.');return}
  if(my!==seq)return;
  msg('');DATE=date;ready=!!j.ready;
  sent={};const its=j.items||[];for(const it of its)sent[it.book]={start:it.start,end:it.end};
  TASKS=k.items||[];HEARD=new Set(k.lectures||[]);
  // 캘린더에 이미 넘어간 블록은 넘어간 이름과 길이 그대로 둔다(분량이 바뀌어도 다시 보내지 않게)
  BOOKS=TASKS.filter(t=>t.status==='open'&&!isLate(t,TODAY)&&!sent[t.id]).map(t=>toBlock(t,date)).filter(Boolean);
  for(const it of its){const t=TASKS.find(x=>x.id===it.book),b=t&&toBlock(t,date),est=toMin(it.end)-toMin(it.start);
    BOOKS.push({...(b||{id:it.book,sub:'',now:it.title,num:false,done:0,total:1,unit:'개',due:'',src:'',task:t||null,sh:it.title}),name:it.title,est,fin:!!t&&t.status==='done'})}
  // WS가 넣은 일정이 캘린더에서 다시 읽혀 오면 빈 시간을 막지 않게 뺀다
  const mine=new Set(its.map(it=>it.start+'|'+it.title));EVS=(j.events||[]).filter(e=>!mine.has(e.start+'|'+e.title));
  CUTS=null;try{const c=JSON.parse(localStorage.getItem(CKEY(date))||'null');if(Array.isArray(c))CUTS=c}catch{}
  // 이 기기에서 나눈 적이 없으면 캘린더에 넘어간 시작 시각에서 나눈다(다른 기기에서 나눠 넣은 블록이 옮겨진 것으로 보이지 않게)
  if(!CUTS){const ends=new Set(its.map(it=>it.end));CUTS=its.map(it=>it.start).filter(t=>!ends.has(t))}
  NOWM=date===TODAY?toMin(KHM.format(new Date())):null;plan();
  const keys=new Set(SLOTS.map(([a])=>hm(a)));
  let local=null;try{local=JSON.parse(localStorage.getItem(KEY(date))||'null')}catch{}
  place={};
  if(local)for(const [id,t] of Object.entries(local)){if(keys.has(t)&&BOOKS.some(b=>b.id===id))place[id]=t}
  for(const [id,v] of Object.entries(sent)){if(place[id]||(local&&id in local))continue;const m=toMin(v.start),sl=SLOTS.find(([a,b])=>m>=a&&m<b);if(sl)place[id]=hm(sl[0])}
  built=false;day.innerHTML='';renderDay();layoutLane(first);renderTasks();
  first=false}
const QP=new URLSearchParams(location.search);
if(QP.get('embed')){document.body.classList.add('embed')}
loadDay(DATES.includes(QP.get('date'))?QP.get('date'):TODAY);
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{layoutLane();tape()},120)});
window.__ice={get place(){return place},get sent(){return sent},get SLOTS(){return SLOTS},get BOOKS(){return BOOKS},st:()=>({drag:!!drag,raf,d:drag&&{px:[drag.px.x,drag.px.to,drag.px.v],py:[drag.py.x,drag.py.to,drag.py.v],sw:drag.sw,sh:drag.sh,land:drag.land}})};
