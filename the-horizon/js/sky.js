/* The sky. One number drives it: e, the sun's height above the horizon in
   viewport heights (positive above, negative below). The colours follow a real
   evening: gold, then ember along the line with dusty rose over it, a thin
   green-blue band above that, and deep blue overhead. No violet.
   Full tier: two WebGL canvases (the sky, and the wet ground that mirrors it).
   Lite tier: stacked CSS gradient layers whose opacity follows e. */
(function () {
  'use strict';
  var HZ = window.HZ = window.HZ || {};
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }

  var F = ['hz', 'low', 'mid', 'up', 'zen', 'lit', 'dark', 'sea', 'core', 'rim', 'line'];
  // e, then the colours above from the line to the zenith, cloud lit and unlit, ground, sun, line; warm band height; cloud amount
  var RAW = [
    [0.16, '#ffdc9c', '#ffb670', '#ee9474', '#a37f97', '#43578e', '#ffe6bd', '#c4807c', '#2a1c2e', '#fff9e6', '#ffc464', '#fff3d2', 1.12, 0.80],
    [0.03, '#ffa94c', '#ff8650', '#dd6c62', '#866683', '#2e4175', '#ffc387', '#94566a', '#1b1728', '#fff2cd', '#ff9240', '#ffdca6', 1.0, 0.78],
    [-0.10, '#ff8f45', '#ec7147', '#b8635c', '#566a80', '#1d3862', '#ff9468', '#51485f', '#111828', '#ffd08c', '#ff6a34', '#ffc08a', 0.68, 0.62],
    [-0.24, '#ea6a32', '#b85640', '#6b5560', '#2b4c66', '#11294a', '#d06a52', '#27304a', '#0a1220', '#ffb070', '#e8552f', '#ff9c62', 0.50, 0.4],
    [-0.42, '#9a4730', '#4b3a46', '#203450', '#112740', '#0a172e', '#54394a', '#121c30', '#060b16', '#ff8a50', '#a8432c', '#c77a58', 0.44, 0.26],
    [-0.70, '#352f42', '#17233a', '#0d192c', '#081222', '#050b18', '#141e30', '#0a1322', '#04070f', '#ff8a50', '#5a3a3a', '#6f6a80', 0.42, 0.12]
  ];
  var DAWN = ['#ffd08a', '#ff9f64', '#b87c78', '#46658a', '#17325c', '#ffc796', '#5f5f7c', '#141d34', '#fff3d6', '#ffa850', '#fff0cf', 0.56, 0.40];
  function key(r) { var k = { raw: r }; F.forEach(function (f, i) { k[f] = hex(r[i]); }); k.band = r[11]; k.dens = r[12]; return k; }
  var KEYS = RAW.map(function (r) { var k = key(r.slice(1)); k.e = r[0]; return k; }), DK = key(DAWN);

  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function blend(a, b, t) {
    var o = {}; for (var k = 0; k < F.length; k++) o[F[k]] = mix(a[F[k]], b[F[k]], t);
    o.band = a.band + (b.band - a.band) * t; o.dens = a.dens + (b.dens - a.dens) * t; return o;
  }
  // the palette for a sun height, and for how far the new day has come (0..1)
  HZ.palette = function (e, dawn) {
    var i = 0;
    while (i < KEYS.length - 2 && e < KEYS[i + 1].e) i++;
    var a = KEYS[i], b = KEYS[i + 1], t = Math.min(1, Math.max(0, (a.e - e) / (a.e - b.e)));
    var p = blend(a, b, smooth(t));
    return dawn > 0 ? blend(p, DK, dawn) : p;
  };
  HZ.rgb = function (c, a) {
    var s = Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255);
    return a == null ? 'rgb(' + s + ')' : 'rgba(' + s + ',' + a + ')';
  };

  /* ---------- CSS layers (lite tier, and the moment before WebGL is ready) ---------- */
  var skyL = [], seaL = [], dawnL = [];
  var STREAK = [[14, 21, 52, 6], [64, 27, 44, 4.6], [34, 40, 46, 3], [92, 44, 40, 3.4], [58, 53, 50, 2], [12, 62, 40, 1.6], [80, 68, 46, 1.3], [40, 77, 44, .9], [70, 85, 52, .6]];
  function h2(a) { var s = Math.round(255 * a).toString(16); return s.length < 2 ? '0' + s : s; }
  function streaks(k, i) {
    var a = [.62, .6, .46, .32, .24, .12, .42][i];
    return STREAK.map(function (s, n) {
      var c = n % 3 === 2 ? k.raw[6] : k.raw[5];
      return 'radial-gradient(' + s[2] + 'vw ' + s[3] + 'vh at ' + s[0] + '% ' + s[1] + '%,' + c + h2(a * (0.45 + 0.4 * ((n * 7) % 5) / 4)) + ',' + c + '00),';
    }).join('');
  }
  function skyCss(k, i) {
    var r = k.raw, b = r[11];
    return streaks(k, i) + 'linear-gradient(to top,' + r[0] + ' 0%,' + r[1] + ' ' + 8 * b + '%,' + r[2] + ' ' + 26 * b + '%,' + r[3] + ' ' + 50 * b + '%,' + r[4] + ' ' + Math.min(98, 92 * b) + '%)';
  }
  function dim(c, m, s, t) { return HZ.rgb(mix([c[0] * m, c[1] * m, c[2] * m], s, t)); }
  function seaCss(k) {                                  // the same sky upside down, darker the nearer it comes
    var b = k.band;
    return 'radial-gradient(60vw 1.2vh at 30% 9%,' + HZ.rgb(k.hz, .28) + ',transparent),radial-gradient(48vw 1.8vh at 74% 18%,' + HZ.rgb(k.low, .22) + ',transparent),radial-gradient(70vw 3vh at 40% 34%,' + HZ.rgb(k.mid, .16) + ',transparent),' +
      'linear-gradient(to bottom,' + dim(k.hz, .86, k.sea, 0) + ' 0%,' + dim(k.low, .66, k.sea, .15) + ' ' + 9 * b + '%,' + dim(k.mid, .5, k.sea, .4) + ' ' + 30 * b + '%,' + dim(k.up, .4, k.sea, .65) + ' ' + 60 * b + '%,' + HZ.rgb(k.sea) + ' 96%)';
  }
  function layer(parent, bg, on) { var s = document.createElement('i'); s.style.background = bg; s.style.opacity = on ? 1 : 0; parent.appendChild(s); return s; }
  HZ.buildCssSky = function () {
    var sky = document.getElementById('sky-css'), sea = document.getElementById('sea-css');
    KEYS.forEach(function (k, i) { skyL.push(layer(sky, skyCss(k, i), !i)); seaL.push(layer(sea, seaCss(k), !i)); });
    dawnL = [layer(sky, skyCss(DK, 6)), layer(sea, seaCss(DK))];
    var st = document.getElementById('stars-css'), sh = [], seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var j = 0; j < 130; j++) sh.push((rnd() * 100).toFixed(2) + 'vw ' + (rnd() * 72).toFixed(2) + 'vh 0 ' + (rnd() > 0.9 ? '1px' : '0') + ' rgba(255,244,230,' + (0.15 + rnd() * 0.5).toFixed(2) + ')');
    st.style.boxShadow = sh.join(',');
  };
  var lastCss = '';
  HZ.paintCss = function (e, dawn) {
    var key = e.toFixed(3) + dawn.toFixed(2);
    if (lastCss === key) return; lastCss = key;
    for (var i = 1; i < KEYS.length; i++) {
      var a = KEYS[i - 1].e, b = KEYS[i].e, o = smooth(Math.min(1, Math.max(0, (a - e) / (a - b)))).toFixed(3);
      skyL[i].style.opacity = o; seaL[i].style.opacity = o;
    }
    dawnL[0].style.opacity = dawnL[1].style.opacity = dawn.toFixed(3);
  };

  /* ---------- WebGL ---------- */
  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform vec2 uRes,uView,uPtr;uniform float uScale,uYOff,uHz,uOblate,uE,uT,uFlash,uSea,uBand,uDens,uFly,uSunA;',
    'uniform vec3 uSun;uniform vec4 uQ[3];',
    'uniform vec3 cHz,cLow,cMid,cUp,cZen,cLit,cDark,cSea,cCore,cRim;',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}',
    'const mat2 M=mat2(1.6,1.2,-1.2,1.6);',
    'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=M*p;a*=.5;}return s;}',
    'float fbm3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*noise(p);p=M*p;a*=.5;}return s;}',
    'vec3 grad(float h){float b=h/uBand;',
    ' vec3 c=mix(cHz,cLow,smoothstep(0.,.075,b));c=mix(c,cMid,smoothstep(.045,.26,b));c=mix(c,cUp,smoothstep(.17,.47,b));return mix(c,cZen,smoothstep(.36,.86,b));}',
    'float stars(vec2 px,float grid,float cut){vec2 cell=floor(px/grid);float hs=hash(cell);if(hs<cut)return 0.;',
    ' vec2 sp=(cell+.2+.6*vec2(hash(cell+3.1),hash(cell+7.7)))*grid;float tw=.7+.3*sin(uT*(1.2+hs*3.)+hs*90.);',
    ' return smoothstep(1.35,0.,length(px-sp))*tw*(.3+.7*(hs-cut)/(1.-cut));}',
    'void main(){',
    ' vec2 px=vec2(gl_FragCoord.x*uScale,uYOff+(uRes.y-gl_FragCoord.y)*uScale);',
    ' float vh=uView.y,vw=uView.x,dx=(px.x-uSun.x)/vh;',
    ' float up=smoothstep(-.34,.04,uE),night=smoothstep(-.24,-.5,uE);',
    ' vec3 col,face=vec3(0.);float faceA=0.;',
    ' if(uSea<.5){',
    '  float h=max(0.,(uHz-px.y)/vh);',
    '  col=grad(h);',
    '  float calm=0.;for(int i=0;i<3;i++){vec2 q=(px-uQ[i].xy)/max(uQ[i].zw,vec2(1.));calm=max(calm,step(1.5,uQ[i].z)*(1.-smoothstep(.45,1.15,length(q))));}',
    // the glow that stays over the place where the sun went
    '  col+=cRim*exp(-abs(dx)*(1.3+1.2*(1.-up)))*exp(-h*7.5/uBand)*(.12+.24*up)*uSunA;',
    '  vec2 ds=(px-uSun.xy)/vh;ds.y/=uOblate;',
    '  ds.x+=(sin(px.y*.42+uT*1.3)*.6+sin(px.y*.19-uT*.8))*.0011*smoothstep(.07,0.,h);',
    '  float d=length(ds),r=uSun.z/vh;',
    // clouds in perspective: they drift with time, and pass overhead as the page moves on
    '  float persp=1./(h+.085);',
    '  vec2 c0=vec2(dx*persp*.5+uT*.011+uPtr.x*.05,persp*.82+uFly+uPtr.y*.05);',
    '  float warp=noise(c0*vec2(.7,1.1)+uT*.012);',
    '  vec2 cp=c0*vec2(.95,2.9)+vec2(warp*.9,warp*.7);',
    '  float n=fbm(cp),n2=fbm3(cp+vec2(.16*clamp(-dx,-1.,1.),.42));',
    '  float rib=noise(cp*vec2(3.6,2.4)+vec2(warp*3.,4.));n+=(rib-.5)*.17*smoothstep(.1,.3,h);',
    '  float th=mix(.78,.42,uDens);',
    '  float dens=smoothstep(th,th+.24,n+.10*noise(cp*3.7+9.))*smoothstep(.02,.11,h)*(1.-smoothstep(.4,.8,h));',
    '  dens*=1.-.92*smoothstep(r*2.6,r*1.15,d)*step(-.2,uE);',
    '  dens*=1.-.85*calm;',
    // lit from below, by whatever is left at the line: the sides that face it catch it, the rest goes grey-blue
    '  float face1=clamp(.5+(n-n2)*3.2,0.,1.);',
    '  float reach=exp(-max(0.,h-.10-uE*.4)*mix(6.5,1.2,smoothstep(-.12,.1,uE)));',
    '  float lit=face1*reach*(.55+.45*exp(-abs(dx)*1.1));',
    '  vec3 cc=mix(cDark,cLit,clamp(lit*1.35,0.,1.));',
    '  cc+=cRim*exp(-abs(dx)*2.4)*.28*lit*up;',
    '  col=mix(col,cc,dens*mix(.62,.86,up));',
    // thin bars of haze low over the line
    '  float bars=smoothstep(.56,.8,noise(vec2(dx*1.7+uT*.006,h*74.-uFly*.6))*.65+noise(vec2(dx*4.3+4.,h*140.))*.35)*smoothstep(.006,.03,h)*smoothstep(.17,.06,h);',
    '  bars*=1.-smoothstep(r*2.,r*1.1,d);',
    '  col=mix(col,mix(cDark,cLit,.35*up),bars*mix(.55,.22,up));',
    '  float disc=smoothstep(r,r-1.5/vh,d);',
    '  vec3 sc=mix(cCore,cRim,smoothstep(r*.55,r*1.15,d)*.12);',
    '  sc=mix(sc,vec3(.5,1.,.66),uFlash);',
    '  face=sc;faceA=disc*uSunA;',
    '  float dd=max(d-r,0.);',
    '  float g=exp(-dd*2.6)*.18+exp(-dd*8.)*.36+exp(-dd*40.)*.16;',
    '  col+=mix(cRim,vec3(.5,1.,.6),uFlash*.7)*g*(1.-disc)*.8*smoothstep(-.2,.02,uE+r)*uSunA;',
    '  if(night>0.){',
    '   float clear=(1.-dens)*(1.-calm)*smoothstep(.02,.22,h);',
    '   col+=vec3(1.,.95,.88)*stars(px,6.,.988)*night*clear*.85;',
    '   vec2 mp=vec2(px.x-vw*.7,(uHz-px.y)-vh*.34)/vh;float ac=mp.x*.82-mp.y*.57,al=mp.x*.57+mp.y*.82;',
    '   float mw=exp(-ac*ac*22.)*pow(fbm(vec2(ac*7.,al*3.2)+5.),1.6);',
    '   col+=vec3(.36,.42,.56)*mw*night*.42*clear;',
    '  }',
    ' } else {',
    // the ground: wet and nearly flat, so it holds the sky the right way down
    '  float dep=max(0.,(px.y-uHz)/vh);',
    '  float z=1./(dep+.012);',
    '  vec2 suv=vec2((px.x-vw*.5)/vh*z*.16+uPtr.x*.25,z*.11+uT*.03+uFly*.5);',
    '  float f=fbm(suv*vec2(1.,1.4)),f2=fbm3(suv*vec2(1.,1.4)+vec2(0.,.1));',
    '  float shade=clamp((f2-f)*4.+.5,0.,1.);',
    '  float rip=(f-.5)*smoothstep(0.,.05,dep);',
    '  float hr=max(0.,dep*1.35+rip*(.05+dep*.7));',
    '  vec3 sky=grad(hr);',
    '  float keep=mix(.84,.24,smoothstep(0.,.33,dep));',
    '  col=mix(cSea,sky*.92,keep*(.72+.5*shade));',
    // ember light along the tops of the swell
    '  col+=mix(cRim,cHz,.5)*shade*shade*exp(-dep*9.)*(.10+.16*up)*exp(-abs(dx)*.7);',
    '  col+=cRim*exp(-abs(dx)*3.2/(1.+dep*5.))*exp(-dep*6.)*up*.30*(.4+.8*shade)*uSunA;',
    '  float road=exp(-abs(dx)*(9./(1.+dep*9.)))*exp(-dep*4.);',
    '  col+=mix(cRim,cCore,.4)*road*smoothstep(.40,.8,shade*.7+f*.5)*.62*smoothstep(-.1,.02,uE+.06)*uSunA;',
    '  col+=vec3(.5,1.,.65)*uFlash*exp(-dep*30.)*exp(-abs(dx)*3.)*.5;',
    '  if(night>0.){vec2 sp=vec2(px.x+rip*26.,(uHz-(px.y-uHz)*1.0));col+=vec3(1.,.95,.88)*stars(sp*vec2(1.,.62),6.,.988)*night*.34*smoothstep(.02,.1,dep)*(1.-smoothstep(.16,.32,dep));}',
    ' }',
    // roll the highlights off by their brightest channel, so gold stays gold
    ' float m=max(col.r,max(col.g,col.b));',
    ' if(m>.88){float q=.88+.12*(1.-exp(-(m-.88)/.16));col=mix(col*q/m,vec3(q),clamp((m-1.3)*.3,0.,.35));}',
    ' if(uSea<.5)col=mix(col,face,faceA);',
    ' col+=(hash(gl_FragCoord.xy+fract(uT*7.)*91.)-.5)*.011;',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  HZ.program = function (gl, vs, fs) {
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    var v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs), p = gl.createProgram();
    if (!v || !f) return null;
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  function makeGL(canvas) {
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    var prog = HZ.program(gl, VERT, FRAG); if (!prog) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = {};
    ['uRes', 'uScale', 'uYOff', 'uView', 'uHz', 'uSun', 'uOblate', 'uE', 'uT', 'uFlash', 'uSea', 'uPtr', 'uBand', 'uDens', 'uFly', 'uSunA', 'uQ',
      'cHz', 'cLow', 'cMid', 'cUp', 'cZen', 'cLit', 'cDark', 'cSea', 'cCore', 'cRim'].forEach(function (n) { u[n] = gl.getUniformLocation(prog, n); });
    return { gl: gl, u: u, canvas: canvas };
  }

  var ctxs = null, SCALE = 0.62;
  HZ.glStart = function () {
    try {
      var a = document.createElement('canvas'), b = document.createElement('canvas');
      a.className = b.className = 'gl';
      var A = makeGL(a), B = A && makeGL(b);
      if (!A || !B) return false;
      document.getElementById('sky').appendChild(a);
      document.getElementById('sea-css').parentNode.insertBefore(b, document.getElementById('sea-css').nextSibling);
      ctxs = [A, B];
      [a, b].forEach(function (c) { c.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); if (ctxs && ctxs[0].canvas === a && HZ.onGLLost) HZ.onGLLost(); }); });
      return true;
    } catch (err) { return false; }
  };
  HZ.glStop = function () {
    if (!ctxs) return;
    var old = ctxs; ctxs = null;
    old.forEach(function (c) {
      if (c.canvas.parentNode) c.canvas.parentNode.removeChild(c.canvas);
      var ext = c.gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    });
  };
  HZ.glActive = function () { return !!ctxs; };

  // s: { vw, vh, hz, skyH, seaH, sunX, sunY, sunR, sunA, oblate, e, t, flash, fly, ptrX, ptrY, pal, quiet: [12 numbers] }
  HZ.glRender = function (s) {
    if (!ctxs) return;
    var k = SCALE * Math.min(window.devicePixelRatio || 1, 1.25), p = s.pal;
    for (var i = 0; i < 2; i++) {
      var c = ctxs[i], gl = c.gl, u = c.u, hCss = i ? s.seaH : s.skyH;
      var w = Math.max(2, Math.round(s.vw * k)), h = Math.max(2, Math.round(hCss * k));
      if (c.canvas.width !== w || c.canvas.height !== h) { c.canvas.width = w; c.canvas.height = h; }
      gl.viewport(0, 0, w, h);
      // the sky canvas runs a little below the line; no need to paint what the ground hides
      if (!i) { var cut = Math.max(0, Math.floor((s.skyH - s.hz) * k) - 2); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cut, w, h - cut); }
      gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uScale, s.vw / w); gl.uniform1f(u.uYOff, i ? s.hz : 0);
      gl.uniform2f(u.uView, s.vw, s.vh); gl.uniform1f(u.uHz, s.hz);
      gl.uniform3f(u.uSun, s.sunX, s.sunY, s.sunR); gl.uniform1f(u.uSunA, s.sunA); gl.uniform1f(u.uOblate, s.oblate);
      gl.uniform1f(u.uE, s.e); gl.uniform1f(u.uT, s.t); gl.uniform1f(u.uFlash, s.flash); gl.uniform1f(u.uSea, i);
      gl.uniform2f(u.uPtr, s.ptrX, s.ptrY); gl.uniform1f(u.uBand, p.band); gl.uniform1f(u.uDens, p.dens); gl.uniform1f(u.uFly, s.fly);
      gl.uniform4fv(u.uQ, s.quiet);
      gl.uniform3fv(u.cHz, p.hz); gl.uniform3fv(u.cLow, p.low); gl.uniform3fv(u.cMid, p.mid); gl.uniform3fv(u.cUp, p.up); gl.uniform3fv(u.cZen, p.zen);
      gl.uniform3fv(u.cLit, p.lit); gl.uniform3fv(u.cDark, p.dark); gl.uniform3fv(u.cSea, p.sea); gl.uniform3fv(u.cCore, p.core); gl.uniform3fv(u.cRim, p.rim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
})();
