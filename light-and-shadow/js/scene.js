/* The evening, rendered. One full-screen fragment shader:
   a warm plain, a low sun, and cut-out shapes standing on it (his name, then a stencil card).
   Every ground pixel traces a ray to the sun through those cut-outs, so shadows and light
   are physical: long, soft with distance, and they sweep when the sun moves.
   Beams are a short volumetric march through the same cut-outs. */
(function () {
  'use strict';
  var root = document.documentElement;
  var cv = document.getElementById('sky');
  if (!cv) return;
  if (!Tier.full()) { cv.remove(); return; } // started in lite on a hint or by request: no canvas, no context

  var gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) { Tier.drop('no-webgl', true); cv.remove(); return; }

  var VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T; uniform vec3 L; uniform float sunVis; uniform float dusk;
uniform vec3 cam; uniform sampler2D tx0; uniform sampler2D tx1; uniform sampler2D nz; uniform vec3 PL[9];
uniform vec4 p0; uniform vec4 p1; uniform vec2 rise; uniform vec2 texW; uniform vec2 texS[2];
uniform float steps; uniform float city; uniform float expo; uniform float grain; uniform float vol; uniform float pan; uniform float glow; uniform float cut; uniform float fine;
out vec4 oc;
#define TOP PL[0]
#define MID PL[1]
#define HOR PL[2]
#define CLIT PL[3]
#define CFAR PL[4]
#define CDK PL[5]
#define SUN PL[6]
#define ALB PL[7]
#define AMB PL[8]
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// value noise from one small tiling texture
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(nz,(i+f+.5)/256.,0.).r;}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(1.7,9.2);a*=.5;}return s*1.067;}
float fb6(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(1.7,9.2);a*=.52;}return s*.985;}
// alpha of a cut-out seen from X toward the sun (soft = penumbra growth per unit distance)
float occ(sampler2D t,vec4 p,float r,float tw,vec3 X,float soft,float from){
 if(r<.002)return 0.;
 float s=(p.y-X.z)/L.z; if(s<=0.)return 0.;
 vec3 Q=X+s*L; float w=s*soft*1.6, top=r*p.w; vec2 uv=vec2((Q.x-p.x)/p.z+.5,1.-(Q.y-top+p.w)/p.w);
 if(uv.x<from||uv.x>1.||Q.y>top+w||uv.y>1.)return 0.;
 return textureLod(t,vec2(uv.x,max(uv.y,.06)),log2(max(1.,s*soft*tw/p.z))).a*(1.-smoothstep(-w,w,Q.y-top));}
float shade(vec3 X,float soft){return (1.-occ(tx0,p0,rise.x,texW.x,X,soft,cut))*(1.-occ(tx1,p1,rise.y,texW.y,X,soft,0.));}
float hillA(float a){return .011+.015*fbm(vec2(a*4.+3.,1.3))+.004*vn(vec2(a*31.,4.));}
float hillB(float a){return .016+.034*fbm(vec2(a*2.3+11.,7.7))+.003*vn(vec2(a*40.,9.));}
// clear air: three colours and the glow round the sun
vec3 air(vec3 rd){
 float h=max(rd.y,0.),g=max(dot(rd,L),0.),t=h*2.9;
 vec3 c=mix(HOR,MID,smoothstep(0.,.40,t)); c=mix(c,TOP,smoothstep(.24,1.05,t));
 float away=1.-smoothstep(.72,.985,g);
 c=mix(c,MID*.92+HOR*.10,away*exp(-h*11.)*.62);
 return c+SUN*(pow(g,7.)*.20+pow(g,48.)*.30+pow(g,420.)*.55)*sunVis*vec3(1.,.86,.7);}
// broken cloud in three heights, lit from below and from the side the sun is on
vec3 clouds(vec3 c,vec3 rd){
 float h=rd.y,g=max(dot(rd,L),0.); vec3 lit=mix(CFAR,CLIT,smoothstep(.70,1.,g)); lit=mix(lit,CLIT*1.15,pow(g,60.)*sunVis);
 float k=1./(h+.115); vec2 p=rd.xz*k, to=normalize(L.xz/(max(L.y,0.)+.115)-p);
 // high: long torn streaks
 vec2 q=vec2(p.x*.55+p.y*.22,p.y*1.15-p.x*.30)+vec2(T*.011,T*.002);
 float n=fbm(q*vec2(1.,1.9)+fbm(q*1.1)*1.1), a=smoothstep(.46,.86,n)*smoothstep(.07,.20,h);
 c=mix(c,mix(c,lit,.75),a*.62);
 // middle: the broken field
 q=p*vec2(.66,.92)+vec2(-T*.017,-T*.005)+vec2(4.2,1.4);
 vec2 w=vec2(fbm(q*1.2+3.1),fbm(q*1.2+17.7))-.5; q+=w*.62;
 float m=(vn(q*.62+5.)-.5)*.42, d=fb6(q*1.45)+m, d2=fbm((q+to*.20)*1.45)+m;
 a=smoothstep(.485,.640,d)*smoothstep(.020,.085,h);
 float side=clamp(.42+(d-d2)*3.4,0.,1.), edge=1.-smoothstep(.52,.74,d);
 vec3 cc=mix(CDK,lit,clamp(side*.60+edge*.52-.10,0.,1.)); cc+=lit*edge*edge*pow(g,14.)*.55*sunVis;
 c=mix(c,cc,a*.94);
 // low: bars lying along the horizon, burning on their undersides
 float az=atan(rd.x,rd.z); q=vec2(az*3.4+T*.0022,h*30.);
 q.y+=fbm(vec2(az*5.,2.))*.9; d=fbm(q)+(.5-abs(h-.062)*7.)*.16; d2=fbm(q-vec2(0.,.42))+(.5-abs(h-.062)*7.)*.16;
 a=smoothstep(.56,.70,d)*smoothstep(.012,.030,h)*(1.-smoothstep(.10,.15,h));
 cc=mix(CDK*.9,lit*1.08,clamp(.30+(d-d2)*3.6,0.,1.));
 return mix(c,cc,a*.82);}
vec3 skyc(vec3 rd,float px){
 float h=rd.y,mu=dot(rd,L); vec3 c=air(rd);
 float ang=acos(clamp(mu,-1.,1.)); vec3 hot=mix(vec3(1.,.55,.30),vec3(1.,.86,.66),smoothstep(.0,.075,L.y));
 float disc=smoothstep(.0175+px,.0175-px,ang)*sunVis; vec3 warmSky=SUN*(exp(-ang*ang*700.)*.9+exp(-ang*11.)*.30)*sunVis; c+=warmSky;
 if(h>0.){
  if(dusk>.5){
   // stars, the evening star, and now and then a satellite: further up is where he is looking
   vec2 sc=rd.xy/max(rd.z,.2)*260.,sf=fract(sc)-.5; float sr=h21(floor(sc));
   c+=vec3(.95,.9,1.)*step(.991,sr)*smoothstep(.22,.0,length(sf))*(.6+.4*sin(T*1.7+sr*90.))*smoothstep(.6,1.,dusk)*smoothstep(.06,.3,h)*1.1;
  }
  c=clouds(c,rd);
  if(dusk>.5){
   vec3 V=normalize(vec3(.22,.23,1.)); float vd=1.-dot(rd,V); c+=vec3(1.,.95,.85)*(smoothstep(.000005,.0,vd)*3.+exp(-vd*60000.)*.35)*smoothstep(.55,.95,dusk);
   float so=fract(T*.028)*2.4-1.2; vec3 sd=normalize(vec3(so,.20+.10*(1.-so*so*.6),1.)); float sm=1.-dot(rd,sd);
   c+=vec3(1.,.96,.9)*(smoothstep(.0000022,.0,sm)*2.2+exp(-sm*160000.)*.25)*smoothstep(.8,1.,dusk);
  }
 }
 c=mix(c,hot*12.,disc*.96);
 // two lines of hills behind the city, each a little nearer to the colour of the ground
 float az=atan(rd.x,rd.z),g=max(mu,0.),hb=hillB(az),ha=hillA(az); vec3 warm=SUN*pow(g,24.)*.22*sunVis;
 c=mix(c,mix(CDK*.95,HOR*.8+MID*.2,.46-.30*dusk)+warm,smoothstep(hb+px,hb-px,h));
 vec3 hc=mix(CDK*.72,HOR,.20-.15*dusk)+warm*.8;
 if(city>.01){vec2 lc=vec2(az*620.,h*620.),lf=fract(lc)-.5; float lr=h21(floor(lc));
  hc+=vec3(1.,.70,.38)*step(.88,lr)*smoothstep(.48,.0,length(lf))*step(h,ha*.72)*step(.0,h)*(.6+1.6*fract(lr*37.))*city*(.65+.35*sin(T*2.+lr*60.));}
 return mix(c,hc,smoothstep(ha+px,ha-px,h));}
// how much of a detail of size 1/f survives at this pixel footprint
float keep(float f,float fp){return clamp(1.35-fp*f*1.5,0.,1.);}
vec3 ground(vec3 P,vec3 rd,float t,float px){
 vec2 G=P.xz+vec2(pan,0.); float fx=t*px, fz=fx/max(-rd.y,.003), fp=max(fx,fz*.6);
 vec2 ld=normalize(L.xz); float low=1.-smoothstep(.02,.30,L.y);
 // old concrete: broad stains, wear, then finer and finer relief the closer it is
 float st=fbm(G*.42+2.), wear=fbm(G*1.9+7.); vec2 sl=G/1.25+vec2(.5,.3); float slab=h21(floor(sl)+.5);
 vec3 alb=ALB*(.80+.34*st+.24*(wear-.5)+.20*(slab-.5));
 float bump=0.,tone=0.,f=7.,am=.26;
 for(int i=0;i<6;i++){ float k=keep(f,fp)*am; if(k<.01)break; float ra=float(i)*1.1+.5; mat2 ro=mat2(cos(ra),sin(ra),-sin(ra),cos(ra)); vec2 q=ro*G*f+float(i)*13.7; float a0=vn(q); bump+=(a0-vn(q+ro*ld*.55))*k; tone+=(a0-.5)*k; f*=2.3; am*=1.09; if(fine<.5&&i>2)break; }
 alb*=1.+tone*.22;
 // slab joints, in perspective, one edge catching the light
 vec2 jd=(abs(fract(sl)-.5)*-1.+.5)*1.25; float jw=.0085;
 float jx=clamp((jw+fx*.6-jd.x)/max(fx,.004),0.,1.)*min(1.,jw*1.6/fx+.10), jz=clamp((jw+fz*.6-jd.y)/max(fz,.004),0.,1.)*min(1.,jw*1.6/fz+.05);
 float joint=max(jx,jz)*exp(-t*.035); float lip=(1.-smoothstep(jw,jw*3.,jd.y+fz*.5))*step(.5,fract(sl).y)*keep(24.,fz);
 // hairline cracks
 float cr=0.; float ck=keep(26.,fp); if(ck>.01){vec2 q=G*1.15+vec2(fbm(G*3.),fbm(G*3.+9.))*.55; cr=smoothstep(.0065,.0,abs(vn(q)-.5))*smoothstep(.52,.70,vn(G*.55+31.))*ck;}
 // small stones, each with its own long shadow
 float sd=0.,sg=0.; float sk=keep(60.,fx)*step(.5,fine); if(sk>.01&&t<5.){ vec2 cs=G/.21,ci=floor(cs);
  for(int j=0;j<2;j++)for(int i=-1;i<2;i++){ vec2 id=ci+vec2(i,j); float r=h21(id+.7); if(r<.60)continue;
   vec2 o=(id+.15+.7*vec2(fract(r*71.),fract(r*193.)))*.21; float rr=.0035+.0085*fract(r*411.)*fract(r*411.); vec2 v=G-o; float al=dot(v,ld);
   float len=min(.17,rr*1.1/max(L.y,.03)); float cl=clamp(-al,0.,len),w=rr*(1.-.65*cl/len); sd=max(sd,smoothstep(w,w*.35,length(v+ld*cl))*(1.-.7*cl/len));
   sg=max(sg,smoothstep(rr*1.25,rr*.7,length(v-ld*rr*.35)));} sd*=sk;sg*=sk; }
 float sh=shade(P,.0125);
 // the foot of anything standing here is dark, sun or no sun
 vec2 cu=vec2((P.x-p0.x)/p0.z+.5,.985); float near=abs(P.z-p0.y);
 float ao=(cu.x>0.&&cu.x<1.&&cu.x>cut)?textureLod(tx0,cu,3.5).a*exp(-near*5.5)*step(.5,rise.x)*.72:0.;
 vec3 r=reflect(rd,vec3(0,1,0)); vec2 dd=vec2(r.x/max(r.z,.05)-L.x/max(L.z,.05),r.y-L.y);
 float path=exp(-dd.x*dd.x*60.)*exp(-dd.y*dd.y*16.);
 float rel=clamp(1.+bump*(1.1+1.5*low),.05,2.6);
 float mu=max(dot(normalize(vec3(rd.x,.0,rd.z)),normalize(vec3(L.x,0.,L.z))),0.);
 vec3 dir=SUN*(.60+3.4*max(L.y,0.))*(.72+.45*pow(mu,10.));
 float direct=sh*sunVis*(1.-sd*.85)*(1.-ao);
 vec3 c=alb*AMB*2.5*(1.-ao*.7)*(1.-sd*.25)*(1.+tone*.18)+alb*dir*rel*direct;
 c+=SUN*path*glow*(.35+1.1*smoothstep(.35,.75,wear))*rel*direct*(1.-joint*.8);
 c+=alb*SUN*(lip*.55+sg*.9)*direct;
 c+=mix(MID,HOR,.4)*path*(1.-sunVis)*.16;
 c*=1.-joint*.62; c*=1.-cr*.5;
 return mix(c,air(normalize(vec3(rd.x,.0005,rd.z)))*.92,1.-exp(-t*.0155));}
vec4 hitp(sampler2D t,vec4 p,float r,float tw,vec3 ro,vec3 rd){
 if(r<.002||rd.z<=0.)return vec4(0.,1e9,0.,0.);
 float tt=(p.y-ro.z)/rd.z; vec3 Q=ro+tt*rd;
 vec2 uv=vec2((Q.x-p.x)/p.z+.5,1.-(Q.y-(r-1.)*p.w)/p.w);
 if(Q.y<0.||uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return vec4(0.,1e9,0.,0.);
 float a=textureLod(t,uv,log2(max(1.,tt*2.*cam.y/R.y*tw/p.z))).a;
 return vec4(a,tt,uv);}
vec3 skin(sampler2D t,vec2 uv,vec3 rd,float card,vec2 px,float lod){
 float mu=max(dot(rd,L),0.),sx=clamp(L.x*4.,-1.,1.);
 float aU=textureLod(t,uv+vec2(sx*px.x*1.6,-px.y*2.2),0.).a;
 float aW=textureLod(t,uv+vec2(sx*px.x*5.,-px.y*6.),1.).a;
 float rim=(1.-aU)*1.3+(1.-aW)*.35;
 vec3 base=AMB*mix(vec3(.30,.24,.20),vec3(.42,.40,.36),dusk);
 base+=vec3(.06,.02,.015)*card*(.2+pow(mu,6.)*1.5)*sunVis+AMB*.22*(1.-uv.y);
 vec3 em=textureLod(t,uv,max(0.,lod-.4)).rgb; float lamp=smoothstep(.62,.85,max(em.r,max(em.g,em.b)));
 em=em*em*1.9*mix(mix(vec3(.95),AMB*3.2,dusk),vec3(1.),lamp);
 return base+em+SUN*rim*(.25+1.8*pow(mu,3.))*sunVis+HOR*rim*.34*dusk*(1.-sunVis);}
void main(){
 vec2 q=(gl_FragCoord.xy-.5*R)/R.y; float px=2.*cam.y/R.y;
 vec3 rd=normalize(vec3(q*2.*cam.y,1.));
 float cp=cos(cam.z),sp=sin(cam.z);
 rd=vec3(rd.x,rd.y*cp+rd.z*sp,-rd.y*sp+rd.z*cp);
 vec3 ro=vec3(0.,cam.x,0.);
 float tg=rd.y<0.?-ro.y/rd.y:1e9;
 vec4 A=hitp(tx0,p0,rise.x,texW.x,ro,rd); if(A.z<cut)A=vec4(0.,1e9,0.,0.); vec4 B=hitp(tx1,p1,rise.y,texW.y,ro,rd);
 vec3 col=vec3(0.);
 if(max(A.x*step(A.y,tg),B.x*step(B.y,tg))<.996)col=tg<4e2?ground(ro+tg*rd,rd,tg,px):skyc(rd,px);
 float tn=tg; vec2 px0=1./texS[0],px1=1./texS[1];
 float l0=log2(max(1.,p0.y*px*texW.x/p0.z)),l1=log2(max(1.,p1.y*px*texW.y/p1.z));
 if(B.x>0.&&B.y<tg){col=mix(col,skin(tx1,B.zw,rd,1.,px1,l1),B.x); if(B.x>.5)tn=B.y;}
 if(A.x>0.&&A.y<tg){col=mix(col,skin(tx0,A.zw,rd,0.,px0,l0),A.x); if(A.x>.5)tn=min(tn,A.y);}
 if(steps>.5&&sunVis>.01&&(rise.x>.002||rise.y>.002)){
  float te=min(tn,24.),dt=te/steps,j=fract(h21(gl_FragCoord.xy)+T*7.618),acc=0.;
  for(int i=0;i<28;i++){ if(float(i)>=steps)break;
   float tt=(float(i)+j)*dt; vec3 X=ro+rd*tt;
   acc+=shade(X,.006)*exp(-X.y*.8)*(.75+.5*vn(X.xz*.7+vec2(T*.05,0.)))*dt;}
  float mu=dot(rd,L),g=.76,ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)/12.57;
  col+=SUN*acc*ph*vol*sunVis;
 }
 col=max(col,0.);
 float lum=dot(col,vec3(.3,.5,.2)); vec3 tl=col*(1.-exp(-lum*expo))/max(lum,1e-4); col=mix(1.-exp(-col*expo),min(tl,vec3(1.)),.45);
 vec2 uvs=gl_FragCoord.xy/R; col*=1.-.26*pow(length(uvs-.5)*1.25,2.2);
 col+=(h21(gl_FragCoord.xy+fract(T*13.1)*97.)-.5)*grain;
 oc=vec4(pow(max(col,0.),vec3(.92)),1.);
}`;

  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { Tier.drop('no-webgl', true); cv.remove(); return; }
  var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); Tier.drop('no-webgl', true); cv.remove(); return; }
  gl.useProgram(pr);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {};
  ['R', 'T', 'L', 'sunVis', 'dusk', 'cam', 'tx0', 'tx1', 'p0', 'p1', 'rise', 'texW', 'steps', 'city', 'expo', 'grain', 'vol', 'texS', 'pan', 'glow', 'cut', 'nz', 'fine'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
  U.PL = gl.getUniformLocation(pr, 'PL[0]');
  gl.uniform1i(U.tx0, 0); gl.uniform1i(U.tx1, 1); gl.uniform1i(U.nz, 3);
  (function () { // the noise everything grows from: clouds, stains, relief
    var n = new Uint8Array(65536), r = 20231; for (var i = 0; i < 65536; i++) { r = (r * 16807) % 2147483647; n[i] = r >> 9 & 255; }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, n);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  })();

  /* ---------- cut-outs, drawn with the site's own type ---------- */
  var tex = [gl.createTexture(), gl.createTexture(), gl.createTexture()], texInfo = [{ w: 2048, h: 512 }, { w: 2048, h: 512 }, { w: 4096, h: 400 }];
  var builtFor = null;
  function setFont(ctx, size, stretch, weight) {
    ctx.font = weight + ' ' + stretch + ' ' + size + 'px Archivo, "Segoe UI", system-ui, sans-serif';
    try { ctx.fontStretch = stretch; } catch (e) { /* older engines */ }
  }
  function upload(i, c) {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    texInfo[i] = { w: c.width, h: c.height };
  }
  function buildTextures() {
    var portrait = Sun.portrait;
    builtFor = portrait;
    // 1. his name: standing letters, canvas cropped to the glyphs so the plane is exactly their height
    var W0 = portrait ? 1024 : 2048;
    var probe = document.createElement('canvas').getContext('2d');
    var stretch = portrait ? 'semi-condensed' : 'expanded';
    setFont(probe, 400, stretch, 600);
    var word = 'NAHOM', m = probe.measureText(word);
    var size = 400 * (W0 * 0.92) / m.width;
    setFont(probe, size, stretch, 600);
    m = probe.measureText(word);
    var asc = m.actualBoundingBoxAscent || size * 0.72;
    var c = document.createElement('canvas');
    c.width = W0; c.height = Math.ceil(asc * 1.06) + 2;
    var x = c.getContext('2d');
    setFont(x, size, stretch, 600);
    x.fillStyle = '#000'; x.textBaseline = 'alphabetic';
    x.fillText(word, (c.width - m.width) / 2, c.height - 1);
    upload(0, c);

    // 2. the stencil plate: a dark band across the whole horizon, words cut through it,
    //    stencil bridges where counters would fall out, a slit of light under it, thin posts
    var lines = portrait ? ['Look,', 'then act.'] : ['Look, then act.'];
    var st2 = portrait ? 'normal' : 'expanded';
    var TW = portrait ? 2048 : 4096, frac = portrait ? 0.6 : 0.46;
    setFont(probe, 200, st2, 600);
    var widest = Math.max.apply(null, lines.map(function (s) { return probe.measureText(s).width; }));
    var fs2 = 200 * (TW * frac) / widest;
    var capH = fs2 * 0.73, lh = fs2 * 0.98;
    var blockH = lh * (lines.length - 1) + capH;
    var textTop = capH * 0.5, plateBot = textTop + blockH + capH * 0.42, slit = capH * 0.34;
    var d = document.createElement('canvas');
    d.width = TW; d.height = Math.ceil(plateBot + slit);
    var y = d.getContext('2d');
    y.fillStyle = '#000';
    y.fillRect(0, 4, TW, plateBot - 4);
    for (var pi = 0; pi < 9; pi++) y.fillRect(TW * (pi + 0.5) / 9 - TW * 0.0025, plateBot - 2, TW * 0.005, slit + 2);
    y.globalCompositeOperation = 'destination-out';
    setFont(y, fs2, st2, 600);
    var cuts = [];
    lines.forEach(function (s, li) {
      var w = y.measureText(s).width, x0 = (TW - w) / 2, by = textTop + capH + li * lh;
      y.fillText(s, x0, by);
      var acc = 0;
      for (var k = 0; k < s.length; k++) {
        var cw = y.measureText(s[k]).width;
        if ('oaedbpqgOADBPQR'.indexOf(s[k]) >= 0) cuts.push([x0 + acc + cw / 2, by - fs2, fs2 * 1.1]);
        acc += cw;
      }
    });
    y.globalCompositeOperation = 'source-over';
    y.fillStyle = '#000';
    cuts.forEach(function (b) { y.fillRect(b[0] - fs2 * 0.02, b[1], fs2 * 0.04, b[2]); });
    upload(1, d);
    buildStrip();
  }

  // 3. the line-up from his life, drawn from the same SVG shapes the lite tier shows
  var stripFor = '';
  function buildStrip() {
    if (!Bench.geo) return;
    stripFor = innerWidth + 'x' + innerHeight;
    upload(2, Bench.draw(gl.getParameter(gl.MAX_TEXTURE_SIZE)));
  }

  /* ---------- sizing + quality ---------- */
  var QUAL = [{ scale: 1, steps: 26, fine: 1 }, { scale: 0.8, steps: 20, fine: 1 }, { scale: 0.62, steps: 13, fine: 1 }, { scale: 0.48, steps: 8, fine: 0 }];
  var q = QUAL[Tier.quality], W = 0, H = 0;
  function resize() {
    var dpr = Math.min(devicePixelRatio || 1, 2);
    var small = innerWidth < 700;
    var s = q.scale * (small ? Math.min(dpr, 1.6) : Math.min(dpr, 1.35));
    W = Math.max(2, Math.round(innerWidth * s)); H = Math.max(2, Math.round(innerHeight * s));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H);
    if (builtFor !== null && builtFor !== Sun.portrait) buildTextures();
    else if (stripFor && stripFor !== innerWidth + 'x' + innerHeight) { clearTimeout(resize.t); resize.t = setTimeout(buildStrip, 200); }
  }
  Tier.onQuality(function (n) { q = QUAL[n]; resize(); });

  var ready = false, firstFrameAt = 0, visible = true;
  function scenePlanes() {
    var P = Sun.portrait;
    var a = innerWidth / innerHeight;
    // camera: (eye height, tan(fovY/2), pitch)
    var cam = Bench.cam();
    var halfW = cam[1] * a;               // visible half-width per unit depth
    var zL = P ? 5.5 : 9;
    var wL = halfW * zL * 2 * (P ? 0.9 : 0.74);
    var hL = wL * texInfo[0].h / texInfo[0].w;
    var zC = P ? 8 : 10;
    var wC = halfW * zC * 2 * 1.3;
    var hC = wC * texInfo[1].h / texInfo[1].w;
    var p0 = [0, zL, wL, hL], pan = Bench.pan, g = Bench.geo;
    var line = Sun.state.riseL < 0.002 && g; // the name has gone down: the same slot now carries the line-up
    if (line) {
      var z = g.z;
      if (Bench.closing) { // at the end the aircraft waits further off, to the right, against the last light
        z = P ? 5.6 : 12.5;
        pan = g.planeX - cam[1] * a * z * (P ? 0.1 : 0.5);
      }
      p0 = [g.left + g.w / 2 - pan, z, g.w, g.h];
    }
    return { cam: cam, p0: p0, p1: [0, zC, wC, hC], line: line, pan: pan };
  }
  function frame(t) {
    if (!ready) return;
    if (covered()) { if (visible) { visible = false; cv.style.visibility = 'hidden'; } return; }
    if (!visible) { visible = true; cv.style.visibility = ''; }
    var s = Sun.state;
    var ce = Math.cos(s.el);
    var Lx = Math.sin(s.az) * ce, Ly = Math.sin(s.el), Lz = Math.cos(s.az) * ce;
    var sp = scenePlanes();
    gl.uniform2f(U.R, W, H);
    gl.uniform1f(U.T, t);
    gl.uniform3f(U.L, Lx, Ly, Lz);
    var vis = Math.min(1, Math.max(0, (s.el * 180 / Math.PI + 0.6) / 1.4));
    gl.uniform1f(U.sunVis, vis);
    gl.uniform1f(U.dusk, s.dusk);
    gl.uniform3f(U.cam, sp.cam[0], sp.cam[1], sp.cam[2]);
    gl.uniform4fv(U.p0, sp.p0); gl.uniform4fv(U.p1, sp.p1);
    var i0 = sp.line ? 2 : 0;
    gl.uniform1i(U.tx0, i0);
    gl.uniform2f(U.rise, sp.line ? 1 : s.riseL, s.riseC);
    gl.uniform2f(U.texW, texInfo[i0].w, texInfo[1].w);
    gl.uniform2fv(U.texS, [texInfo[i0].w, texInfo[i0].h, texInfo[1].w, texInfo[1].h]);
    gl.uniform1f(U.pan, sp.pan);
    gl.uniform1f(U.cut, sp.line && Bench.closing ? (Bench.geo.planeX - Bench.geo.pw * 0.505 - Bench.geo.left) / Bench.geo.w : 0);
    gl.uniform1f(U.glow, 0.5 - 0.3 * s.line);
    gl.uniform1f(U.vol, sp.line && Bench.closing ? 0.018 : 0.05 + 0.06 * s.riseC);
    gl.uniform1f(U.steps, q.steps); gl.uniform1f(U.fine, q.fine);
    gl.uniform3fv(U.PL, s.pal);
    gl.uniform1f(U.city, s.city);
    gl.uniform1f(U.expo, 1.3 * (0.25 + 0.75 * s.lit));
    gl.uniform1f(U.grain, 0.026);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!firstFrameAt) { firstFrameAt = t; requestAnimationFrame(function () { root.classList.add('gl-on'); Sun.begin(scrollY > innerHeight * 0.5); }); }
  }

  /* pause while the walk-round section covers the screen */
  function covered() {
    var L = Sun.layout;
    return !!L && scrollY > L.walk + L.vh * 0.42 && scrollY + L.vh < L.close - L.vh * 0.27;
  }

  function start() {
    if (!Tier.full()) return;
    Sun.measure && Sun.measure();
    resize(); buildTextures(); ready = true;
    addEventListener('resize', resize);
    Tick.add(frame);
  }
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; Tier.drop('context-lost', true); });
  Tier.onChange(function (tier) {
    if (tier === 'lite') {
      ready = false; Tick.remove(frame); root.classList.remove('gl-on');
      if (Tier.retry > 0) { cv.style.visibility = 'hidden'; return; } // asleep, kept for one more try
      var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
      cv.remove();
    } else if (cv.isConnected) {
      firstFrameAt = 0; visible = true; cv.style.visibility = ''; q = QUAL[Tier.quality];
      resize(); if (builtFor === null) buildTextures(); ready = true; Tick.add(frame);
    }
  });
  function go() {
    var f = document.fonts && document.fonts.load ? document.fonts.load('600 100px Archivo') : Promise.resolve();
    var timeout = new Promise(function (r) { setTimeout(r, 1200); });
    Promise.race([f, timeout]).then(start, start);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
