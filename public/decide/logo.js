// Sabathia WS 로고(컨택트맵 + Sabathia WS). 머리줄(ws.html #wsLogo)과 PIN 오프닝(pin.js)이 같은 그림을 쓴다(2026-12-26)
// 오프닝 끝에 로고가 머리줄 자리로 내려앉아 그대로 바뀌므로, 비율·간격은 여기 한 곳에서만 고친다
// 색 두 벌: 'f' = 원래 Sabathia 색(머리줄), 'c' = 성운 NGC 5189 색(로그인할 때만. 사용자 결정)
(function(){
/* 컨택트맵: boot.js 와 같은 데이터(8Å 이내 거리 ×10, 위쪽 삼각형) */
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
const INKS={c:['#FFF6E6','#FABC60'],f:['#fff','#BED6EA']},F1='700 100px "Inter Tight",Arial,sans-serif',F2='400 100px "Inter Tight",Arial,sans-serif',pd=4;
let mc=null;
/* 글자 폭. 글꼴이 늦게 오면 값이 달라지므로 그릴 때마다 잰다 */
function widths(){
  const x=(mc=mc||document.createElement('canvas').getContext('2d')),ls=v=>{if('letterSpacing' in x)x.letterSpacing=v+'px'};
  x.font=F1;ls(-3.5);const w1=x.measureText('Sabathia').width,cap=(x.measureText('S').actualBoundingBoxAscent||73)/100;
  x.font=F2;ls(-1);const w2=x.measureText('WS').width;return{w1,cap,tw:w1+26+w2};
}
/* 지도 높이 m(px)일 때의 치수 */
function box(m){const {w1,cap,tw}=widths(),fs=m/cap,gap=m*.32;return{m,pd,fs,gap,w1,bw:m+gap+tw*fs/100,wsX:gap+m+(w1+18)*fs/100}}
/* 폭 w 안에 들어가는 지도 높이 */
const fit=w=>{const {cap,tw}=widths();return w/(1.32+tw/(cap*100))};
function draw(cv,m,key,S){
  const b=box(m);cv.width=Math.ceil((b.bw+pd*2)*S);cv.height=Math.ceil((m*1.3+pd*2)*S);cv.style.width=cv.width/S+'px';cv.style.height=cv.height/S+'px';
  const x=cv.getContext('2d'),ls=v=>{if('letterSpacing' in x)x.letterSpacing=v+'px'},cs=m/n;x.setTransform(S,0,0,S,pd*S,pd*S);
  for(const c of cells){const g=c.on?0:cs*.14;x.fillStyle=`rgb(${c[key].map(Math.round)})`;x.fillRect(c.j*cs+g/2,c.i*cs+g/2,cs-g,cs-g)}
  x.fillStyle=INKS[key][0];x.font=F1.replace('100px',b.fs+'px');ls(-.035*b.fs);x.fillText('Sabathia',m+b.gap,m);
  x.fillStyle=INKS[key][1];x.font=F2.replace('100px',b.fs+'px');ls(-.01*b.fs);x.fillText('WS',m+b.gap+(b.w1+26)*b.fs/100,m);
  return b;
}
const fonts=Promise.all([document.fonts.load('700 100px "Inter Tight"','S'),document.fonts.load('400 100px "Inter Tight"','S')]).catch(()=>{});
/* 머리줄: 지도 높이 22px. 아래 여백은 글자 밑줄이 옆 글자(Vol.)와 맞게 */
const HEAD=22;
function head(){const cv=document.getElementById('wsLogo');if(!cv)return;draw(cv,HEAD,'f',Math.min(4,(devicePixelRatio||1)*2));cv.style.margin=`-${pd}px -${pd}px ${-(parseFloat(cv.style.height)-pd-HEAD)}px -${pd}px`}
addEventListener('DOMContentLoaded',()=>{head();fonts.then(head)});
window.sabLogo={n,cells,box,fit,draw,fonts,HEAD};
})();
