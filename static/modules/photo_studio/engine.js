/* Photo Studio — engine WebGL2. Preview và xuất file dùng CHUNG render(); chỉ khác vùng và kích thước.
   Quy ước: hàng 0 của texture = hàng trên cùng của ảnh. Màu lưu dạng sRGB, alpha không nhân trước. */

import { BANDS, activeSteps, cropPixels, curveTable, hasCurves, hasHsl, outToSource } from './model.js';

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
    this.prog = { geom: this.program(FS_GEOM), adjust: this.program(FS_ADJUST), blur: this.program(FS_BLUR), out: this.program(FS_OUT) };
    gl.bindVertexArray(gl.createVertexArray());
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.lut = this.texture(gl.LINEAR);
    this.targets = [];
    this.tex = null;
    this.src = null;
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

  pass(prog, fb, x, y, w, h, textures) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(x, y, w, h);
    Object.entries(textures).forEach(([name, tex], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(prog.u(name), i);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  geometry(doc, region, w, h, slot) {
    const gl = this.gl;
    const g = this.prog.geom;
    const m = outToSource(this.src, doc.geom);
    gl.useProgram(g.p);
    gl.uniform4f(g.u('r'), region.x, region.y, region.w, region.h);
    gl.uniform2f(g.u('mx'), m[0], m[1]);
    gl.uniform2f(g.u('my'), m[2], m[3]);
    gl.uniform2f(g.u('mo'), m[4], m[5]);
    const out = this.target(slot, w, h);
    this.pass(g, out.fb, 0, 0, w, h, { t: this.tex });
    return out;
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
    let cur = base;
    let low = steps.some((s) => s.p.glow) ? this.geometry(doc, all, sw, sh, 4) : null;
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
