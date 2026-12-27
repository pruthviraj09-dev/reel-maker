import { along, picturesFor, slidesAt, type Change, type Slide } from "./photos.ts";
import { lay } from "./table.ts";
import type { Photo } from "./types.ts";
import type { Plan } from "./director.ts";

// Draws the photo on screen, and the change from the one before it, straight into the picture the colour grade works on.
export const PRINT = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D A,B; uniform vec4 boxA,boxB; uniform vec2 way; uniform float wholeA,wholeB,x,rush,seed,tiltA,tiltB; uniform int kind;
const float R=.5625;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
float cloud(vec2 p){ return n1(p)*.5+n1(p*2.1+7.)*.27+n1(p*4.3+3.)*.15+n1(p*8.7)*.08; }
vec2 back(vec2 p){ return 1.-abs(1.-mod(p,2.)); }
vec2 turn(vec2 p,float a){ p=(p-.5)*vec2(R,1.); p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; return p/vec2(R,1.)+.5; }
vec3 show(sampler2D s,vec4 box,float whole,float tilt,vec2 p){
  if(whole<.5) return texture(s,back((turn(p,tilt)-.5)*box.zw+box.xy)).rgb;
  // The whole photo as a print, on a ground mixed from its own colours.
  vec3 g=textureLod(s,vec2(.5),20.).rgb; g=g*.34+.02; g*=.94+.1*n1(p*vec2(R,1.)*420.);
  vec2 q=(turn(p,tilt+.012)-.5)*box.zw+box.xy, d=abs(q-.5)-.5, px=d/box.zw*vec2(R,1.); float e=max(px.x,px.y), far=length(max(px,0.));
  g*=1.-.45*exp(-max(length(max(px-vec2(.0,.0),0.))-.012,0.)*34.);
  if(e<0.) return texture(s,q).rgb; if(far<.014&&e<.014) return vec3(.95,.94,.91)-.03*n1(p*900.); return g; }
vec3 a(vec2 p){ return show(A,boxA,wholeA,tiltA,p); }
vec3 b(vec2 p){ return show(B,boxB,wholeB,tiltB,p); }
void main(){
  vec2 p=v; vec3 c; float j=h1(gl_FragCoord.xy+seed*3.7);
  if(kind==0||x>=1.) c=x<.5?a(p):b(p);
  else if(x<=0.) c=a(p);
  else if(kind==1){ // whip: the two photos lie side by side and the camera is thrown from one to the other
    c=vec3(0); for(int i=0;i<18;i++){ float k=(float(i)+j)/18.-.5, e=clamp(x+k*rush,0.,1.); vec2 q=p+way*e; vec2 r=q-way; bool next=dot(way,vec2(1.))>0.?dot(q,abs(way))>=1.:dot(q,abs(way))<0.; c+=next?b(r):a(q); } c/=18.; }
  else if(kind==2){ // punch: keep moving forward, out of one and into the next
    c=vec3(0); float m=smoothstep(.36,.64,x), za=1.+x*x*1.7, zb=.62+.38*(1.-pow(1.-x,3.)), w=rush*.5;
    for(int i=0;i<18;i++){ float k=1.-w*((float(i)+j)/18.); vec2 d=(p-.5)*k; c+=mix(a(d/za+.5),b(d/zb+.5),m); } c/=18.; }
  else if(kind==3){ // melt: light parts give way first, along the grain of a cloud
    float n=cloud(p*vec2(R,1.)*5.+seed), l=dot(a(p),vec3(.3,.59,.11)), th=n*.75+(1.-l)*.25, m=smoothstep(th-.16,th+.16,x*1.36-.18);
    vec2 g=(vec2(n,cloud(p*4.+9.+seed))-.5)*.16; c=mix(a(p+g*x),b(p+g*(x-1.)),m); }
  else if(kind==4){ // light leak
    float s=dot(p-.5,normalize(vec2(way.x+.35,way.y-.5))), m=smoothstep(.36,.64,x+s*.18), bell=exp(-pow((x-.5+s*.22)*4.2,2.));
    float f=cloud(p*vec2(1.2,1.8)+vec2(x*1.5,seed)); vec3 leak=mix(vec3(1.,.25,.05),vec3(1.,.85,.55),smoothstep(.35,.85,f+bell*.35))*bell*(.38+f*.78); c=mix(a(p),b(p),m); c=1.-(1.-c)*(1.-min(leak,1.)); }
  else if(kind==5){ // torn paper
    vec2 q=p*vec2(R,1.), dir=normalize(way+vec2(.28,.36)*(way.x+way.y)), side=vec2(-dir.y,dir.x); float along=dot(q-vec2(R,1.)*.5,side), rip=(cloud(vec2(along*5.,seed))-.5)*.2+(n1(vec2(along*46.,seed+4.))-.5)*.022+(n1(vec2(along*170.,seed))-.5)*.007;
    float e=dot(q-vec2(R,1.)*.5,dir)+rip+(x*2.-1.)*(.5*(abs(dir.x)*R+abs(dir.y))+.13), rim=.012+.022*n1(vec2(along*22.,seed+9.)); // past zero the top sheet is gone
    if(e<0.) c=a(p); else c=b(p)*(1.-.5*exp(-e*26.));
    if(e<0.&&e>-rim){ float f=n1(q*620.); c=vec3(.955,.945,.92)-.1*f*f-.12*smoothstep(-rim*.25,0.,e); } }
  else if(kind==6){ // print: the photo turns into a print and is thrown off the pile
    float pick=smoothstep(0.,.42,x), go=pow(clamp((x-.34)/.66,0.,1.),2.1), size=1.-.3*pick; vec2 at=vec2(way.x+way.y,-.42)*go*vec2(1.5,1.3); float r=(way.x+way.y)*(-.07*pick-.75*go);
    vec2 q=(p-.5-at)*vec2(R,1.); q=mat2(cos(r),-sin(r),sin(r),cos(r))*q/vec2(R,1.)/size+.5; vec2 edge=(abs(q-.5)-.5)*vec2(R,1.); float rim=.03*pick, d=max(edge.x,edge.y), far=length(max(edge-rim,0.));
    c=b((p-.5)*(1.-.06*(1.-x))+.5)*(1.-.55*pick*(1.-go)*exp(-far*16.)-.12*(1.-x));
    if(d<0.) c=a(q); else if(d<rim) c=vec3(.955,.945,.92)-.03*n1(q*800.); }
  else if(kind==8) c=mix(a(p),b(p),x); // match: the shapes already line up, so barely a blink
  else { // strips slide past each other, one after another
    float n=5., i=floor(p.x*n), up=mod(i,2.)<.5?1.:-1.; c=vec3(0);
    for(int k=0;k<12;k++){ float t=clamp((x+((float(k)+j)/12.-.5)*rush*.35)*1.5-i/n*.5,0.,1.), e=t*t*t*(t*(t*6.-15.)+10.); vec2 q=p+vec2(0.,up*e); bool next=up>0.?q.y>=1.:q.y<0.; c+=next?b(q-vec2(0.,up)):a(q); } c/=12.; }
  o=vec4(c,1.);
}`;

const KIND: Record<Change, number> = { cut: 0, whip: 1, punch: 2, melt: 3, light: 4, paper: 5, print: 6, strips: 7, match: 8 }, R = 9 / 16;
const swift = (x: number) => (x < .5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2), soft = (x: number) => x * x * (3 - 2 * x), clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);

/** Which part of a photo fills the frame at this moment, drifting as if held by hand. */
function box(plan: Plan, s: Slide, t: number, r: number): { box: number[]; tilt: number } {
  const k = along(plan, s, t), d = s.drift, near = s.zoom * (1 + d * .17 * (s.move % 2 ? 1 - k : k)), side = s.move < 2 ? 1 : -1, sway = plan.hand * .0045;
  const wx = Math.sin(t * 1.7 + s.photo) * sway + Math.sin(t * 4.3) * sway * .3, wy = Math.cos(t * 1.3 + s.photo * 2) * sway + Math.sin(t * 3.7 + 1) * sway * .3, tilt = plan.hand * .0035 * Math.sin(t * 1.1 + s.photo);
  if (s.whole) { const z = .84 * (1 + d * .07 * (s.move % 2 ? 1 - k : k)) * Math.min(s.zoom, 1.15); return { box: [.5 - wx, .47 - wy, Math.max(1, R / r) / z, Math.max(1, r / R) / z], tilt }; }
  // A little closer than needed, so the sway never shows an edge.
  const z = near * 1.02, w = Math.min(1, R / r) / z, h = Math.min(1, r / R) / z, slide = (room: number) => side * (k - .5) * d * Math.min(room * .55, .34);
  return { box: [clamp(s.x + slide(1 - w) + wx, w / 2, 1 - w / 2), clamp(s.y + slide(1 - h) * .5 + wy, h / 2, 1 - h / 2), w, h], tilt };
}

type Kept = { tex: WebGLTexture; w: number; h: number };
export class Darkroom {
  private kept = new Map<number, Kept>(); private u: Record<string, WebGLUniformLocation | null> = {};
  constructor(private gl: WebGL2RenderingContext, private program: WebGLProgram) { for (const k of ["A", "B", "boxA", "boxB", "way", "wholeA", "wholeB", "x", "rush", "seed", "tiltA", "tiltB", "kind"]) this.u[k] = gl.getUniformLocation(program, k); }
  private tables: { canvas: HTMLCanvasElement; kept: Kept }[] = [];
  /** A group is drawn fresh for every frame. Two can be on screen during a change, so there are two tables. */
  private table(which: 0 | 1, plan: Plan, s: Slide, t: number, photos: Photo[], w: number, h: number, pic: (n: number) => ImageBitmap | null): Kept | null {
    const small = (n: number) => pic(n + plan.whole), { gl } = this; if (s.group!.photos.some((n) => !small(n))) return null;
    const T = (this.tables[which] ??= (() => { const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; const tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { canvas, kept: { tex, w, h } }; })());
    lay(T.canvas.getContext("2d", { alpha: false })!, s, t, photos, small); gl.bindTexture(gl.TEXTURE_2D, T.kept.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, T.canvas); return T.kept;
  }
  private hold(n: number, pic: (n: number) => ImageBitmap | null) {
    const { gl } = this, old = this.kept.get(n); if (old) { this.kept.delete(n); this.kept.set(n, old); return old; }
    const img = pic(n); if (!img) return null; const tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const made = { tex, w: img.width, h: img.height }; this.kept.set(n, made); while (this.kept.size > 5) { const [k, x] = this.kept.entries().next().value!; this.kept.delete(k); gl.deleteTexture(x.tex); } return made;
  }
  /** Draws into whichever picture is bound. Returns false if a photo hasn't loaded yet. */
  draw(plan: Plan, t: number, blur: number, pic: (n: number) => ImageBitmap | null, photos: Photo[], w: number, h: number) {
    const { gl, u } = this, { now, before, x } = slidesAt(plan, t); gl.activeTexture(gl.TEXTURE0); const get = (s: Slide, which: 0 | 1) => (s.group ? this.table(which, plan, s, t, photos, w, h, pic) : this.hold(picturesFor(plan, s, t)[0], pic)), B = get(now, 0), A = before ? get(before, 1) : B; if (!A || !B) return false;
    const from = before ?? now, one = box(plan, from, t, A.w / A.h), two = box(plan, now, t, B.w / B.h), kind = before ? now.change : "cut", ease = kind === "whip" || kind === "punch" ? swift : kind === "cut" || kind === "strips" ? (x: number) => x : soft, e = before ? ease(x) : 1;
    gl.useProgram(this.program); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1);
    gl.uniform4fv(u.boxA, one.box); gl.uniform4fv(u.boxB, two.box); gl.uniform1f(u.tiltA, one.tilt); gl.uniform1f(u.tiltB, two.tilt); gl.uniform1f(u.wholeA, +from.whole); gl.uniform1f(u.wholeB, +now.whole);
    const step = 1 / 30 / Math.max(now.took, .05), speed = before ? Math.abs(ease(clamp(x + step / 2, 0, 1)) - ease(clamp(x - step / 2, 0, 1))) : 0;
    const flat = Math.abs(now.way) === 2 && kind !== "print" ? [0, Math.sign(now.way)] : [Math.sign(now.way), 0];
    gl.uniform2fv(u.way, flat); gl.uniform1f(u.x, e); gl.uniform1f(u.rush, speed * (.3 + blur * 1.6)); gl.uniform1f(u.seed, (now.photo * 7.3 + now.start * 3.1) % 50); gl.uniform1i(u.kind, KIND[kind]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }
}
