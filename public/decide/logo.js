// Sabathia WS 로고(글자만). 머리줄(ws.html #wsLogo)과 오프닝(opening.js)이 같은 그림을 쓴다(2026-12-26)
// 2026-12-29 사용자 요청으로 앞의 컨택트맵 그림을 뺐다(커밋 fc26379 에 있음)
// 오프닝 끝에 로고가 머리줄 자리로 내려앉아 그대로 바뀌므로, 비율·간격은 여기 한 곳에서만 고친다
// 색 두 벌: 'f' = 원래 Sabathia 색(머리줄), 'c' = 성운 NGC 5189 색(오프닝에서만. 사용자 결정)
(function(){
const INKS={c:['#FFF6E6','#FABC60'],f:['#fff','#BED6EA']},F1='700 100px "Inter Tight",Arial,sans-serif',F2='400 100px "Inter Tight",Arial,sans-serif',pd=4;
let mc=null;
/* 글자 폭. 글꼴이 늦게 오면 값이 달라지므로 그릴 때마다 잰다 */
function widths(){
  const x=(mc=mc||document.createElement('canvas').getContext('2d')),ls=v=>{if('letterSpacing' in x)x.letterSpacing=v+'px'};
  x.font=F1;ls(-3.5);const w1=x.measureText('Sabathia').width,cap=(x.measureText('S').actualBoundingBoxAscent||73)/100;
  x.font=F2;ls(-1);const w2=x.measureText('WS').width;return{w1,cap,tw:w1+26+w2};
}
/* 대문자 높이 m(px)일 때의 치수 */
function box(m){const {w1,cap,tw}=widths(),fs=m/cap;return{m,pd,fs,w1,bw:tw*fs/100,wsX:(w1+18)*fs/100}}
/* 폭 w 안에 들어가는 대문자 높이 */
const fit=w=>{const {cap,tw}=widths();return w*cap*100/tw};
function draw(cv,m,key,S){
  const b=box(m);cv.width=Math.ceil((b.bw+pd*2)*S);cv.height=Math.ceil((m*1.3+pd*2)*S);cv.style.width=cv.width/S+'px';cv.style.height=cv.height/S+'px';
  const x=cv.getContext('2d'),ls=v=>{if('letterSpacing' in x)x.letterSpacing=v+'px'};x.setTransform(S,0,0,S,pd*S,pd*S);
  x.fillStyle=INKS[key][0];x.font=F1.replace('100px',b.fs+'px');ls(-.035*b.fs);x.fillText('Sabathia',0,m);
  x.fillStyle=INKS[key][1];x.font=F2.replace('100px',b.fs+'px');ls(-.01*b.fs);x.fillText('WS',(b.w1+26)*b.fs/100,m);
  return b;
}
const fonts=Promise.all([document.fonts.load('700 100px "Inter Tight"','S'),document.fonts.load('400 100px "Inter Tight"','S')]).catch(()=>{});
/* 머리줄: 대문자 높이 22px. 아래 여백은 글자 밑줄이 옆 글자(Vol.)와 맞게 */
const HEAD=22;
function head(){const cv=document.getElementById('wsLogo');if(!cv)return;draw(cv,HEAD,'f',Math.min(4,(devicePixelRatio||1)*2));cv.style.margin=`-${pd}px -${pd}px ${-(parseFloat(cv.style.height)-pd-HEAD)}px -${pd}px`}
addEventListener('DOMContentLoaded',()=>{head();fonts.then(head)});
window.sabLogo={box,fit,draw,fonts,HEAD};
})();
