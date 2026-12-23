/* Draws the A-10C from a10.js. Full tier: WebGL with a depth buffer, so lines
   behind the skin stay hidden, smooth normals, light only from the sunset side,
   and a reflection in the wet ground. Lite tier: a mesh with half the sections,
   one pixel per CSS pixel, no reflection, and it only draws when it moves; that
   measured far cheaper than painting it in 2D. Without usable WebGL it is
   painted back to front on a 2D canvas, at whatever rate the device manages.
   Each group has: dock (0 pulled out, 1 in place), build (how far the skin has
   been drawn over its section curves) and hot (the part being looked at). */
(function () {
  'use strict';
  var HZ = window.HZ = window.HZ || {};
  var box, cv = null, mode = '', R = null, V = { w: 1, h: 1, hz: 1, phone: false }, models = {};
  function model(q) { return models[q] || (models[q] = HZ.buildA10(q)); }

  var COMMON = [
    'precision highp float;',
    'uniform vec3 uCam,uRt,uFw;uniform vec4 uP;uniform vec2 uNF;uniform vec2 uWH;uniform float uMir;uniform float uDock[5];uniform float uBuild[5];uniform float uHot[5];',
    'vec3 wpos(vec3 p,vec3 off,float part){int i=int(part+.5);float d=1.-uDock[i];p+=off*d;p.y*=uMir;return p;}',
    'vec4 clip(vec3 p){vec3 d=p-uCam;float xc=dot(d,uRt),zc=max(dot(d,uFw),.5);',
    ' return vec4(2.*(uP.x*zc+uP.z*xc)/uWH.x-zc,zc-2.*(uP.y*zc-uP.z*d.y)/uWH.y,(uNF.y+uNF.x)/(uNF.y-uNF.x)*zc-2.*uNF.x*uNF.y/(uNF.y-uNF.x),zc);}'
  ].join('\n');
  var MV = COMMON + [
    'attribute vec3 aP,aN,aO;attribute vec3 aI;varying vec3 vN;varying vec4 vI;varying float vY;',
    'void main(){vec3 p=wpos(aP,aO,aI.x);int i=int(aI.x+.5);vec3 n=aN;n.y*=uMir;vN=vec3(dot(n,uRt),n.y,-dot(n,uFw));',
    ' vI=vec4(aI.y,aI.z,uBuild[i],uHot[i]);vY=abs(p.y);gl_Position=clip(p);}'
  ].join('\n');
  var MF = [
    'precision highp float;varying vec3 vN;varying vec4 vI;varying float vY;',
    'uniform vec3 cHz,cMid,cZen,cRim,cSea;uniform float uFog,uMir,uGlow;uniform vec3 uL;uniform vec2 uWH;',
    'void main(){',
    ' float ahead=vI.x-vI.z*1.06;if(ahead>0.)discard;',
    ' vec3 n=normalize(vN);if(n.z<0.)n=-n;if(uMir<0.)n.y=-n.y;',
    ' float gl=step(.5,vI.y)*step(vI.y,1.5),dk=step(1.5,vI.y)*step(vI.y,2.5),mt=step(2.5,vI.y);',
    ' vec3 alb=mix(mix(vec3(.23,.25,.275),vec3(.035,.05,.075),gl),vec3(.045,.045,.05),dk);alb=mix(alb,vec3(.26,.25,.25),mt);',
    // dusk from above, ember bounced up from the wet ground
    ' vec3 amb=mix(cHz*.62+cSea,cZen*1.7+cMid*.5,smoothstep(-.9,.7,n.y));',
    ' vec3 col=alb*amb*(.75+.75*n.z*n.z);',
    // the light: only surfaces that turn towards the sunset get it
    ' float d=dot(n,uL);float rim=smoothstep(.12,.58,d);float edge=pow(1.-n.z,2.2);',
    ' col+=(cRim*.8+cHz*.35)*rim*(.42+1.15*edge)*mix(1.,.25,dk);',
    // and the sky mirrored at a glancing angle, stronger on that side too
    ' float fr=pow(1.-n.z,3.5)*(1.-dk*.7);col+=mix(cHz,cZen,smoothstep(.0,.5,abs(n.y)))*fr*mix(.10,.55,smoothstep(-.5,.8,n.x));',
    ' vec3 r=reflect(vec3(0.,0.,-1.),n);float hz=exp(-pow((r.y-.02)*7.,2.));',
    ' col+=mix(cHz,cRim,.4)*hz*gl*1.1*smoothstep(-.9,.6,r.x);col+=cMid*gl*smoothstep(.0,.9,r.y)*.34;',
    ' col+=mix(cHz,vec3(1.),.2)*hz*mt*.16;',
    ' col*=1.+vI.w*.55;',
    // the skin arrives along a hot edge
    ' col+=vec3(1.,.62,.3)*exp(ahead*26.)*(1.-smoothstep(.93,1.,vI.z))*1.1;',
    ' col=mix(col,mix(cHz,cMid,.35),uFog);',
    ' float a=1.;if(uMir<0.){float w=.5+.5*sin(gl_FragCoord.y*.55+3.*sin(gl_FragCoord.y*.13)+gl_FragCoord.x*.012);a=.62*exp(-vY*.27)*mix(.55,1.,w);}',
    ' gl_FragColor=vec4(col*a,a);}'
  ].join('\n');
  var LV = COMMON + [
    'attribute vec3 aA,aB,aO;attribute vec4 aI;attribute vec2 aE;uniform float uPx;varying vec4 vI;varying vec3 vK;',
    'void main(){vec4 a=clip(wpos(aA,aO,aI.x)),b=clip(wpos(aB,aO,aI.x));int i=int(aI.x+.5);',
    ' vec2 d=(b.xy/b.w-a.xy/a.w)*uWH;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);',
    ' vec4 p=aE.x<.5?a:b;float w=aI.z*uPx+1.;',
    ' p.xy+=(vec2(-d.y,d.x)*aE.y+d*(aE.x*2.-1.)*.5)*w/uWH*p.w;p.z-=.0024*p.w;',
    ' vI=vec4(aI.y,aI.w,uBuild[i],uHot[i]);vK=vec3(aE.y*w*.5,aI.z*uPx*.5,(p.w-uNF.x)/(uNF.y-uNF.x));gl_Position=p;}'
  ].join('\n');
  var LF = [
    'precision highp float;varying vec4 vI;varying vec3 vK;uniform float uFog,uPass,uGhost;uniform vec3 cHz;uniform vec4 uKeep;uniform vec2 uCv;',
    'void main(){',
    ' float aa=clamp(vK.y+.5-abs(vK.x),0.,1.);float ahead=vI.x-vI.z*1.06;float a;vec3 c;',
    ' float near=exp(-abs(ahead)*22.)*step(.001,vI.z)*(1.-smoothstep(.95,1.,vI.z));',
    ' if(uPass>.5){if(vI.y<.5||vI.y>1.5)discard;a=vI.w*.85;c=vec3(1.,.74,.42);}',                          // seen through the skin
    ' else{if(vI.y>.5&&vI.y<1.5)discard;',
    '  if(ahead>0.){if(vI.y>1.5)discard;vec2 q=vec2(gl_FragCoord.x,uCv.y-gl_FragCoord.y)/uCv;float open=max(smoothstep(uKeep.x,uKeep.x+.1,q.x),smoothstep(uKeep.y,uKeep.y+.07,q.y)*smoothstep(uKeep.z+.03,uKeep.z-.03,q.y));a=(uGhost*mix(.34,.13,vK.z)+vI.w*.34)*open;c=mix(vec3(1.,.86,.76),vec3(1.,.72,.42),vI.w);}',
    '  else{a=mix(.24,.10,vK.z)+vI.w*.26;c=mix(vec3(1.,.80,.68),vec3(1.,.82,.58),vI.w);}',
    '  a+=near*.9;c=mix(c,vec3(1.,.85,.55),near);}',
    ' a*=aa*(1.-uFog*.55);if(a<.004)discard;gl_FragColor=vec4(c*a,a);}'
  ].join('\n');
  // soft contact shadows, and the lamps
  var BV = COMMON + ['attribute vec4 aB;attribute vec3 aC;varying vec3 vB;uniform float uSet;void main(){vB=vec3(aC.xy,aC.z*uSet);gl_Position=clip(vec3(aB.x+aC.x*aB.z,0.,aB.y+aC.y*aB.w));}'].join('\n');
  var BF = 'precision highp float;varying vec3 vB;void main(){float r=length(vB.xy);float a=vB.z*pow(max(0.,1.-r),1.4);gl_FragColor=vec4(vec3(.012,.016,.03)*a,a);}';
  var PV = COMMON + ['attribute vec3 aP,aC;varying vec3 vC;uniform float uSz;void main(){vC=aC;vec3 p=aP;p.y*=uMir;gl_Position=clip(p);gl_Position.z-=.004*gl_Position.w;gl_PointSize=uSz;}'].join('\n');
  var PF = 'precision highp float;varying vec3 vC;uniform float uLamp;void main(){float r=length(gl_PointCoord-.5)*2.;float k=exp(-r*r*26.)*1.3+exp(-r*5.)*.4*(1.-r);if(r>1.)discard;gl_FragColor=vec4(mix(vC,vec3(1.),exp(-r*r*60.)*.8)*k*uLamp,0.);}';

  function normals(g) {
    var rows = g.rows, n = rows.length, m = rows[0].length, out = [];
    var a = rows[0][0], z = rows[0][m - 1], loop = Math.hypot(a[0] - z[0], a[1] - z[1], a[2] - z[2]) < 1e-4 && m > 4;
    for (var i = 0; i < n; i++) for (var j = 0; j < m; j++) {
      var p0 = rows[Math.max(0, i - 1)][j], p1 = rows[Math.min(n - 1, i + 1)][j];
      var ro = rows[i], q0 = ro[j ? j - 1 : loop ? m - 2 : 0], q1 = ro[j < m - 1 ? j + 1 : loop ? 1 : m - 1];
      var dv = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]];
      if (Math.hypot(dv[0], dv[1], dv[2]) < 1e-3) { ro = rows[i ? i - 1 : 1]; q0 = ro[j ? j - 1 : loop ? m - 2 : 0]; q1 = ro[j < m - 1 ? j + 1 : loop ? 1 : m - 1]; dv = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]; }
      var du = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      var N = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]], l = Math.hypot(N[0], N[1], N[2]) || 1;
      out.push([N[0] / l, N[1] / l, N[2] / l]);
    }
    return out;
  }

  /* ---------- WebGL ---------- */
  function startGL(canvas, lite) {
    var gl = canvas.getContext('webgl', { failIfMajorPerformanceCaveat: !!lite, alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true });
    if (!gl) return null;
    var pm = HZ.program(gl, MV, MF), pl = HZ.program(gl, LV, LF), pb = HZ.program(gl, BV, BF), pp = HZ.program(gl, PV, PF);
    if (!pm || !pl || !pb || !pp) return null;
    var A = model(lite ? 0.5 : 1), v = [], ix = [], lv = [], li = [];
    A.grids.forEach(function (g) {
      var N = normals(g), m = g.rows[0].length, base = v.length / 12;
      g.rows.forEach(function (r, i) { r.forEach(function (p, j) {
        var n = N[i * m + j]; v.push(p[0], p[1], p[2], n[0], n[1], n[2], g.off[0], g.off[1], g.off[2], g.part, g.s(p), g.mat);
        if (i < g.rows.length - 1 && j < m - 1) { var q = base + i * m + j; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
      }); });
    });
    A.lines.forEach(function (l) {
      if (lite && l.kind === 2 && l.w < 1) return;
      for (var i = 1; i < l.pts.length; i++) {
        var a = l.pts[i - 1], b = l.pts[i], s = l.s ? l.s([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]) : 0, q = lv.length / 15;
        [[0, -1], [0, 1], [1, -1], [1, 1]].forEach(function (e) { lv.push(a[0], a[1], a[2], b[0], b[1], b[2], l.off[0], l.off[1], l.off[2], l.part, s, l.w, l.kind, e[0], e[1]); });
        li.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    });
    var bv = [];
    A.blobs.forEach(function (b) { [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (c) { bv.push(b[0], b[1], b[2], b[3], c[0], c[1], b[4]); }); });
    var pv = []; A.lamps.forEach(function (l) { pv.push.apply(pv, l); });
    function buf(t, d) { var b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; }
    function prog(p, stride, at, names, data, idx) {
      var o = { p: p, u: {}, at: at.map(function (a) { return [gl.getAttribLocation(p, a[0]), a[1], a[2] * 4]; }), stride: stride * 4, vb: buf(gl.ARRAY_BUFFER, new Float32Array(data)), ib: idx ? buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)) : null, n: idx ? idx.length : data.length / stride };
      ['uCam', 'uRt', 'uFw', 'uP', 'uNF', 'uWH', 'uMir', 'uDock', 'uBuild', 'uHot'].concat(names).forEach(function (n) { o.u[n] = gl.getUniformLocation(p, n); });
      return o;
    }
    if (lv.length / 15 > 65535 || v.length / 12 > 65535) return null;
    var mesh = prog(pm, 12, [['aP', 3, 0], ['aN', 3, 3], ['aO', 3, 6], ['aI', 3, 9]], ['cHz', 'cMid', 'cZen', 'cRim', 'cSea', 'uFog', 'uGlow', 'uL'], v, ix);
    var wire = prog(pl, 15, [['aA', 3, 0], ['aB', 3, 3], ['aO', 3, 6], ['aI', 4, 9], ['aE', 2, 13]], ['uPx', 'uFog', 'uPass', 'uGhost', 'cHz', 'uKeep', 'uCv'], lv, li);
    var blob = prog(pb, 7, [['aB', 4, 0], ['aC', 3, 4]], ['uSet'], bv), lamp = prog(pp, 6, [['aP', 3, 0], ['aC', 3, 3]], ['uSz', 'uLamp'], pv);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    function use(o, S) {
      gl.useProgram(o.p); gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); if (o.ib) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.ib);
      for (var i = 0; i < 6; i++) gl.disableVertexAttribArray(i);
      o.at.forEach(function (a) { if (a[0] >= 0) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, o.stride, a[2]); } });
      var u = o.u, c = S.cam;
      gl.uniform3f(u.uCam, c.x, c.y, c.z); gl.uniform3f(u.uRt, c.rx, 0, c.rz); gl.uniform3f(u.uFw, c.fx, 0, c.fz);
      gl.uniform4f(u.uP, c.cx, V.hz, c.f, 0); gl.uniform2f(u.uNF, Math.max(2, c.R - 16), c.R + 16); gl.uniform2f(u.uWH, V.w, V.h);
      gl.uniform1fv(u.uDock, S.dock); gl.uniform1fv(u.uBuild, S.build); gl.uniform1fv(u.uHot, S.hot); gl.uniform1f(u.uMir, 1);
    }
    function draw(o) { if (o.ib) gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_SHORT, 0); else gl.drawArrays(gl.TRIANGLES, 0, o.n); }
    return { gl: gl, render: function (S) {
      var dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2), W = Math.round(V.w * dpr), H = Math.round(V.h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      use(blob, S); gl.uniform1f(blob.u.uSet, S.set); draw(blob);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      var p = S.pal;
      use(mesh, S);
      gl.uniform3fv(mesh.u.cHz, p.hz); gl.uniform3fv(mesh.u.cMid, p.mid); gl.uniform3fv(mesh.u.cZen, p.zen); gl.uniform3fv(mesh.u.cRim, p.rim); gl.uniform3fv(mesh.u.cSea, p.sea);
      gl.uniform1f(mesh.u.uFog, S.fog); gl.uniform3fv(mesh.u.uL, S.light);
      if (!lite) { gl.uniform1f(mesh.u.uMir, -1); draw(mesh); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(mesh.u.uMir, 1); }
      draw(mesh);
      use(wire, S); gl.uniform1f(wire.u.uPx, V.phone ? 0.95 : 1.05); gl.uniform1f(wire.u.uFog, S.fog); gl.uniform1f(wire.u.uGhost, S.ghost); gl.uniform4fv(wire.u.uKeep, S.keep); gl.uniform2f(wire.u.uCv, W, H); gl.uniform3fv(wire.u.cHz, p.hz);
      gl.depthMask(false);
      gl.uniform1f(wire.u.uPass, 0); draw(wire);
      gl.disable(gl.DEPTH_TEST); gl.uniform1f(wire.u.uPass, 1); draw(wire);
      if (S.lamp > 0.01) {
        gl.enable(gl.DEPTH_TEST); use(lamp, S); gl.uniform1f(lamp.u.uSz, (V.phone ? 46 : 74) * dpr);
        gl.uniform1f(lamp.u.uLamp, S.lamp); gl.drawArrays(gl.POINTS, 0, 3);
        gl.uniform1f(lamp.u.uMir, -1); gl.uniform1f(lamp.u.uLamp, S.lamp * 0.3); gl.drawArrays(gl.POINTS, 0, 3);
      }
    }, stop: function () { var e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } };
  }

  /* ---------- 2D: the same thing painted back to front ---------- */
  function start2D(canvas) {
    var g = canvas.getContext('2d'); if (!g) return null;
    var A = model(0.26), quads = [], segs = [];
    A.grids.forEach(function (G) {
      // closed lofts only need the side that faces you; find out which way their normals point
      var F = G.rows[0], E = F[F.length - 1], solid = G.mat < 2 && F.length > 6 && G.rows.length > 3 && Math.hypot(F[0][0] - E[0], F[0][1] - E[1], F[0][2] - E[2]) < 1e-3, first = quads.length, turn = 0;
      for (var i = 0; i < G.rows.length - 1; i++) for (var j = 0; j < G.rows[0].length - 1; j++) {
        var p = [G.rows[i][j], G.rows[i][j + 1], G.rows[i + 1][j + 1], G.rows[i + 1][j]];
        var a = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]], b = [p[3][0] - p[1][0], p[3][1] - p[1][1], p[3][2] - p[1][2]];
        var n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-7) continue;
        var c = [0, 1, 2].map(function (k) { return (p[0][k] + p[1][k] + p[2][k] + p[3][k]) / 4; });
        if (solid) { var cy = 0, cz = 0; G.rows[i].forEach(function (r) { cy += r[1] / G.rows[i].length; cz += r[2] / G.rows[i].length; }); turn += n[1] * (c[1] - cy) + n[2] * (c[2] - cz); }
        quads.push({ cull: 0, p: p, n: [n[0] / l, n[1] / l, n[2] / l], c: c, o: G.off, part: G.part, s: G.s(c), mat: G.mat, z: 0 });
      }
      if (solid) for (; first < quads.length; first++) quads[first].cull = turn > 0 ? 1 : -1;
    });
    A.lines.forEach(function (L) {
      if (L.kind === 2 && L.w < 1) return;
      var st = L.pts.length > 14 ? 5 : L.pts.length > 8 ? 3 : 2;
      for (var i = 0; i < L.pts.length - 1; i += st) {
        var a = L.pts[i], b = L.pts[Math.min(L.pts.length - 1, i + st)], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        segs.push({ p: [a, b], c: c, o: L.off, part: L.part, s: L.s ? L.s(c) : 0, kind: L.kind, w: L.w, z: 0 });
      }
    });
    return { render: function (S) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.25), W = Math.round(V.w * dpr), H = Math.round(V.h * dpr), c = S.cam, pal = S.pal, L = S.light;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, V.w, V.h); g.lineJoin = 'round'; g.lineCap = 'round';
      function pr(p, o, d) {
        var x = p[0] + o[0] * d - c.x, y = p[1] + o[1] * d - c.y, z = p[2] + o[2] * d - c.z, zc = Math.max(0.5, x * c.fx + z * c.fz), xc = x * c.rx + z * c.rz;
        return [c.cx + c.f * xc / zc, V.hz - c.f * y / zc, zc];
      }
      A.blobs.forEach(function (b) {
        var m = pr([b[0], 0, b[1]], [0, 0, 0], 0), k = c.f / m[2], rx = k * Math.hypot(b[2] * c.rx, b[3] * c.rz), ry = Math.max(2, k * Math.hypot(b[2] * c.fx, b[3] * c.fz) * c.y / m[2]);
        g.save(); g.translate(m[0], m[1]); g.scale(rx, ry); var gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(4,5,10,' + b[4] * S.set + ')'); gr.addColorStop(1, 'rgba(4,5,10,0)'); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
      });
      var list = [], i, q, d;
      for (i = 0; i < quads.length; i++) {
        q = quads[i]; if (q.s > S.build[q.part] * 1.06) continue;
        if (q.cull && q.cull * (q.n[0] * (q.c[0] - c.x) + q.n[1] * (q.c[1] - c.y) + q.n[2] * (q.c[2] - c.z)) > 0) continue;
        d = 1 - S.dock[q.part]; q.z = (q.c[0] + q.o[0] * d - c.x) * c.fx + (q.c[2] + q.o[2] * d - c.z) * c.fz; list.push(q);
      }
      for (i = 0; i < segs.length; i++) {
        q = segs[i]; if (q.kind === 1) continue; var on = q.s <= S.build[q.part] * 1.06; if (!on && q.kind === 2) continue;
        d = 1 - S.dock[q.part]; q.on = on; q.z = (q.c[0] + q.o[0] * d - c.x) * c.fx + (q.c[2] + q.o[2] * d - c.z) * c.fz - (on ? 0.34 : 0.1); list.push(q);
      }
      list.sort(function (a, b) { return b.z - a.z; });
      function mx(a, b, t) { return a + (b - a) * t; }
      for (i = 0; i < list.length; i++) {
        q = list[i]; d = 1 - S.dock[q.part]; var hot = S.hot[q.part];
        if (q.n) {
          var nx = q.n[0] * c.rx + q.n[2] * c.rz, ny = q.n[1], nz = -(q.n[0] * c.fx + q.n[2] * c.fz); if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
          var dl = Math.min(1, Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2] - 0.2) / 0.4)), al = q.mat === 1 ? 0.05 : q.mat === 2 ? 0.045 : q.mat === 3 ? 0.26 : 0.25, ed = Math.pow(1 - nz, 2.2), col = [];
          var aheadGlow = Math.exp((q.s - S.build[q.part] * 1.06) * 26) * (S.build[q.part] < 0.95 ? 1 : 0);
          for (var k = 0; k < 3; k++) {
            var amb = mx(pal.hz[k] * 0.34 + pal.sea[k], pal.zen[k] * 1.5 + pal.mid[k] * 0.42, ny * 0.5 + 0.5);
            var v = al * amb * (0.75 + 0.75 * nz * nz) + (pal.rim[k] * 0.8 + pal.hz[k] * 0.35) * dl * dl * (0.35 + 0.9 * ed) * (q.mat === 2 ? 0.25 : 0.95) + (q.mat === 1 ? pal.mid[k] * 0.12 : 0);
            v = v * (1 + hot * 0.55) + [1, 0.62, 0.3][k] * aheadGlow; col.push(Math.min(1, mx(v, mx(pal.hz[k], pal.mid[k], 0.35), S.fog)));
          }
          var a = pr(q.p[0], q.o, d), b2 = pr(q.p[1], q.o, d), c2 = pr(q.p[2], q.o, d), d2 = pr(q.p[3], q.o, d), rgb = HZ.rgb(col);
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b2[0], b2[1]); g.lineTo(c2[0], c2[1]); g.lineTo(d2[0], d2[1]); g.closePath(); g.fillStyle = rgb; g.strokeStyle = rgb; g.lineWidth = 0.8; g.fill(); g.stroke();
        } else {
          var e = pr(q.p[0], q.o, d), f = pr(q.p[1], q.o, d);
          if (!q.on && e[0] / V.w < S.keep[0] + 0.05 && (e[1] / V.h < S.keep[1] + 0.04 || e[1] / V.h > S.keep[2])) continue;
          g.strokeStyle = q.on ? 'rgba(255,208,170,' + (0.2 + hot * 0.24) + ')' : 'rgba(255,214,186,' + (S.ghost * 0.24 + hot * 0.3) + ')'; g.lineWidth = q.w;
          g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(f[0], f[1]); g.stroke();
        }
      }
      for (i = 0; i < segs.length; i++) {
        q = segs[i]; if (q.kind !== 1 || S.hot[q.part] < 0.02) continue; d = 1 - S.dock[q.part];
        var x1 = pr(q.p[0], q.o, d), x2 = pr(q.p[1], q.o, d); g.strokeStyle = 'rgba(255,190,108,' + S.hot[q.part] * 0.85 + ')'; g.lineWidth = q.w; g.beginPath(); g.moveTo(x1[0], x1[1]); g.lineTo(x2[0], x2[1]); g.stroke();
      }
      if (S.lamp > 0.01) A.lamps.forEach(function (l) {
        var m = pr(l, [0, 0, 0], 0), r = 22, gr = g.createRadialGradient(m[0], m[1], 0, m[0], m[1], r), cc = Math.round(l[3] * 255) + ',' + Math.round(l[4] * 255) + ',' + Math.round(l[5] * 255);
        gr.addColorStop(0, 'rgba(255,255,255,' + S.lamp + ')'); gr.addColorStop(0.14, 'rgba(' + cc + ',' + S.lamp * 0.8 + ')'); gr.addColorStop(1, 'rgba(' + cc + ',0)'); g.fillStyle = gr; g.fillRect(m[0] - r, m[1] - r, r * 2, r * 2);
      });
    }, stop: function () {} };
  }

  HZ.planeStart = function (tier) {
    if (R) { R.stop(); R = null; }
    box = document.getElementById('plane'); while (box.firstChild) box.removeChild(box.firstChild);
    cv = document.createElement('canvas'); box.appendChild(cv);
    mode = 'gl';
    try { R = startGL(cv, tier !== 'full'); } catch (e) { R = null; }
    if (!R) { mode = '2d'; box.removeChild(cv); cv = document.createElement('canvas'); box.appendChild(cv); R = start2D(cv); }
  };
  HZ.planeResize = function (w, h, hz, phone) { V = { w: w, h: h, hz: hz, phone: phone }; };
  // the 2D painter paces itself: after a slow frame it rests for twice as long as that frame took
  var next = null, wait = 0;
  function paint2D() {
    if (wait || !next) return;
    var t = performance.now(), s = next; next = null; R.render(s);
    wait = setTimeout(function () { wait = 0; paint2D(); }, Math.min(400, (performance.now() - t) * 2));
  }
  // deg: where you stand (0 in front of the nose, 90 off the right wing), R: metres away, px: how wide 17.6 m looks on screen
  HZ.planeRender = function (S) {
    if (!R) return;
    var a = S.deg * Math.PI / 180, c = { R: S.R };
    c.fx = -Math.cos(a); c.fz = -Math.sin(a); c.rx = -c.fz; c.rz = c.fx;
    c.x = S.tx - c.fx * S.R; c.z = S.tz - c.fz * S.R; c.y = S.eye; c.f = S.px * S.R / 17.6; c.cx = S.cx;
    S.cam = c;
    if (mode === 'gl') return R.render(S);
    next = S; paint2D();
  };
})();
