/* WebGL sky: gradient from the shared palette, glow around the sun, a flattened disc,
   two cloud decks lit from below, stars and the Milky Way. The noise bytes and the
   cloud recipe are shared with the light sky (sky-lite.js), so both tiers show the same clouds. */
(function () {
  'use strict';
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uRidge,uT,uC,uHy,uPx,uSunEl,uSunR,uFlash,uGlowA,uStars,uLit1,uLit2,uMw;',
    'uniform vec2 uSun;uniform sampler2D uN;uniform vec4 uQ[4];uniform vec4 uQS;',
    'uniform vec3 uZen,uMid,uLo,uHz,uHzA,uGlow,uSunC,uCl,uCs,uSh;',
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    /* value noise out of a small random texture: one fetch per octave */
    'float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uN,(i+f+.5)/256.).r;}',
    'const mat2 M=mat2(1.6,1.2,-1.2,1.6);',
    'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n2(p);p=M*p+3.7;a*=.5;}return s;}',
    'float fbm3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n2(p);p=M*p+3.7;a*=.5;}return s;}',
    'vec3 scr(vec3 a,vec3 b){return 1.-(1.-a)*(1.-b);}',
    'float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    /* high deck: ice cloud drawn out along lines that run toward the sun, so perspective fans them
       across the sky. low deck: broken, heavier. x is across the sun line, y along it */
    'float hi(vec2 q){float w=fbm3(q*.55+1.3),v=fbm3(q*vec2(.5,.35)+9.2);return fbm(vec2(q.x*1.25+w*1.9,q.y*.5+v*1.5));}',
    'float lw(vec2 q){float w=fbm3(q*.8+7.1);return fbm(q*vec2(1.05,1.35)+w*1.25);}',
    /* one layer of stars on a grid of cells `sz` degrees wide */
    'vec3 stars(vec2 a,float sz,float keep,float gain,float on){vec2 sp=a/sz,id=floor(sp),f=fract(sp);float b=hs(id+3.1);if(b<keep)return vec3(0.);',
    ' float br=(b-keep)/(1.-keep);br*=br*br;vec2 pos=vec2(hs(id),hs(id+17.3))*.7+.15;float dp=length((f-pos)*sz)*uPx;',
    ' float vis=smoothstep(1.-br,1.-br+.22,on),tw=.8+.2*sin(uT*(1.3+b*3.)+b*40.),k=min(1.,uPx/22.);',
    ' vec3 sc=mix(vec3(1.,.84,.68),vec3(.78,.87,1.),hs(id+9.));',
    ' return sc*vis*tw*gain*((.16+1.5*br)*exp(-dp*dp/((.34+br*2.1)*k+.12))+br*br*.2*exp(-dp/(3.*k)));}',
    'void main(){',
    ' vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);',
    ' float e=(uHy-px.y)/uPx;',
    ' if(e<-3.){gl_FragColor=vec4(0.,0.,0.,1.);return;}',
    ' float az=(px.x-uRes.x*.5)/uPx;',
    ' vec2 ds=vec2((px.x-uSun.x)/uPx,e-uSunEl);',
    ' float dsun=length(ds*vec2(1.,1.3));',
    ' float ee=max(e,0.),r0=length(ds);',
    ' float side=.78*exp(-abs(ds.x)/34.)+.22*exp(-abs(ds.x)/95.);',
    ' vec3 hz=mix(uHzA,uHz,side);',
    ' vec3 lo=mix(mix(uLo,uHzA,.4),uLo,side);',
    ' vec3 c=mix(hz,lo,smoothstep(0.,6.5,ee));',
    ' c=mix(c,uMid,smoothstep(4.,18.,ee));',
    ' c=mix(c,uZen,smoothstep(13.,29.,ee));',
    /* glow: tight core, wide halo, long band along the horizon */
    ' float band=exp(-ee/2.6)*exp(-abs(ds.x)/28.);',
    ' float g=uGlowA*(.34*exp(-max(r0-uSunR,0.)/.8)+.2*exp(-max(r0-uSunR,0.)/2.6)+.54*exp(-dsun/9.)+.32*exp(-dsun/26.)+.35*band);',
    ' float ang=atan(ds.y,ds.x);',
    ' float rays=n2(vec2(ang*9.,uT*.04))*n2(vec2(ang*19.+4.,uT*.03+2.));',
    ' g+=uGlowA*rays*exp(-dsun/16.)*smoothstep(0.,2.5,ee)*smoothstep(uSunR,uSunR+4.,dsun)*.3;',
    ' c=scr(c,uGlow*g*.72);',
    /* sun disc: flattened by refraction, redder at its lower limb */
    ' vec2 sd=ds;sd.y/=mix(.9,1.,smoothstep(0.,5.,uSunEl));',
    ' sd.x+=(n2(vec2(e*5.,uT*.5))-.5)*.07*smoothstep(2.6,.2,e);',
    ' float r=length(sd);',
    ' float disc=smoothstep(uSunR+.05,uSunR-.09,r);',
    ' float limb=clamp(sd.y/uSunR*.5+.5,0.,1.);',
    ' float low=smoothstep(6.,1.6,uSunEl);',
    ' vec3 dc=mix(mix(uSunC,vec3(1.,.97,.86),.72),mix(vec3(1.,.62,.26),vec3(1.,.96,.76),smoothstep(-.1,.75,limb)),low);',
    ' dc+=vec3(.0,.06,.07)*low*smoothstep(1.,.0,r/uSunR);',
    ' dc=max(dc,min(c+vec3(.04,.02,.03),1.));',
    ' float top=uSunEl+uSunR;',
    ' dc=mix(dc,vec3(.42,1.,.58),uFlash*smoothstep(top-.8,top,e));',
    ' c=mix(c,dc,disc);',
    ' vec2 fl=vec2(ds.x/1.1,(e-uRidge-.05)/.12);',
    ' c=mix(c,vec3(.62,1.,.72),smoothstep(1.,.55,length(fl))*uFlash);',
    ' c=scr(c,vec3(.2,1.,.45)*uFlash*exp(-length(vec2(ds.x,(e-uRidge)*1.6))/.7)*.55);',
    ' vec3 skyc=c;',
    ' if(e>.1){',
    /* long bars of haze low over the hills; the sun sinks through them */
    '  float bn=n2(vec2(az*.045+3.+uC*.12,e*1.55))*.62+n2(vec2(az*.16+uC*.3,e*4.3+9.))*.38;',
    '  float bar=smoothstep(.52,.76,bn)*smoothstep(.3,1.,e)*smoothstep(6.2,2.4,e);',
    '  vec3 bc=mix(mix(uCs,hz,.45),uCl,.3*uLit2);',
    '  bc=mix(bc,mix(uSunC*.93,uGlow,.6),exp(-dsun/2.4)*.72*uLit2);',
    '  c=mix(c,bc,bar*.55*(1.-.2*disc));',
    /* two cloud decks in perspective, each lit from the sun side and from below */
    '  float er=radians(e+.9),ar=radians(az*.85);',
    '  vec3 d=vec3(cos(er)*sin(ar),sin(er),cos(er)*cos(ar));',
    '  vec2 p=d.xz/d.y;',
    '  float sa=radians((uSun.x-uRes.x*.5)/uPx*.85);',
    '  vec2 sv=vec2(sin(sa),cos(sa));',
    '  vec2 L=normalize(sv*9.-p*.35);',
    '  float fw=exp(-dsun/13.),fw2=exp(-dsun/40.),nr=exp(-dsun/5.);',
    '  mat2 Rt=mat2(sv.y,sv.x,-sv.x,sv.y);',               // columns: turns p so y runs toward the sun
    '  vec2 q=(Rt*p)*vec2(.92,.92)+vec2(uC*.35+4.1,-uC+2.6);',
    '  vec2 Lq=vec2(0.,1.);',
    '  float bank=fbm3(q*vec2(.34,.2)+vec2(uC*.03,5.7));',
    '  float cov=.6-bank*.34;',
    '  float n=hi(q),nl=hi(q+vec2(.05,.17));',
    '  float d1=smoothstep(cov-.02,cov+.27,n)*smoothstep(2.,8.,e);',
    '  float rip=n2(q*vec2(5.2,3.1)+n*3.)*n2(q*vec2(11.,5.)+4.);',      // a fine ripple, only in patches
    '  d1*=1.-.62*smoothstep(.42,.6,bank)*smoothstep(.34,.12,rip);',
    '  float s1=clamp(.52+(n-nl)*5.,0.,1.);',
    '  vec3 gold=mix(uCl,mix(uSunC,vec3(1.,.9,.7),.4),.75*fw*uLit2+.1);',
    '  vec3 rose=mix(uCl,vec3(uCl.r*.92,uCl.g*.66,uCl.b*1.06),.55*(1.-fw2));',
    '  vec3 hot=mix(rose,gold,clamp(fw*1.5+.12,0.,1.));',
    '  vec3 sh1=mix(skyc,uCs,.5);',
    '  vec3 l1=mix(sh1,hot,uLit1*(.26+.74*s1)*(.66+.34*fw2));',
    '  l1=scr(l1,uGlow*uGlowA*nr*.45*(1.-d1*.6));',
    '  c=mix(c,l1,d1*.88*(1.-.5*disc));',
    '  vec2 rr=(Rt*p)*vec2(1.0,.66)+vec2(uC*.8+3.4,-uC*.5+7.3);',
    '  float cv2=.6-fbm3(rr*.3+2.2)*.24;',
    '  float m=lw(rr),ml=lw(rr+vec2(.03,.2));',
    '  float d2=smoothstep(cv2,cv2+.17,m)*smoothstep(1.4,4.2,e)*smoothstep(25.,9.,e);',
    '  float s2=clamp(.4+(m-ml)*5.5,0.,1.),core=smoothstep(.25,1.,d2);',
    '  vec3 sh2=mix(skyc,uCs,.78)*(.97-.12*core);',
    '  vec3 l2=mix(sh2,hot*(.92+.2*fw),uLit2*s2*(.5+.5*fw2)*(1.-.4*core));',
    '  l2=scr(l2,uGlow*uGlowA*nr*.85*(1.-core));',
    '  c=mix(c,l2,d2*.9*(1.-.15*disc));',
    '  if(uStars>.01){',
    '   vec2 a=vec2(az+uT*.0015,e);float clear=smoothstep(1.5,10.,e)*(1.-d2*.9)*(1.-d1*.7);',
    /* the Milky Way: a leaning band, broken by dust, brightest low on the right. imagined, like the clouds */
    '   float am=a.x+uMw;vec2 mv=vec2(am*.52+a.y*.854,am*.854-a.y*.52)-vec2(18.,1.2);',   // along, across
    '   float wv=(fbm3(mv*.09+2.)-.45)*7.,ac=mv.y+wv,wd=5.4+1.6*sin(mv.x*.12);',
    '   float mw=exp(-ac*ac/(wd*wd))*(.5+.7*exp(-pow((mv.x-2.)/16.,2.)));',
    '   float cl1=fbm(mv*vec2(.42,.6)+11.),dust=smoothstep(.4,.6,fbm(mv*vec2(.22,.6)+vec2(3.,wv*.1)))*exp(-pow((ac+.4)/3.2,2.));',
    '   float on=uStars*uStars;mw*=on*clear*(1.-.86*dust);',
    '   c+=mix(vec3(.36,.42,.72),vec3(1.,.76,.66),smoothstep(.3,.7,cl1)*exp(-ac*ac/12.))*mw*(.12+1.5*cl1*cl1);',
    '   float quiet=1.;',                                                  // stars make room for the words
    '   for(int i=0;i<4;i++){vec2 o=max(uQ[i].xy-px,px-uQ[i].zw);quiet*=smoothstep(0.,uPx*1.3,max(max(o.x,o.y),0.));}',
    '   vec3 s=stars(a,2.3,.45,1.1,uStars)+stars(a+41.3,.9,.6,.75,on)+stars(a+17.7,.36,.8-.62*clamp(mw*1.5,0.,1.),.6+.7*mw,on*uStars);',
    '   c+=s*clear*quiet;',
    '  }',
    ' }',
    /* haze over the far horizon */
    ' c=mix(c,scr(hz,uGlow*g*.3),exp(-ee/1.1)*.36*(1.-disc*.85));',
    /* grade: a little more colour and contrast while the light is good */
    ' float lu=dot(c,vec3(.3,.55,.15)),gr=clamp(uGlowA,0.,1.);',
    ' c=mix(vec3(lu),c,1.+.26*gr);',
    ' c=mix(c,c*c*(3.-2.*c),.24*gr);',
    /* the shade behind words: the sky itself goes a little deeper there */
    ' float sh=0.;',
    ' for(int i=0;i<4;i++){vec2 h=(uQ[i].zw-uQ[i].xy)*.5+uPx*vec2(9.,7.),o=abs(px-(uQ[i].xy+uQ[i].zw)*.5)/h;float k=1.-smoothstep(.5,1.,pow(pow(o.x,3.)+pow(o.y,3.),.3333));sh=1.-(1.-sh)*(1.-k*uQS[i]);}',
    ' c=mix(c,mix(uSh,c*uSh*2.2,.35),sh);',
    ' c+=(h21(gl_FragCoord.xy+fract(uT))-.5)/200.;',
    ' gl_FragColor=vec4(c,1.);',
    '}'
  ].join('\n');

  // 256x256 random bytes from a fixed seed, so the evening's clouds are always the same clouds
  var N = new Uint8Array(65536), z = 20241;
  for (var i = 0; i < 65536; i++) { z = (z * 1664525 + 1013904223) >>> 0; N[i] = z >>> 24; }

  var QB = new Float32Array(16), QK = new Float32Array(4);

  function SkyGL(canvas) {
    var me = this;
    this.canvas = canvas; this.scale = 1; this.lost = false; this.live = false; this.failed = false;
    this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!this.gl) throw new Error('no webgl');
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); me.lost = true; me.live = false; if (me.onlost && !me.freed) me.onlost(); });
    canvas.addEventListener('webglcontextrestored', function () { if (me.freed) return; me.lost = false; me.begin(); });
    this.begin();
  }
  /* compile without waiting; ready() says when the driver has finished */
  SkyGL.prototype.begin = function () {
    var gl = this.gl, pr = this.pr = gl.createProgram();
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (d) { var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(pr, s); if (d[0] === gl.FRAGMENT_SHADER) pr.fs = s; });
    gl.linkProgram(pr); this.live = false;
  };
  SkyGL.prototype.ready = function () {
    var gl = this.gl, pr = this.pr, U = {};
    if (this.live) return true;
    if (this.lost || this.failed) return false;
    if (this.par && !gl.getProgramParameter(pr, this.par.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { this.failed = true; if (window.console) console.warn(gl.getProgramInfoLog(pr) || gl.getShaderInfoLog(pr.fs)); return false; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, N);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    ['uRes', 'uRidge', 'uT', 'uC', 'uHy', 'uPx', 'uSunEl', 'uSunR', 'uFlash', 'uGlowA', 'uStars', 'uLit1', 'uLit2', 'uMw', 'uSun', 'uQ', 'uQS',
      'uZen', 'uMid', 'uLo', 'uHz', 'uHzA', 'uGlow', 'uSunC', 'uCl', 'uCs', 'uSh'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    this.U = U; return (this.live = true);
  };
  SkyGL.prototype.size = function (w, h, scale) {
    this.scale = scale;
    var W = Math.max(2, Math.round(w * scale)), H = Math.max(2, Math.round(h * scale));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
  };
  SkyGL.prototype.free = function () { this.freed = true; this.live = false; var x = this.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
  /* s: {hy, pxDeg, sunX, sunY (css px), sunEl, flash, t, c, quiet, qs}, p: palette */
  SkyGL.prototype.draw = function (s, p) {
    var gl = this.gl, U = this.U, k = this.scale, i;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(U.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(U.uT, s.t); gl.uniform1f(U.uC, s.c); gl.uniform1f(U.uHy, s.hy * k); gl.uniform1f(U.uPx, s.pxDeg * k);
    gl.uniform2f(U.uSun, s.sunX * k, s.sunY * k);
    gl.uniform1f(U.uSunEl, s.sunEl); gl.uniform1f(U.uSunR, s.sunR); gl.uniform1f(U.uFlash, s.flash);
    gl.uniform1f(U.uGlowA, p.glowA); gl.uniform1f(U.uStars, p.stars); gl.uniform1f(U.uLit1, p.lit1); gl.uniform1f(U.uLit2, p.lit2);
    gl.uniform1f(U.uRidge, s.ridge || 0); gl.uniform1f(U.uMw, s.mw);
    gl.uniform3fv(U.uZen, p.zen); gl.uniform3fv(U.uMid, p.mid); gl.uniform3fv(U.uLo, p.lo); gl.uniform3fv(U.uHz, p.hz);
    gl.uniform3fv(U.uHzA, p.hzA); gl.uniform3fv(U.uGlow, p.glow); gl.uniform3fv(U.uSunC, p.sun); gl.uniform3fv(U.uCl, p.cl); gl.uniform3fv(U.uCs, p.cs); gl.uniform3fv(U.uSh, p.shade);
    for (i = 0; i < 16; i++) QB[i] = s.quiet[i] * k;
    for (i = 0; i < 4; i++) QK[i] = s.qs[i];
    gl.uniform4fv(U.uQ, QB); gl.uniform4fv(U.uQS, QK);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /* Reads `rows` lines of real pixels out of the frame just drawn, inside a css-px rectangle.
     Only valid in the same task as draw(). Returns an array of [r,g,b] in 0..1. */
  SkyGL.prototype.sample = function (x0, y0, x1, y1, rows) {
    var gl = this.gl, k = this.scale, H = this.canvas.height, out = [];
    var X = Math.max(0, Math.round(x0 * k)), w = Math.min(this.canvas.width, Math.round(x1 * k)) - X;
    if (w < 4 || y1 - y0 < 4) return out;
    var buf = new Uint8Array(w * 4), step = Math.max(1, Math.floor(w / 24));
    for (var r = 0; r < rows; r++) {
      var y = H - 1 - Math.round((y0 + (y1 - y0) * (r + 0.5) / rows) * k);
      if (y < 0 || y >= H) continue;
      gl.readPixels(X, y, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      for (var i = 0; i < w; i += step) out.push([buf[i * 4] / 255, buf[i * 4 + 1] / 255, buf[i * 4 + 2] / 255]);
    }
    return out;
  };
  SkyGL.noise = N;
  window.SkyGL = SkyGL;
})();
