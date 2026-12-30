/* Sabathia 커브드 글라스 굴절: 디자인 시스템 components/bundle.js 그대로 + 페이지에서 한 번 부르기.
   Chromium에서만 유리 가장자리가 뒤 화면을 휘게 하고, 나머지는 CSS 흐림 유리로 남는다. 동작 줄이기 설정이어도 굴절은 정지 화면이라 켠다 */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var count = 0;
  function supported() {
    var uad = navigator.userAgentData;
    return !!(uad && uad.brands && uad.brands.some(function (b) { return /Chromium/.test(b.brand); }));
  }
  function defs() {
    var s = document.getElementById('sb-glass-defs');
    if (!s) {
      s = document.createElementNS(NS, 'svg');
      s.setAttribute('id', 'sb-glass-defs');
      s.setAttribute('width', '0'); s.setAttribute('height', '0');
      s.setAttribute('aria-hidden', 'true');
      s.style.position = 'absolute';
      document.body.appendChild(s);
    }
    return s;
  }
  // 2026-12-24 랙 줄이기: 지도는 매끈해서 1/Q 크기로 계산하고 feImage가 늘려 쓴다(점 수 1/Q²). 큰 Morning Brief 판에서 로딩 때 1초 가까이 멈추던 것
  var Q = 4;
  function makeMap(W, H, r, bezel) {
    var w = Math.max(2, Math.ceil(W / Q)), h = Math.max(2, Math.ceil(H / Q));
    r /= Q; bezel /= Q;
    // 캔버스 없이 BMP 바이트를 바로 만든다(캔버스 읽어 내기 toDataURL이 기기에 따라 수백 ms 멈췄다)
    var row = (w * 3 + 3) & ~3, size = 54 + row * h, b = new Uint8Array(size), v = new DataView(b.buffer);
    b[0] = 66; b[1] = 77; v.setUint32(2, size, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true);
    v.setInt32(18, w, true); v.setInt32(22, -h, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, row * h, true);
    var hx = w / 2, hy = h / 2;
    r = Math.min(r, hx, hy);
    for (var y = 0; y < h; y++) {
      var o = 54 + y * row;
      for (var x = 0; x < w; x++) {
        var px = x + 0.5 - hx, py = y + 0.5 - hy;
        var qx = Math.abs(px) - (hx - r), qy = Math.abs(py) - (hy - r);
        var dist, nx, ny;
        if (qx > 0 && qy > 0) { var L = Math.hypot(qx, qy); dist = L - r; nx = (qx / L) * Math.sign(px); ny = (qy / L) * Math.sign(py); }
        else if (qx > qy) { dist = qx - r; nx = Math.sign(px); ny = 0; }
        else { dist = qy - r; nx = 0; ny = Math.sign(py); }
        var inset = -dist, m = 0;
        if (inset > 0 && inset < bezel) { var t = 1 - inset / bezel; m = t * t; }
        var i = o + x * 3; // BMP는 파랑·초록·빨강 순서
        b[i] = 128; b[i + 1] = Math.round(128 - ny * m * 127); b[i + 2] = Math.round(128 - nx * m * 127);
      }
    }
    var str = '';
    for (var k = 0; k < size; k += 8192) str += String.fromCharCode.apply(null, b.subarray(k, k + 8192));
    return 'data:image/bmp;base64,' + btoa(str);
  }
  function cssNum(el, name, fallback) {
    var v = parseFloat(getComputedStyle(el).getPropertyValue(name));
    return isNaN(v) ? fallback : v;
  }
  function refract(el, opts) {
    if (!el || !supported()) return false;
    opts = opts || {};
    var id = 'sb-glass-' + (++count);
    var f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', id);
    f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', '100%'); f.setAttribute('height', '100%');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = '<feImage x="0" y="0" preserveAspectRatio="none" result="map"></feImage>' +
      '<feGaussianBlur in="SourceGraphic" result="soft"></feGaussianBlur>' +
      '<feDisplacementMap in="soft" in2="map" xChannelSelector="R" yChannelSelector="G" result="bent"></feDisplacementMap>' +
      '<feColorMatrix in="bent" type="saturate"></feColorMatrix>';
    defs().appendChild(f);
    var lastW = 0, lastH = 0;
    function build() {
      var w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h || (w === lastW && h === lastH)) return;
      lastW = w; lastH = h;
      var radius = opts.radius != null ? opts.radius : parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      var bezel = opts.bezel != null ? opts.bezel : (el.dataset.bezel ? parseFloat(el.dataset.bezel) : cssNum(document.documentElement, '--glass-bezel', 30));
      var scale = opts.scale != null ? opts.scale : cssNum(document.documentElement, '--glass-refraction', 70);
      var im = f.querySelector('feImage');
      im.setAttribute('href', makeMap(w, h, radius, bezel));
      im.setAttribute('width', w); im.setAttribute('height', h);
      f.querySelector('feGaussianBlur').setAttribute('stdDeviation', String(cssNum(el, '--glass-soften', 2.5))); // 판마다 흐림 세기를 달리할 수 있게(글 읽는 Morning Brief 판은 더 흐리게)
      f.querySelector('feDisplacementMap').setAttribute('scale', String(scale));
      f.querySelector('feColorMatrix').setAttribute('values', String(cssNum(document.documentElement, '--glass-saturate', 1.6)));
      el.style.webkitBackdropFilter = 'url(#' + id + ')';
      el.style.backdropFilter = 'url(#' + id + ')';
      el.classList.add('is-refracting');
    }
    build();
    var ro = null, t = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () { clearTimeout(t); t = setTimeout(build, 120); });
      ro.observe(el);
    }
    return function stop() {
      if (ro) ro.disconnect();
      clearTimeout(t);
      el.style.webkitBackdropFilter = ''; el.style.backdropFilter = '';
      el.classList.remove('is-refracting');
      if (f.parentNode) f.parentNode.removeChild(f);
    };
  }
  function refractAll(root) {
    var list = (root || document).querySelectorAll('.sb-glass[data-refract]');
    var stops = [];
    for (var i = 0; i < list.length; i++) { var s = refract(list[i]); if (s) stops.push(s); }
    return stops;
  }
  window.Sabathia = window.Sabathia || {};
  window.Sabathia.refract = refract;
  window.Sabathia.refractAll = refractAll;
  window.Sabathia.refractSupported = supported;
  // 위치 표시는 ws.js가 채운 뒤에 크기가 정해지니, 첫 그림 다음 틱에 건다
  // 첫 화면이 다 그려진 뒤 한가할 때 한 장씩 건다(로딩 중에 한꺼번에 계산하지 않게)
  var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 200); };
  var go = function () {
    var list = [].slice.call(document.querySelectorAll('.sb-glass[data-refract]'));
    (function next() { var el = list.shift(); if (!el) return; idle(function () { refract(el); next(); }, { timeout: 1500 }); })();
  };
  // 오프닝(opening.js, html.sab-booting)이 도는 동안에는 굴절을 계산하지 않는다(부팅 애니메이션이 끊기지 않게)
  var start = function () {
    var de = document.documentElement;
    if (!de.classList.contains('sab-booting')) return go();
    var mo = new MutationObserver(function () { if (!de.classList.contains('sab-booting')) { mo.disconnect(); go(); } });
    mo.observe(de, { attributes: true, attributeFilter: ['class'] });
  };
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
