/* Photo Studio — engine WebGL2. Preview và xuất file dùng CHUNG render(); chỉ khác vùng và kích thước.
   Quy ước: hàng 0 của texture = hàng trên cùng của ảnh. Màu lưu dạng sRGB, alpha không nhân trước. */

import { FIELD, WARPS, healSpot, warpField } from './face.js';
import { BANDS, activeSteps, cropPixels, curveTable, faceOn, faceParams, hasCurves, hasHsl, outToSource, MAKEUP, activeAi } from './model.js';

const VS = `#version 300 es
out vec2 o;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); o=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

const GLOW_EDGE = 256;   // cạnh dài của ảnh nhỏ dùng để tính toả sáng
const GRAIN_EDGE = 2000; // số hạt dọc theo cạnh dài: cỡ hạt đi theo ảnh, không theo độ phân giải

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 o; out vec4 c;`;

// Lấy ảnh gốc qua cắt/xoay. r = vùng cần vẽ trong ảnh ra (x, y, w, h theo 0..1)
const FS_GEOM = `${HEAD}
uniform sampler2D t; uniform vec4 r; uniform vec2 mx,my,mo;
void main(){ vec2 p=r.xy+o*r.zw; c=texture(t, mx*p.x+my*p.y+mo); }`;

const SKIN_EDGE = 512; // cỡ bản làm mịn của mỗi khuôn mặt

// Hai bản của vùng mặt: N chỉ mất lỗ chân lông, W mất cả đốm và mảng màu nhưng giữ cạnh. Làm mịn = thay N bằng W nên vân da còn nguyên.
const FS_SKIN = `${HEAD}
precision highp sampler2DArray;
uniform sampler2D t; uniform sampler2DArray prev, mask; uniform vec4 box; uniform float layer; uniform vec2 d; uniform int mode;
void main(){
  if(mode==0){ c=texture(t, box.xy+o*box.zw); return; }
  vec3 m=textureLod(prev,vec3(o,layer),0.).rgb, s=vec3(0.); float n=0.;
  if(mode==1) for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/9.); s+=k*textureLod(prev,vec3(o+d*float(i),layer),0.).rgb; n+=k; }
  else for(int i=-14;i<=14;i++){
    vec2 q=o+d*float(i)*2.; vec3 v=textureLod(prev,vec3(q,layer),0.).rgb, e=v-m;
    float k=exp(-float(i*i)/72.-dot(e,e)/.02)*(textureLod(mask,vec3(q,layer),0.).r+1e-3); s+=k*v; n+=k;
  }
  c=vec4(s/n,1.);
}`;

// Như FS_GEOM, thêm biến dạng và làm đẹp theo mask từng mặt. Ngoài lưới và mask: đúng bằng FS_GEOM.
const MAX = 10;
const FS_FACE = `${HEAD}
precision highp sampler2DArray;
uniform sampler2D t; uniform sampler2DArray field, ma, mk, fine, wide; uniform vec4 r; uniform vec2 mx,my,mo;
uniform int n; uniform vec4 fb[${MAX}], mb[${MAX}]; uniform vec2 skin[${MAX}]; // mịn, sáng
uniform vec4 am[${MAX}]; uniform vec3 am2[${MAX}]; // son, má, phấn mắt, kẻ mắt | mày, nền, tông nền
uniform vec3 col[${MAX * 5}], own[${MAX}]; uniform float lipY[${MAX}], light[${MAX}]; // màu từng mục; màu da và độ sáng môi thật của mặt
const vec3 L=vec3(.2126,.7152,.0722);
bool inside(vec2 p){ return all(greaterThan(p,vec2(0.))) && all(lessThan(p,vec2(1.))); }
void main(){
  vec2 p=r.xy+o*r.zw, q=mx*p.x+my*p.y+mo, w=vec2(0.);
  for(int i=0;i<n;i++){ vec2 f=(q-fb[i].xy)/fb[i].zw; if(inside(f)) w+=textureLod(field,vec3(f,float(i)),0.).xy; }
  q+=w; c=texture(t,q); vec2 dx=dFdx(q), dy=dFdy(q); vec3 v=c.rgb;
  for(int i=0;i<n;i++){
    vec2 m=(q-mb[i].xy)/mb[i].zw; if(!inside(m)) continue;
    vec3 l=vec3(m,float(i)); vec4 a=textureGrad(ma,l,dx/mb[i].zw,dy/mb[i].zw);
    float k=skin[i].x*a.r;
    if(k>0.){ vec3 N=textureLod(fine,l,0.).rgb; v+=k*(textureLod(wide,l,0.).rgb-N)-.15*k*(v-N); }
    float ys=max(dot(own[i],L),.02);
    k=am2[i].y*a.r;
    if(k>0.){ // kem nền: kéo sắc da và mảng sáng tối lớn về màu da trung bình của chính người đó
      float y=dot(v,L), yw=dot(textureLod(wide,l,0.).rgb,L);
      v=mix(v, own[i]*y/ys, .55*k); v+=(ys-yw)*.22*k*smoothstep(0.,.5,yw/ys);
    }
    if(am2[i].z!=0.){ v=clamp(v,0.,1.); v+=am2[i].z*a.r*.4*v*(1.-v); }
    k=skin[i].y*a.r;
    if(k>0.){ v=clamp(v,0.,1.); v+=k*.45*v*(1.-v); }
    vec4 e=textureGrad(mk,l,dx/mb[i].zw,dy/mb[i].zw); vec3 h; float y, ex=light[i]; // ex: ảnh thiếu sáng thì màu trang điểm cũng tối theo
    // Màu đi theo sáng tối thật của da và môi nên nếp nhăn, bóng đổ và độ bóng vẫn còn
    k=am[i].y*a.b; if(k>0.){ h=col[i*5+1]; y=dot(v,L); v=mix(v, h*mix(1., y/max(dot(h,L),.05), .8), .6*k); }
    k=am[i].z*e.g; if(k>0.){ h=col[i*5+2]; y=dot(v,L); v=mix(v, ex*h*clamp(y/ys,.25,1.35), .75*k); }
    k=am[i].x*a.g; if(k>0.){ h=col[i*5]; y=dot(v,L)/max(lipY[i],.05); v=mix(v, ex*h*min(y,1.15)+max(y-1.15,0.)*.3, .88*k); }
    k=am2[i].x*a.a; if(k>0.){ h=col[i*5+4]; y=dot(v,L); v=mix(v, ex*h*clamp(.45+.75*y/ys,.4,1.2), .6*k); }
    k=am[i].w*e.r; if(k>0.) v=mix(v, ex*col[i*5+3], .92*k);
  }
  c.rgb=clamp(v,0.,1.);
}`;

// Một lớp AI phủ lên ảnh nguồn. mode 0: cả ảnh; 1: chỉ vùng có alpha; 2: tách nền (nhân alpha); 3: tách nền có màu nền
const FS_LAYER = `${HEAD}
uniform sampler2D t; uniform float k; uniform int mode; uniform vec3 bg;
void main(){ vec4 s=texture(t,o); c = mode==0 ? vec4(s.rgb,k) : mode==1 ? vec4(s.rgb,s.a*k) : mode==2 ? vec4(0.,0.,0.,mix(1.,s.a,k)) : vec4(bg,(1.-s.a)*k); }`;

const FS_ADJUST = `${HEAD}
uniform sampler2D t, lut, glow; uniform float opacity;
uniform vec3 fx;      // toả sáng, tối góc, hạt
uniform vec4 r; uniform vec2 grid;
uniform vec4 light;   // exposure (EV), contrast, highlights, shadows
uniform vec4 col;     // temperature, tint, vibrance, saturation
uniform vec3 hsl[8]; uniform float hue[9]; uniform bool useHsl, useLut;
const vec3 L=vec3(.2126,.7152,.0722);
vec3 lin(vec3 v){ return mix(v/12.92, pow((v+.055)/1.055,vec3(2.4)), step(.04045,v)); }
vec3 enc(vec3 v){ v=max(v,0.); return mix(v*12.92, 1.055*pow(v,vec3(1./2.4))-.055, step(.0031308,v)); }
vec3 toHsl(vec3 v){
  float a=max(v.r,max(v.g,v.b)), b=min(v.r,min(v.g,v.b)), d=a-b, l=(a+b)*.5;
  if(d<1e-5) return vec3(0.,0.,l);
  float h = a==v.r ? mod((v.g-v.b)/d,6.) : a==v.g ? (v.b-v.r)/d+2. : (v.r-v.g)/d+4.;
  return vec3(h*60., d/max(1e-5,1.-abs(2.*l-1.)), l);
}
vec3 toRgb(vec3 h){
  vec3 k=clamp(abs(mod(h.x/60.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
  return h.z+h.y*(k-.5)*(1.-abs(2.*h.z-1.));
}
float hash(ivec2 i){
  uvec2 q=uvec2(i)*uvec2(1597334673u,3812015801u); uint n=(q.x^q.y)*1597334673u; n^=n>>15; n*=2246822519u; n^=n>>13;
  return float(n>>8)/16777215.;
}
float noise(vec2 p){
  ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+ivec2(1,0)),f.x), mix(hash(i+ivec2(0,1)),hash(i+ivec2(1,1)),f.x), f.y)-.5;
}
void main(){
  vec4 src=texture(t,o); vec3 v=src.rgb;
  if(light.x!=0. || col.x!=0. || col.y!=0.){
    vec3 g=exp2(vec3(.45*col.x+.15*col.y, -.3*col.y, -.45*col.x+.15*col.y));
    v=enc(lin(v)*g/dot(g,L)*exp2(light.x));
  }
  if(light.z!=0. || light.w!=0.){
    float y=clamp(dot(v,L),0.,1.), n=y, u;
    n+=(light.w>0.?2.:.9)*light.w*y*(1.-y)*(1.-y);
    u=1.-n; n-=(light.z<0.?2.:.9)*-light.z*u*(1.-u)*(1.-u);
    v=y>1e-4 ? v*(n/y) : v+n-y;
  }
  v=clamp(v,0.,1.);
  if(light.y>0.) v=mix(v, v*v*(3.-2.*v), light.y);
  else if(light.y<0.) v=mix(v, vec3(.5), -light.y*.6);
  if(col.z!=0. || col.w!=0.){
    float s=max(v.r,max(v.g,v.b))-min(v.r,min(v.g,v.b));
    v=clamp(mix(vec3(dot(v,L)), v, max(0.,(1.+col.w)*(1.+col.z*(1.-s)))),0.,1.);
  }
  if(useHsl){
    vec3 h=toHsl(v), d=vec3(0.);
    for(int i=0;i<8;i++){
      float a=hue[i], b=hue[i+1];
      if(h.x>=a && h.x<b) d=mix(hsl[i], hsl[(i+1)%8], (h.x-a)/(b-a));
    }
    d*=smoothstep(0.,.15,h.y);               // vùng xám gần như không đổi
    h.x=mod(h.x+d.x*30.+360.,360.);
    h.y=clamp(h.y*(1.+d.y),0.,1.);
    h.z=clamp(h.z+d.z*.5*h.z*(1.-h.z)*2.,0.,1.);
    v=toRgb(h);
  }
  if(useLut){
    vec3 x=v*(255./256.)+.5/256.;
    v=vec3(texture(lut,vec2(x.r,.5)).r, texture(lut,vec2(x.g,.5)).g, texture(lut,vec2(x.b,.5)).b);
  }
  vec2 p=r.xy+o*r.zw;
  if(fx.x>0.){ vec4 g=texture(glow,p); v=1.-(1.-v)*(1.-clamp(g.rgb/max(g.a,1e-3),0.,1.)*fx.x*.8); }
  if(fx.y>0.) v*=1.-.8*fx.y*smoothstep(.3,1.,length(p-.5)*1.41421);
  if(fx.z>0.){ float y=clamp(dot(v,L),0.,1.); v+=noise(p*grid)*fx.z*.4*(.25+3.*y*(1.-y)); }
  c=vec4(mix(src.rgb, clamp(v,0.,1.), opacity), src.a);
}`;

// Làm nhoè Gauss một chiều. Lượt đầu chỉ giữ vùng sáng và nhân alpha để màu dưới vùng trong suốt không loang ra
const FS_BLUR = `${HEAD}
uniform sampler2D t; uniform vec2 d; uniform bool first;
void main(){
  vec4 s=vec4(0.); float n=0.;
  for(int i=-16;i<=16;i++){
    float k=exp(-float(i*i)/72.); vec4 q=texture(t,o+d*float(i)); n+=k;
    if(first) q.rgb*=q.a*smoothstep(.45,.95,dot(q.rgb,vec3(.2126,.7152,.0722)));
    s+=q*k;
  }
  c=s/n;
}`;

// Đưa ra màn hình (lật dọc) hoặc ra bộ đệm 8-bit; split < 1: bên trái là ảnh gốc
const FS_OUT = `${HEAD}
uniform sampler2D a, b; uniform float split, flipY;
void main(){ vec2 p=vec2(o.x, mix(o.y,1.-o.y,flipY)); c = p.x<split ? texture(a,p) : texture(b,p); }`;

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('Trình duyệt hoặc thiết bị này không hỗ trợ WebGL2 nên không mở được Photo Studio.');
    this.gl = gl;
    this.init();
  }

  /** Gọi lại sau khi trình duyệt khôi phục ngữ cảnh đồ hoạ. */
  init() {
    const gl = this.gl;
    // Bộ đệm 16-bit để nhiều layer chồng nhau không bị rạn màu; máy không có thì dùng 8-bit
    this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.prog = { geom: this.program(FS_GEOM), face: this.program(FS_FACE), skin: this.program(FS_SKIN), layer: this.program(FS_LAYER), adjust: this.program(FS_ADJUST), blur: this.program(FS_BLUR), out: this.program(FS_OUT) };
    gl.bindVertexArray(gl.createVertexArray());
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.lut = this.texture(gl.LINEAR);
    this.targets = [];
    this.tex = null;
    this.src = null;
    this.healed = null;
    this.faces = null;
    this.ai = new Map(); // id lớp AI → texture
    this.composed = null;
  }

  program(fs) {
    const gl = this.gl;
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Shader lỗi: ${gl.getShaderInfoLog(s)}`);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Shader lỗi: ${gl.getProgramInfoLog(p)}`);
    const loc = {};
    return { p, u: (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))) };
  }

  texture(filter) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** bitmap: ImageBitmap không nhân alpha trước, đã đúng hướng, cạnh ≤ maxTexture. */
  setImage(bitmap) {
    const gl = this.gl;
    if (this.tex) gl.deleteTexture(this.tex);
    this.tex = this.texture(gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (gl.getError() === gl.OUT_OF_MEMORY) throw new Error('Thiết bị không đủ bộ nhớ đồ hoạ cho ảnh này.');
    this.src = { w: bitmap.width, h: bitmap.height };
  }

  /** Kết quả findFaces(). Mask và lưới biến dạng nằm trong texture nhiều tầng, mỗi mặt một tầng. */
  setFaces({ faces, size }) {
    const gl = this.gl;
    if (this.faces) this.faces.all.forEach((t) => gl.deleteTexture(t));
    this.faces = null;
    if (!faces.length) return;
    const n = faces.length;
    const make = (edge, half, mips) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mips ? Math.log2(edge) + 1 : 1, half ? gl.RGBA16F : gl.RGBA8, edge, edge, n);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const mask = (key) => {
      const t = make(size, false, true);
      faces.forEach((f, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, f[key]));
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      return t;
    };
    const ma = mask('maskA');
    const mk = mask('maskB');
    const field = make(FIELD, true, false);
    const [tmp, fine, wide] = [0, 1, 2].map(() => make(SKIN_EDGE, this.half, false));
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    this.faces = { list: faces, ma, mk, field, tmp, fine, wide, all: [ma, mk, field, tmp, fine, wide], fb: gl.createFramebuffer(), warp: faces.map(() => null), skinOf: null };
  }

  /** Tính lại hai bản làm mịn khi ảnh nguồn đổi (mở ảnh, chấm mụn). */
  smooth(tex, version) {
    const f = this.faces;
    if (f.skinOf === version) return;
    f.skinOf = version;
    const gl = this.gl;
    const { p, u } = this.prog.skin;
    gl.useProgram(p);
    const px = 1 / SKIN_EDGE;
    f.list.forEach((face, i) => {
      gl.uniform4fv(u('box'), face.maskBox);
      gl.uniform1f(u('layer'), i);
      for (const [mode, from, to, dx, dy] of [[0, f.wide, f.tmp, 0, 0], [1, f.tmp, f.wide, px, 0], [1, f.wide, f.fine, 0, px], [2, f.fine, f.tmp, px, 0], [2, f.tmp, f.wide, 0, px]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, to, 0, i);
        gl.uniform1i(u('mode'), mode);
        gl.uniform2f(u('d'), dx, dy);
        this.pass(this.prog.skin, f.fb, 0, 0, SKIN_EDGE, SKIN_EDGE, { t: tex }, { prev: from, mask: f.ma });
      }
    });
  }

  setAi(id, bitmap) {
    const gl = this.gl;
    const t = this.texture(gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    if (gl.getError() === gl.OUT_OF_MEMORY) { gl.deleteTexture(t); throw new Error('Thiết bị không đủ bộ nhớ đồ hoạ cho lớp AI này.'); }
    this.ai.set(id, t);
  }

  /** Nhả bộ nhớ đồ hoạ của các lớp không còn dùng. */
  keepAi(ids) {
    for (const [id, t] of this.ai) if (!ids.includes(id)) { this.gl.deleteTexture(t); this.ai.delete(id); }
  }

  sourceTexture() {
    const gl = this.gl;
    const t = this.texture(gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.src.w, this.src.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }

  /** Ảnh gốc cộng các lớp AI đang bật. */
  aiSource(doc) {
    const layers = activeAi(doc).filter((l) => this.ai.has(l.id));
    if (!layers.length) return { tex: this.tex, version: 'goc' };
    const gl = this.gl;
    const { w, h } = this.src;
    const version = layers.map((l) => [l.id, l.opacity, l.bg || ''].join()).join(';');
    const now = this.composed ||= { tex: this.sourceTexture(), version: '', fb: [gl.createFramebuffer(), gl.createFramebuffer()] };
    if (now.version === version) return now;
    [[gl.READ_FRAMEBUFFER, this.tex], [gl.DRAW_FRAMEBUFFER, now.tex]].forEach(([target, tex], i) => { gl.bindFramebuffer(target, now.fb[i]); gl.framebufferTexture2D(target, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); });
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const { p, u } = this.prog.layer;
    gl.useProgram(p);
    gl.enable(gl.BLEND);
    for (const l of layers) {
      const cut = l.tool === 'background';
      const [x, y, bw, bh] = [l.box[0] * w, l.box[1] * h, l.box[2] * w, l.box[3] * h].map(Math.round);
      if (cut && !l.bg) gl.blendFuncSeparate(gl.ZERO, gl.ONE, gl.ZERO, gl.SRC_ALPHA);
      else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.uniform1f(u('k'), l.opacity / 100);
      gl.uniform1i(u('mode'), cut ? (l.bg ? 3 : 2) : l.tool === 'erase' ? 1 : 0);
      gl.uniform3fv(u('bg'), l.bg ? [1, 3, 5].map((c) => parseInt(l.bg.slice(c, c + 2), 16) / 255) : [0, 0, 0]);
      this.pass(this.prog.layer, now.fb[1], x, y, bw, bh, { t: this.ai.get(l.id) });
    }
    gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, now.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    now.version = version;
    return now;
  }

  /** Pixel ảnh nguồn (kèm lớp AI màu, không kèm tách nền) để gửi cho công cụ AI. Vùng theo pixel ảnh gốc; alpha luôn đặc. */
  readSource(doc, x, y, w, h) {
    const gl = this.gl;
    const { tex } = this.aiSource({ ai: doc.ai.filter((l) => l.tool !== 'background') });
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const px = new Uint8ClampedArray(w * h * 4);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.deleteFramebuffer(fb);
    for (let i = 3; i < px.length; i += 4) px[i] = 255;
    return new ImageData(px, w, h);
  }

  /** Ảnh nguồn đã xoá đốm. Ảnh gốc giữ ở texture riêng để so sánh và hoàn tác. */
  healedSource(doc) {
    const base = this.aiSource(doc);
    const { heals } = doc;
    if (!heals?.length) return base;
    const gl = this.gl;
    const { w, h } = this.src;
    const keys = heals.map((s) => `${s.x},${s.y},${s.r}`);
    const now = this.healed ||= { tex: null, keys: null, fb: [gl.createFramebuffer(), gl.createFramebuffer()] };
    const attach = (i, target, tex) => { gl.bindFramebuffer(target, now.fb[i]); gl.framebufferTexture2D(target, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); };
    if (now.base !== base.version || !now.keys || now.keys.length > keys.length || now.keys.some((k, i) => k !== keys[i])) {
      now.tex ||= this.sourceTexture();
      now.base = base.version;
      attach(0, gl.READ_FRAMEBUFFER, base.tex);
      attach(1, gl.DRAW_FRAMEBUFFER, now.tex);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      now.keys = [];
    }
    if (now.keys.length < keys.length) {
      attach(1, gl.FRAMEBUFFER, now.tex);
      gl.bindTexture(gl.TEXTURE_2D, now.tex);
      for (const s of heals.slice(now.keys.length)) {
        const r = Math.max(2, s.r * w);
        const reach = Math.ceil(r * 4.7);
        const x0 = Math.max(0, Math.round(s.x * w) - reach);
        const y0 = Math.max(0, Math.round(s.y * h) - reach);
        const bw = Math.min(w, Math.round(s.x * w) + reach) - x0;
        const bh = Math.min(h, Math.round(s.y * h) + reach) - y0;
        if (bw < 1 || bh < 1) continue;
        const px = new Uint8Array(bw * bh * 4);
        gl.readPixels(x0, y0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px);
        healSpot(px, bw, bh, s.x * w - x0, s.y * h - y0, r);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px);
      }
      gl.generateMipmap(gl.TEXTURE_2D);
      now.keys = keys;
    }
    return { tex: now.tex, version: `${base.version}|${keys.join(';')}` };
  }

  /** Lưới biến dạng chỉ tính lại cho mặt vừa đổi. */
  warps(face) {
    const gl = this.gl;
    const f = this.faces;
    f.list.forEach((one, i) => {
      const p = faceParams(face, i);
      const key = WARPS.map((k) => p[k]).join();
      if (f.warp[i]?.key === key) return;
      f.warp[i] = { key, data: warpField(one, p) };
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, f.field);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, FIELD, FIELD, 1, gl.RGBA, gl.FLOAT, f.warp[i].data);
    });
  }

  /** Điểm (0..1) trên ảnh đang xem → điểm trên ảnh gốc, tính cả phần khuôn mặt đã biến dạng. */
  toSource(doc, x, y) {
    const m = outToSource(this.src, doc.geom);
    const p = [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    const add = [0, 0];
    if (this.faces && faceOn(doc)) {
      this.faces.list.forEach(({ fieldBox: b }, i) => {
        const u = Math.floor(((p[0] - b[0]) / b[2]) * FIELD);
        const v = Math.floor(((p[1] - b[1]) / b[3]) * FIELD);
        const data = this.faces.warp[i]?.data;
        if (!data || u < 0 || v < 0 || u >= FIELD || v >= FIELD) return;
        add[0] += data[(v * FIELD + u) * 4];
        add[1] += data[(v * FIELD + u) * 4 + 1];
      });
    }
    return [p[0] + add[0], p[1] + add[1]];
  }

  target(i, w, h, bytes = false, filter = this.gl.NEAREST) {
    const gl = this.gl;
    let t = this.targets[i];
    if (!t) t = this.targets[i] = { tex: this.texture(filter), fb: gl.createFramebuffer(), w: 0, h: 0 };
    if (t.w !== w || t.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      if (this.half && !bytes) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      t.w = w; t.h = h;
    }
    return t;
  }

  pass(prog, fb, x, y, w, h, textures, arrays = {}) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(x, y, w, h);
    Object.entries(textures).forEach(([name, tex], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(prog.u(name), i);
    });
    Object.entries(arrays).forEach(([name, tex], i) => {
      gl.activeTexture(gl.TEXTURE4 + i); // tách khỏi các đơn vị dành cho texture thường
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.uniform1i(prog.u(name), 4 + i);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    Object.keys(arrays).forEach((_, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); });
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Ảnh nguồn sau cắt/xoay; beauty = kèm xoá đốm và làm đẹp khuôn mặt. */
  geometry(doc, region, w, h, slot, beauty = false) {
    const gl = this.gl;
    const source = beauty ? this.healedSource(doc) : { tex: this.tex };
    const face = beauty && this.faces && faceOn(doc);
    if (face) { this.warps(doc.face); this.smooth(source.tex, source.version); }
    const g = face ? this.prog.face : this.prog.geom;
    const m = outToSource(this.src, doc.geom);
    gl.useProgram(g.p);
    gl.uniform4f(g.u('r'), region.x, region.y, region.w, region.h);
    gl.uniform2f(g.u('mx'), m[0], m[1]);
    gl.uniform2f(g.u('my'), m[2], m[3]);
    gl.uniform2f(g.u('mo'), m[4], m[5]);
    const out = this.target(slot, w, h);
    if (face) this.faceUniforms(doc.face, g.u);
    const f = this.faces;
    this.pass(g, out.fb, 0, 0, w, h, { t: source.tex }, face ? { field: f.field, ma: f.ma, mk: f.mk, fine: f.fine, wide: f.wide } : {});
    return out;
  }

  faceUniforms(face, u) {
    const gl = this.gl;
    const { list } = this.faces;
    const p = list.map((_, i) => faceParams(face, i));
    gl.uniform1i(u('n'), list.length);
    gl.uniform4fv(u('fb[0]'), list.flatMap((f) => f.fieldBox));
    gl.uniform4fv(u('mb[0]'), list.flatMap((f) => f.maskBox));
    gl.uniform2fv(u('skin[0]'), p.flatMap((q) => [q.smooth / 100, q.bright / 100]));
    const pct = (q, ...keys) => keys.map((k) => (q[k] * q.mk) / 10000);
    gl.uniform4fv(u('am[0]'), p.flatMap((q) => pct(q, 'lips', 'blush', 'shadow', 'liner')));
    gl.uniform3fv(u('am2[0]'), p.flatMap((q) => pct(q, 'brow', 'base', 'tone')));
    gl.uniform3fv(u('col[0]'), p.flatMap((q) => MAKEUP.flatMap((m) => [1, 3, 5].map((c) => parseInt(q[m[5]].slice(c, c + 2), 16) / 255))));
    gl.uniform1fv(u('light[0]'), list.map((f) => f.light));
    gl.uniform3fv(u('own[0]'), list.flatMap((f) => f.skin));
    gl.uniform1fv(u('lipY[0]'), list.map((f) => 0.2126 * f.lips[0] + 0.7152 * f.lips[1] + 0.0722 * f.lips[2]));
  }

  /** Vẽ `region` (0..1 của ảnh ra) thành w×h pixel. Trả { base, done }: trước và sau khi áp layer.
      Toả sáng cần cả ảnh, nên một bản nhỏ của TOÀN ảnh đi qua cùng các bước; nhờ vậy preview, từng ô và file xuất khớp nhau. */
  render(doc, region, w, h) {
    const steps = activeSteps(doc.layers);
    const size = this.outputSize(doc);
    const long = Math.max(size.w, size.h);
    const all = { x: 0, y: 0, w: 1, h: 1 };
    const sw = Math.max(1, Math.round((size.w * GLOW_EDGE) / long));
    const sh = Math.max(1, Math.round((size.h * GLOW_EDGE) / long));
    const base = this.geometry(doc, region, w, h, 0);
    const beauty = !!doc.heals?.length || activeAi(doc).length > 0 || (!!this.faces && faceOn(doc));
    let cur = beauty ? this.geometry(doc, region, w, h, 9, true) : base;
    let low = steps.some((s) => s.p.glow) ? this.geometry(doc, all, sw, sh, 4, beauty) : null;
    steps.forEach((step, i) => {
      const glow = step.p.glow ? this.blur(low.tex, sw, sh) : null;
      const out = this.target(1 + (i % 2), w, h);
      this.adjust(step, cur.tex, glow, out, region, size, w, h);
      cur = out;
      if (!low) return;
      const small = this.target(5 + (i % 2), sw, sh);
      this.adjust(step, low.tex, glow, small, all, size, sw, sh);
      low = small;
    });
    return { base, done: cur };
  }

  blur(tex, w, h) {
    const gl = this.gl;
    const prog = this.prog.blur;
    [[1 / w, 0], [0, 1 / h]].forEach((d, i) => {
      const out = this.target(7 + i, w, h, false, gl.LINEAR);
      gl.useProgram(prog.p);
      gl.uniform2f(prog.u('d'), d[0], d[1]);
      gl.uniform1i(prog.u('first'), i ? 0 : 1);
      this.pass(prog, out.fb, 0, 0, w, h, { t: tex });
      tex = out.tex;
    });
    return tex;
  }

  adjust(layer, tex, glow, out, region, size, w, h) {
    const gl = this.gl;
    const { p: prog, u } = this.prog.adjust;
    const p = layer.p;
    gl.useProgram(prog);
    gl.uniform1f(u('opacity'), layer.opacity / 100);
    gl.uniform4f(u('light'), p.exposure, p.contrast / 100, p.highlights / 100, p.shadows / 100);
    gl.uniform4f(u('col'), p.temperature / 100, p.tint / 100, p.vibrance / 100, p.saturation / 100);
    const cell = GRAIN_EDGE / Math.max(size.w, size.h);
    // Xem thu nhỏ: nhiều hạt gộp vào một pixel nên hạt nhạt đi, đúng như khi thu nhỏ file xuất
    const fade = Math.min(1, w / region.w / (size.w * cell));
    gl.uniform3f(u('fx'), p.glow / 100, p.vignette / 100, (p.grain / 100) * fade);
    gl.uniform4f(u('r'), region.x, region.y, region.w, region.h);
    gl.uniform2f(u('grid'), size.w * cell, size.h * cell);
    gl.uniform1i(u('useHsl'), hasHsl(p) ? 1 : 0);
    gl.uniform3fv(u('hsl[0]'), p.hsl.flat().map((v) => v / 100));
    gl.uniform1fv(u('hue[0]'), [...BANDS.map((b) => b[1]), 360]);
    const curves = hasCurves(p);
    gl.uniform1i(u('useLut'), curves ? 1 : 0);
    if (curves) {
      gl.bindTexture(gl.TEXTURE_2D, this.lut);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 256, 1, 0, gl.RGBA, gl.FLOAT, curveTable(p.curves));
    }
    this.pass(this.prog.adjust, out.fb, 0, 0, w, h, { t: tex, lut: this.lut, glow: glow || this.lut });
  }

  out(res, split, flipY, fb, x, y, w, h) {
    const gl = this.gl;
    const prog = this.prog.out;
    gl.useProgram(prog.p);
    gl.uniform1f(prog.u('split'), split);
    gl.uniform1f(prog.u('flipY'), flipY);
    this.pass(prog, fb, x, y, w, h, { a: res.base.tex, b: res.done.tex });
  }

  /** view: { x, y, w, h } = vị trí ảnh ra trên canvas (pixel thiết bị); split: 0..1 theo bề ngang canvas. */
  draw(doc, view, split = 0) {
    const gl = this.gl;
    const { width: W, height: H } = this.canvas;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const x0 = Math.max(0, Math.round(view.x));
    const y0 = Math.max(0, Math.round(view.y));
    const x1 = Math.min(W, Math.round(view.x + view.w));
    const y1 = Math.min(H, Math.round(view.y + view.h));
    const w = x1 - x0;
    const h = y1 - y0;
    if (!this.src || w < 1 || h < 1) return;
    const res = this.render(doc, { x: (x0 - view.x) / view.w, y: (y0 - view.y) / view.h, w: w / view.w, h: h / view.h }, w, h);
    this.out(res, (split * W - x0) / w, 1, null, x0, H - y1, w, h);
  }

  outputSize(doc) {
    const c = cropPixels(this.src, doc.geom);
    return { w: c.w, h: c.h };
  }

  /** Vẽ từng ô nên ảnh lớn không cần bộ đệm khổng lồ. Trả canvas 2D cỡ w×h. */
  toCanvas(doc, w, h, tile = 2048) {
    const gl = this.gl;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Thiết bị không đủ bộ nhớ để xuất kích thước này. Hãy chọn cỡ nhỏ hơn.');
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        const tw = Math.min(tile, w - x);
        const th = Math.min(tile, h - y);
        const res = this.render(doc, { x: x / w, y: y / h, w: tw / w, h: th / h }, tw, th);
        const out = this.target(3, tw, th, true);
        this.out(res, 0, 0, out.fb, 0, 0, tw, th);
        const px = new Uint8ClampedArray(tw * th * 4);
        gl.readPixels(0, 0, tw, th, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (gl.isContextLost()) throw new Error('Trình duyệt vừa thu hồi bộ nhớ đồ hoạ. Hãy thử lại.');
        ctx.putImageData(new ImageData(px, tw, th), x, y);
      }
    }
    return canvas;
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
