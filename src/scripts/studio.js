// A small WebGL2 renderer that lights the patch like the studio renders: six soft area lights on black.
// While the camera moves it draws one clean picture a frame. When it rests, it keeps adding pictures shifted by less
// than a pixel, which smooths shadows and edges further.
// Area lights use linearly transformed cosines (Heitz, Dupuy, Hill, Neubelt), with the table as packed by three.js (MIT).
import MODEL from '../data/model.json';

const LIGHTS = [
  // position, looks at, width, height, power, casts a shadow
  [[-150, 90, 90], [0, 0, 10], 60, 180, 620000, 1],
  [[60, 170, 60], [0, 0, 10], 50, 200, 420000, 1],
  [[-20, -60, 220], [0, 0, 10], 60, 60, 170000, 1],
  [[130, -40, -70], [0, 0, 5], 50, 50, 150000, 1],
  [[-130, 60, -60], [0, 0, 5], 40, 40, 90000, 1],
  [[-120, -120, 30], [0, 0, 10], 50, 50, 20000, 0],
];
const SHADOWS = 5;
const GLASS = 0.42; // how solid the insulating film looks
const SPREAD = 0.42; // half-width of a shadow camera, as a tangent
const [NEAR, FAR] = [40, 460];

const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));
/** Right, up and forward for something at `p` looking at `to`, with z up. */
function frame(p, to) {
  const f = unit(sub(to, p));
  const r = unit(cross(f, [0, 0, 1]));
  return [r, cross(r, f), f];
}

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in uint m;
uniform mat4 vp, old; uniform float lift, oldLift;
invariant gl_Position; out vec3 P; out vec3 O; out vec3 N; flat out uint M; out vec4 Q;
void main(){ O=p*65.534; P=O+vec3(0,0,lift); N=n; M=m; Q=old*vec4(O+vec3(0,0,oldLift),1); gl_Position=vp*vec4(P,1); }`;
const SHADOW_FS = `#version 300 es
precision mediump float; void main(){}`;
const FS = (taps, map) => `#version 300 es
#define SLACK ${(0.02 + 143 / map).toFixed(4)}
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2D;
in vec3 P; in vec3 O; in vec3 N; flat in uint M; in vec4 Q;
uniform vec3 eye; uniform float seed, solid, keep; uniform vec2 oldPart; uniform sampler2D before;
uniform vec4 mats[${MODEL.mats.length}];
uniform vec3 lp[6], lx[6], ly[6], lf[6]; uniform vec3 ls[6]; // half width, half height, radiance
uniform sampler2DArray shade; uniform sampler2D ltc1, ltc2, curve;
out vec4 c;
const float PI=3.14159265;
float ign(vec2 q){ return fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715)))); }
vec2 disk(int i,int n,float a){ float r=sqrt((float(i)+.5)/float(n)), t=float(i)*2.39996323+a; return r*vec2(cos(t),sin(t)); }
float far(vec2 uv,int i){ if(uv!=clamp(uv,0.,1.)) return 1e3; float z=textureLod(shade,vec3(uv,float(i)),0.).r; return ${(NEAR * FAR).toFixed(1)}/(${FAR.toFixed(1)}-z*${(FAR - NEAR).toFixed(1)}); }
// share of light i that reaches P, from the size of the light and the distance to whatever is in the way
float lit(int i, vec3 g, float a){
  vec3 d=P-lp[i]; float z=dot(d,lf[i]); vec2 t=vec2(dot(d,normalize(lx[i])),dot(d,normalize(ly[i])))/z; vec2 half_=ls[i].xy;
  vec3 X=normalize(lx[i]), Y=normalize(ly[i]); float pl=dot(d,g), co=clamp(-pl/length(d),.12,1.), slant=sqrt(1.-co*co)/co, slack=SLACK*(1.+.75*slant);
  float sum=0., n=0.; vec2 reach=half_*(70./max(z-70.,60.))/z;
  for(int k=0;k<${taps[0]};k++){ vec2 q=t+disk(k,${taps[0]},a)*reach; float e=pl/min(dot(lf[i]+X*q.x+Y*q.y,g),-1e-3); e=clamp(e,z-14.,z+14.)-slack;
    float s=far(q*${(0.5 / SPREAD).toFixed(5)}+.5,i); if(s<e){ sum+=s; n+=1.; } }
  if(n<.5) return 1.;
  float b=sum/n; vec2 r=max(half_*max(z-b,0.)/b/z, vec2(.0011)); float v=0.;
  for(int k=0;k<${taps[1]};k++){ vec2 q=t+disk(k,${taps[1]},a+1.7)*r; float e=pl/min(dot(lf[i]+X*q.x+Y*q.y,g),-1e-3); e=clamp(e,z-14.,z+14.)-slack;
    float s=far(q*${(0.5 / SPREAD).toFixed(5)}+.5,i); v+=smoothstep(-slack*.55,slack*.4,s-e); }
  return v/${taps[1].toFixed(1)};
}
vec3 edge(vec3 a,vec3 b){ float x=dot(a,b),y=abs(x); float v=(.8543985+(.4965155+.0145206*y)*y)/(3.417594+(4.1616724+y)*y); return cross(a,b)*(x>0.?v:.5*inversesqrt(max(1.-x*x,1e-7))-v); }
float form(mat3 m,vec3 a,vec3 b,vec3 c_,vec3 d){ a=normalize(m*a); b=normalize(m*b); c_=normalize(m*c_); d=normalize(m*d); vec3 f=edge(a,b)+edge(b,c_)+edge(c_,d)+edge(d,a); float l=length(f); return max((l*l+f.z)/(l+1.),0.); }
void main(){
  vec4 k=mats[M]; float al=k.x, ro=k.y, me=k.z;
  vec3 g=normalize(N), V=normalize(eye-P); if(dot(g,V)<0.&&solid<0.) g=-g; vec3 n=g;
  float px=length(fwidth(O));
  if(M==${MODEL.names.indexOf('adh')}u && abs(g.z)>.5){ // woven tape: round threads passing over and under each other
    vec2 q=vec2(O.x+O.y,O.x-O.y)*2., f=fract(q)-.5, i=floor(q); bool over=mod(i.x+i.y,2.)<.5; float show=1.-smoothstep(.1,.36,px);
    float x=over?f.x:f.y, y=over?f.y:f.x; vec2 h=over?vec2(x*1.1,y*.45):vec2(y*.45,x*1.1);
    n=normalize(g+vec3(h.x+h.y,h.x-h.y,0)*.62*show); al*=1.-.42*show*smoothstep(.36,.5,abs(x)); }
  if(M==${MODEL.names.indexOf('flex')}u && g.z>.5){ // copper lines inside the flexible bridge
    float d=abs(fract(O.y/1.3)-.5)*1.3-.2, w=max(px*.7,.03); al*=1.+1.1*(1.-smoothstep(-w,w,d))*step(abs(O.y),5.2); }
  if(M==${MODEL.names.indexOf('film')}u && abs(g.z)>.5){ vec2 h=vec2(cos(O.x*.21+sin(O.y*.17)*1.3)+.5*cos(O.x*.47-O.y*.3), sin(O.y*.24+cos(O.x*.13)*1.6)+.5*cos(O.y*.51+O.x*.22))*.055; n=normalize(g-vec3(h,0)); }
  float nv=clamp(dot(n,V),0.,1.); vec2 uv=vec2(ro,sqrt(1.-nv))*(63./64.)+.5/64.; vec4 a=textureLod(ltc1,uv,0.), b=textureLod(ltc2,uv,0.);
  vec3 T=normalize(V-n*dot(V,n)), B=-cross(n,T); mat3 base=transpose(mat3(T,B,n)), inv=mat3(vec3(a.x,0,a.y),vec3(0,1,0),vec3(a.z,0,a.w))*base;
  float f0=mix(.04,al,me), spec=f0*b.x+(1.-f0)*b.y, dif=al*(1.-me)*(1.-spec);
  float sum=0., open=0., noise=(ign(gl_FragCoord.xy+5.588238*seed))*6.2831853;
  for(int i=0;i<6;i++){
    vec3 d=lp[i]-P; if(dot(d,lf[i])>0.) continue;
    vec3 A=d+lx[i]-ly[i], B_=d-lx[i]-ly[i], C=d-lx[i]+ly[i], D=d+lx[i]+ly[i];
    float e=dif*form(base,A,B_,C,D)+spec*form(inv,A,B_,C,D); if(e<1e-5) continue;
    e*=ls[i].z; open+=e; if(i<${SHADOWS} && dot(g,d)>0.) e*=lit(i,g,noise);
    sum+=e;
  }
  // Only the share of light that gets past the shadows is carried over from the picture before, to even out its grain.
  // Edges, textures and reflections are drawn fresh every time, so they stay sharp while the camera moves.
  float share=open>0.?sum/open:1.;
  if(keep>0.){ vec2 h=Q.xy/Q.w*.5+.5; if(h==clamp(h,0.,1.)){ vec4 o=textureLod(before,h*oldPart,0.);
    if(solid>0.){ if(abs(o.g-Q.w)<.012*Q.w) share=mix(share,o.b,keep); } else if(o.a>.99) share=mix(share,o.a-1.,keep); } }
  sum=open*share+dif*(.03+.02*g.z*g.z)+spec*.03+k.w*al; // the rest has bounced around the room
  float v=textureLod(curve,vec2((log2(max(sum,1e-5))+12.)/18.,.5),0.).r;
  // grey, distance, share of light, share of light on the see-through film (plus one)
  c=vec4(max(v,.0392),1./gl_FragCoord.w,share,share+1.);
}`;
const QUAD = `#version 300 es
out vec2 u; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); u=p*.5+.5; gl_Position=vec4(p,0,1); }`;
const COPY = `#version 300 es
precision highp float; in vec2 u; uniform sampler2D t; uniform float grain; uniform vec2 part; out vec4 c;
void main(){ c=textureLod(t,u*part,0.); if(grain>0.) c=vec4(vec3(c.r+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.),1); }`;

/** Loads the model and returns { draw, resize } or throws if this device can't do it. */
export async function studio(canvas, url) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no webgl2');
  const r = await fetch(url);
  if (!r.ok) throw new Error('model ' + r.status);
  let raw = await r.arrayBuffer();
  // the single-file preview carries the model as base64 text
  if (url.endsWith('.txt')) raw = Uint8Array.from(atob(new TextDecoder().decode(raw)), (v) => v.charCodeAt(0)).buffer;
  const zipped = new Uint8Array(raw, 0, 2);
  // some servers unpack the file on the way
  const data = zipped[0] === 0x1f && zipped[1] === 0x8b ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw;

  const MAP = matchMedia('(pointer:coarse)').matches ? 1024 : 2048; // shadow detail
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t);
      gl.shaderSource(o, s);
      gl.compileShader(o);
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    return p;
  };
  const main = program(VS, FS([5, 8], MAP));
  const depth = program(VS, SHADOW_FS);
  const copy = program(QUAD, COPY);
  // let the browser compile without holding up the page
  const par = gl.getExtension('KHR_parallel_shader_compile');
  while (par && !gl.getProgramParameter(main, par.COMPLETION_STATUS_KHR)) await new Promise((d) => setTimeout(d, 30));
  for (const p of [main, depth, copy]) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
  const where = new Map();
  const at = (p, n) => {
    if (!where.has(p)) where.set(p, {});
    return (where.get(p)[n] ??= gl.getUniformLocation(p, n));
  };

  // model
  const vb = MODEL.verts * 12;
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, 0, vb), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(data, vb, MODEL.geo - vb), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.INT_2_10_10_10_REV, true, 12, 8);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_BYTE, 12, 6);

  // tables
  const texture = (unit_, target, make, filter) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit_);
    gl.bindTexture(target, t);
    make();
    for (const [k, v] of [['MIN_FILTER', filter], ['MAG_FILTER', filter], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(target, gl['TEXTURE_' + k], v);
    return t;
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const table = data.slice(MODEL.geo, MODEL.geo + 65536);
  for (const i of [0, 1]) texture(i + 1, gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 64, 64, 0, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(table, i * 32768, 16384)), gl.LINEAR);
  texture(3, gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(data, MODEL.geo + 65536, 256)), gl.LINEAR);
  const maps = texture(0, gl.TEXTURE_2D_ARRAY, () => gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, MAP, MAP, SHADOWS), gl.NEAREST);
  const shadowFrames = Array.from({ length: SHADOWS }, (_, i) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, maps, 0, i);
    return f;
  });

  // lights never move, so they are set once
  gl.useProgram(main);
  for (const [n, u] of [['shade', 0], ['ltc1', 1], ['ltc2', 2], ['curve', 3], ['before', 4]]) gl.uniform1i(at(main, n), u);
  gl.uniform4fv(at(main, 'mats'), MODEL.mats.flat());
  const lightVP = LIGHTS.map(([p, to, w, h, power], i) => {
    const [x, y, f] = frame(p, to);
    gl.uniform3fv(at(main, `lp[${i}]`), p);
    gl.uniform3fv(at(main, `lx[${i}]`), x.map((v) => (v * w) / 2));
    gl.uniform3fv(at(main, `ly[${i}]`), y.map((v) => (v * h) / 2));
    gl.uniform3fv(at(main, `lf[${i}]`), f);
    gl.uniform3f(at(main, `ls[${i}]`), w / 2, h / 2, power / (w * h * Math.PI));
    return matrix(p, x, y, f, 1 / SPREAD, 1 / SPREAD, 0, 0, NEAR, FAR);
  });

  /** World to clip space. sx, sy scale the picture; ox, oy move it (in clip units). */
  function matrix(p, x, y, f, sx, sy, ox, oy, n, z) {
    const a = (z + n) / (z - n);
    const b = (-2 * z * n) / (z - n);
    const rows = [add(x.map((v) => v * sx), f, ox), add(y.map((v) => v * sy), f, oy), f.map((v) => v * a), f];
    const t = [-dot(rows[0], p), -dot(rows[1], p), -dot(rows[2], p) + b, -dot(f, p)];
    return new Float32Array([0, 1, 2].flatMap((c) => rows.map((q) => q[c])).concat(t));
  }

  let W = 0, H = 0, ms, resolved, last = null, turn = 0, count = 0;
  const pictures = [];
  const target = () => gl.createFramebuffer();
  const fbMS = target(), fbPic = [target(), target()], fbSum = target();
  function resize(w, h) {
    if (w === W && h === H) return;
    [W, H] = [canvas.width, canvas.height] = [w, h];
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    for (const o of [ms, resolved]) o && gl.deleteRenderbuffer(o);
    for (const o of pictures.splice(0)) gl.deleteTexture(o);
    last = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbMS);
    ms = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, ms);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms);
    resolved = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, resolved);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, resolved);
    for (const [u, f, kind] of [[4, fbPic[0], gl.RGBA16F], [5, fbPic[1], gl.RGBA16F], [6, fbSum, gl.RGBA16F]]) {
      const t = texture(u, gl.TEXTURE_2D, () => gl.texStorage2D(gl.TEXTURE_2D, 1, kind, W, H), gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      pictures.push(t);
    }
  }

  function layers(p, lifts, list) {
    for (const g of list) {
      gl.uniform1f(at(p, 'lift'), lifts[g]);
      if (last) gl.uniform1f(at(p, 'oldLift'), last.lifts[g]);
      gl.drawElements(gl.TRIANGLES, MODEL.groups[g][1], MODEL.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, MODEL.groups[g][0] * (MODEL.wide ? 4 : 2));
    }
  }

  /**
   * view: { eye, to, sx, sy, ox, oy }, lifts: height of each of the six layers.
   * n counts the pictures since the camera stopped (0 while it moves).
   */
  function draw(view, lifts, n, q = 1, soften = 1) {
    if (!W) return;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    const w = Math.round(W * q);
    const h = Math.round(H * q);
    if (n === 0) {
      gl.useProgram(depth);
      gl.viewport(0, 0, MAP, MAP);
      gl.colorMask(false, false, false, false);
      shadowFrames.forEach((f, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(at(depth, 'vp'), false, lightVP[i]);
        layers(depth, lifts, [0, 1, 2, 4, 5]);
      });
      gl.colorMask(true, true, true, true);
    }
    // a new spot inside the pixel for every picture at rest
    const jx = n ? (((n * 0.7548776662) % 1) * 2 - 1) / w : 0;
    const jy = n ? (((n * 0.569840291) % 1) * 2 - 1) / h : 0;
    const vp = matrix(view.eye, ...frame(view.eye, view.to), view.sx, view.sy, view.ox + jx, view.oy + jy, 8, 700);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbMS);
    gl.viewport(0, 0, w, h);
    gl.clearColor(10 / 255, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main);
    gl.uniformMatrix4fv(at(main, 'vp'), false, vp);
    gl.uniform3fv(at(main, 'eye'), view.eye);
    gl.uniform1f(at(main, 'seed'), count++ % 64);
    gl.uniform1f(at(main, 'solid'), 1);
    gl.uniform1f(at(main, 'keep'), last && n === 0 ? 0.9 : 0);
    if (last) {
      gl.uniformMatrix4fv(at(main, 'old'), false, last.vp);
      gl.uniform2fv(at(main, 'oldPart'), last.part);
      gl.uniform1i(at(main, 'before'), last.unit);
    }
    // depth first, so that every pixel is lit once
    const pass = (list, mask) => {
      gl.useProgram(depth);
      gl.uniformMatrix4fv(at(depth, 'vp'), false, vp);
      gl.colorMask(false, false, false, false);
      gl.depthFunc(gl.LESS);
      layers(depth, lifts, list);
      gl.colorMask(...mask);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(main);
      layers(main, lifts, list);
    };
    pass([0, 1, 2, 4, 5], [true, true, true, false]);
    // the film is see-through, so it goes last
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, GLASS);
    gl.blendFuncSeparate(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA, gl.ONE, gl.ZERO);
    gl.uniform1f(at(main, 'solid'), -1);
    pass([3], [true, false, false, true]);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbMS);
    turn = last?.unit === 4 ? 1 : 0; // never write to the picture just read
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbPic[turn]);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.useProgram(copy);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    gl.viewport(0, 0, W, H);
    const put = (to, unit_, a, part, grain = 0) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to);
      gl.uniform1i(at(copy, 't'), unit_);
      gl.blendColor(0, 0, 0, a);
      gl.uniform2fv(at(copy, 'part'), part);
      gl.uniform1f(at(copy, 'grain'), grain);
      (a < 1 ? gl.enable : gl.disable).call(gl, gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const part = [w / W, h / H];
    if (n === 0) {
      put(null, 4 + turn, 1, part, 1);
      last = { unit: 4 + turn, vp, part, lifts };
      return;
    }
    // at rest: a running average, brought in once it is smooth
    put(fbSum, 4 + turn, 1 / n, part);
    if (n < 8) return;
    put(null, 6, soften, [1, 1], 1);
    // moving on starts from this smooth picture
    last = { unit: 6, vp: last.vp, part: [1, 1], lifts };
  }
  return { draw, resize, gl };
}
