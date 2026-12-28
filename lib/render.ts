import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { frameAt, type Plan, type Text } from "./director.ts";
import { Darkroom, PRINT } from "./darkroom.ts";
import { clipAt, LOOP, picturesFor, slidesAt } from "./photos.ts";
import { dress, dressed, tapeNoise, THEME, type ThemeId } from "./themes.ts";
import { Stage3D } from "./stage3d.ts";
import { backdrop, cased, face, type Lettering, type Letterings } from "./lettering.ts";
import type { PageMark, Tune } from "./tune.ts";
import type { Troupe } from "./puppet.ts";
import { Theatre } from "./theatre.ts";
import { Walker } from "./walker.ts";
import { drawVerse, groundAt, lettered, verseText } from "./verse.ts";
import { drawChat, SKINS } from "./chat.ts";
import { clipUrl, FPS, frameUrl, smallUrl, type Photo, type Pose } from "./types.ts";

export type VibeId = "cinema" | "dream" | "night" | "clean";
export const VIBES: { id: VibeId; name: string; about: string }[] = [
  { id: "cinema", name: "Cinema", about: "Warm light, cool shadows, film grain" },
  { id: "dream", name: "Dream", about: "Soft glow, lifted blacks" },
  { id: "night", name: "Night", about: "Deep contrast, cold edges" },
  { id: "clean", name: "As filmed", about: "The site's own colours" },
];
//                    contrast sat  warm  lift  glow  grain vignette
const GRADE: Record<VibeId, number[]> = {
  cinema: [.42, 1.04, .05, .015, .16, .05, .34],
  dream: [.08, .96, .03, .06, .5, .03, .2],
  night: [.62, .92, -.05, .0, .2, .055, .5],
  clean: [0, 1, 0, 0, 0, 0, 0],
};
const LINK = `600 1px "Archivo Variable"`;
export type Style = { vibe: VibeId; tune: Tune; mark: PageMark; text: Letterings; photos?: Photo[];
  /** Only for a character: their pictures, and the ones that have been taken apart to move. */
  cast?: Pose[]; troupe?: Troupe };

gsap.registerPlugin(CustomEase);
/** Drawn by hand: a slight overshoot, then it settles. */
const settle = CustomEase.create("settle", "M0,0 C0.14,0 0.2,0.62 0.32,0.9 0.42,1.09 0.56,1.03 0.7,1.008 0.82,0.992 0.9,1 1,1");
const into = gsap.parseEase("power3.in"), through = gsap.parseEase("power2.inOut"), away = gsap.parseEase("expo.out");

const VERT = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); v=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D a; uniform float zoom,push,split,flash,dim,seed,gain,rot,shape; uniform vec2 shift;
uniform float contrast,sat,warm,lift,glow,grain,vig,tape;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 at(vec2 p){ p=1.-abs(1.-mod(p,2.)); return texture(a,p).rgb; }
vec3 look(vec2 p){ if(split<.0005) return at(p); vec2 d=(p-.5)*split; return vec3(at(p+d).r,at(p).g,at(p-d).b); }
void main(){
  vec2 p=vec2(v.x,1.-v.y); p=(p-.5)*vec2(shape,1.); p=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*p/vec2(shape,1.)/zoom+.5+shift; vec3 c;
  float roll=0.; if(tape>0.){ float line=floor(p.y*480.), band=fract(p.y*.9+seed*.137); roll=smoothstep(.93,1.,band)*max(tape-.35,0.); p.x+=(hash(vec2(line,seed))-.5)*.0032*tape+roll*(.03+.05*hash(vec2(line*.3,seed)))+smoothstep(.975,1.,p.y)*.05*hash(vec2(line,seed)); }
  if(push>.002){ c=vec3(0); float j=hash(gl_FragCoord.xy+seed);
    for(int i=0;i<14;i++){ float k=(float(i)+j)/14.-.5; vec2 q=(p-.5)*(1.-push*(k+.5))+.5; c+=look(q); } c/=14.; }
  else c=look(p);
  if(glow>0.){ vec2 q=clamp(p,0.,1.); vec3 g=textureLod(a,q,4.5).rgb*.5+textureLod(a,q,6.).rgb*.5; g*=smoothstep(.35,.95,dot(g,vec3(.3,.59,.11))); c=1.-(1.-c)*(1.-g*glow); }
  c*=gain; float y=dot(c,vec3(.3,.59,.11)); c=mix(vec3(y),c,sat);
  c=mix(c,c*c*(3.-2.*c),contrast); c+=mix(vec3(-warm*.6,warm*.1,warm),vec3(warm,warm*.25,-warm*.7),smoothstep(.15,.8,y))*.7;
  c=c*(1.-lift)+lift; vec2 e=(v-.5)*vec2(.8,1.); c*=1.-vig*smoothstep(.12,.52,dot(e,e)*1.6);
  c=mix(c,vec3(1.,.97,.92),flash)*(1.-dim); c+=(hash(gl_FragCoord.xy*.7+seed)-.5)*grain*(1.-dim*.7);
  if(tape>0.){ // the colour lags behind the light, the way it did on tape
    vec3 s=vec3(0); for(int i=0;i<5;i++) s+=look(p+vec2(.0035*float(i)-.001,0.)); s/=5.; float y0=dot(c,vec3(.3,.59,.11)), y1=dot(s,vec3(.3,.59,.11)); c=mix(c,vec3(y0*.94+.03)+(s-y1)*1.12,.85);
    c*=.93+.07*sin(v.y*480.*6.2831); c+=(hash(vec2(floor(p.y*480.),floor(p.x*90.)+seed))-.5)*.05*tape; float speck=step(1.-.05*max(tape-.5,0.)-roll*.25,hash(vec2(floor(p.x*70.),floor(p.y*480.)+seed*3.))); c=mix(c,vec3(.92),speck*.75); }
  o=vec4(c,1);
}`;

// ---------- text motion: one paused GSAP timeline per line, moved to the exact time of each frame ----------
type Bit = { y: number; a: number; blur: number; s: number };
const motions = new WeakMap<Text, { line: gsap.core.Timeline; bits: Bit[] }>();
function motion(x: Text, count: number) {
  let m = motions.get(x); if (m && m.bits.length === count) return m;
  const len = x.end - x.start, line = gsap.timeline({ paused: true }), slam = x.style === "slam";
  const bits: Bit[] = Array.from({ length: count }, () => (slam ? { y: 0, a: 1, blur: 0, s: 1.5 } : { y: 54, a: 0, blur: 16, s: 1 }));
  if (slam) { const gap = (len - .25) / count; bits.forEach((b, i) => line.to(b, { s: 1, duration: .24, ease: "expo.out" }, i * gap).to(b, { s: 1.05, duration: Math.max(gap - .24, .05), ease: "none" }, i * gap + .24)); }
  else {
    line.to(bits, { y: 0, duration: .75, ease: "expo.out", stagger: .07 }, 0).to(bits, { a: 1, blur: 0, duration: .5, ease: "power2.out", stagger: .07 }, 0);
    line.to(bits, { a: 0, blur: 10, duration: .16, ease: "power2.in" }, Math.max(len - .16, .2));
  }
  motions.set(x, (m = { line, bits })); return m;
}

const COPY = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D s; uniform float part; void main(){ o=vec4(texture(s,v).rgb,part); }`;

const OVER = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D s; void main(){ o=texture(s,v); }`;

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b), out3 = (x: number) => 1 - (1 - clamp(x)) ** 3;

export class Renderer {
  readonly gl: WebGL2RenderingContext; readonly glc: HTMLCanvasElement; readonly ctx: CanvasRenderingContext2D;
  private u: Record<string, WebGLUniformLocation | null> = {}; private part: WebGLUniformLocation | null; private one: WebGLTexture; private sum: WebGLTexture; private fbo: WebGLFramebuffer; private grade: WebGLProgram; private copy: WebGLProgram;
  constructor(readonly canvas: HTMLCanvasElement, readonly w: number, readonly h: number) {
    canvas.width = w; canvas.height = h; this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.glc = document.createElement("canvas"); this.glc.width = w; this.glc.height = h;
    const gl = this.glc.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false }); if (!gl) throw new Error("This browser can't draw the effects. Try Chrome or Edge with graphics acceleration on."); this.gl = gl;
    const program = (frag: string) => {
      const p = gl.createProgram()!;
      for (const [k, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader"); gl.attachShader(p, s); }
      gl.linkProgram(p); return p;
    };
    this.grade = program(FRAG); this.copy = program(COPY); this.over = program(OVER); gl.bindVertexArray(gl.createVertexArray()); gl.viewport(0, 0, w, h); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (let i = 0; i < gl.getProgramParameter(this.grade, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(this.grade, i)!.name; this.u[n] = gl.getUniformLocation(this.grade, n); }
    this.part = gl.getUniformLocation(this.copy, "part");
    this.makeRoom = () => new Darkroom(gl, program(PRINT));
    const texture = (min: number) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    this.one = texture(gl.LINEAR); this.sum = texture(gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.fbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sum, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  private room: Darkroom | null = null; private makeRoom: () => Darkroom;
  private back = "#000000"; private look!: Lettering; private exposed = false; private stage: Stage3D | null = null; private veil = document.createElement("canvas"); private tiny = document.createElement("canvas");
  dispose() { this.stage?.dispose(); this.theatre?.dispose(); this.walker?.dispose(); this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  /** Averages several filmed frames into one picture. This is what gives fast scrolling its motion blur. */
  private expose(list: { img: ImageBitmap; weight: number }[]) {
    const { gl } = this; gl.useProgram(this.copy); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.bindTexture(gl.TEXTURE_2D, this.one); gl.enable(gl.BLEND); let total = 0;
    for (const { img, weight } of list) { if (weight < .004) continue; total += weight; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.uniform1f(this.part, weight / total); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, this.sum); gl.generateMipmap(gl.TEXTURE_2D); gl.useProgram(this.grade);
  }

  /** The same, for photos: the one on screen and any change under way. */
  private lay(plan: Plan, t: number, blur: number, pic: (n: number) => ImageBitmap | null, photos: Photo[]) {
    const { gl } = this; this.room ??= this.makeRoom(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); const ok = this.room.draw(plan, t, blur, pic, photos, this.w, this.h); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sum); if (ok) gl.generateMipmap(gl.TEXTURE_2D); gl.useProgram(this.grade); return ok;
  }

  private walker: Walker | null = null; private over: WebGLProgram;
  /** Puts the character into the filmed picture, so the camera and the grade treat both alike. */
  private join(plan: Plan, t: number, style: Style) {
    if (!style.troupe) return; this.walker ??= new Walker(this.w, this.h); const made = this.walker.draw(plan, style.troupe, t); if (!made) return; const { gl } = this;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.one); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, made); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.useProgram(this.over); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, this.sum); gl.generateMipmap(gl.TEXTURE_2D); gl.useProgram(this.grade);
  }
  private theatre: Theatre | null = null;
  /** The same, for a character: the scene is drawn first, then graded like film. */
  private play(plan: Plan, t: number, style: Style) {
    if (!style.troupe || !style.cast) return false; this.theatre ??= new Theatre(this.w, this.h); const { gl } = this, made = this.theatre.draw(plan, style.troupe, style.cast, style.text.lyrics, t);
    gl.bindTexture(gl.TEXTURE_2D, this.sum); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, made); gl.generateMipmap(gl.TEXTURE_2D); gl.useProgram(this.grade); return true;
  }

  private board: CanvasRenderingContext2D | null = null;
  /** The same, for reels made only of words. */
  private show(plan: Plan, t: number, style: Style) {
    if (!this.board) { const c = document.createElement("canvas"); c.width = this.w; c.height = this.h; this.board = c.getContext("2d", { alpha: false })!; } const { gl, board } = this, b = plan.board!; if (b.kind === "verse") drawVerse(board, this.w, this.h, plan, b, style.text.lyrics, t); else drawChat(board, this.w, this.h, plan, b, t);
    gl.bindTexture(gl.TEXTURE_2D, this.sum); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, board.canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.useProgram(this.grade); return true;
  }
  /** Words on a coloured ground take their colour and font from it, unless somebody has chosen their own. */
  private suit(plan: Plan, L: Lettering, t: number) { const b = plan.board; return !b ? L : b.kind === "verse" ? verseText(plan, b, L, t) : lettered(L, SKINS[b.skin].font, SKINS[b.skin].ink); }

  /** Draws the reel at time t. `pic` returns a filmed frame, or null if it isn't loaded. */
  draw(plan: Plan, style: Style, t: number, pic: (n: number) => ImageBitmap | null, detail = 6) {
    const { ctx, w, h } = this, { mark, text } = style, theme = plan.theme, left = 1 - t / LOOP;
    if (plan.loop && left > 0 && t >= 0) {
      // The end of the reel is still showing when it starts again, and fades out from under the first words.
      this.paint(plan, style, plan.duration + t, pic, detail); if (this.last.width !== w) { this.last.width = w; this.last.height = h; } this.last.getContext("2d")!.drawImage(this.canvas, 0, 0);
      this.paint(plan, style, t, pic, detail); ctx.globalAlpha = left * left * (3 - 2 * left); ctx.drawImage(this.last, 0, 0); ctx.globalAlpha = 1;
    } else this.paint(plan, style, t, pic, detail);
    const L = { opening: this.suit(plan, dressed(text.opening, theme, "opening"), t), ending: this.suit(plan, dressed(text.ending, theme, "ending"), t), lyric: dressed(text.lyrics, theme, "lyrics"), caption: dressed(text.captions, theme, "lyrics") };
    for (const x of plan.texts) if (x.style !== "window" && !x.world && !x.hidden && t >= x.start && t < x.end) { if (x.role === "lyric") this.sing(x, t, plan, L.lyric); else if (x.role === "caption") this.sing(x, t, plan, x.look ? dressed(x.look, theme, "lyrics") : L.caption); else this.write(x, t, plan, x.role === "first" || x.role === "second" ? L.opening : L.ending); }
    if (plan.tag) this.tag(plan, t);
    if (mark.name.trim()) this.sign(mark, t, plan);
  }
  private last = document.createElement("canvas");

  /** Everything except the words. */
  private paint(plan: Plan, style: Style, t: number, pic: (n: number) => ImageBitmap | null, detail: number) {
    const { ctx, w, h, gl, u } = this, { vibe, tune, text, photos } = style, themed = !!plan.theme && plan.theme !== "plain", over = Math.min(t, plan.duration - .002), now = frameAt(plan, plan.loop ? over : t), end = t - plan.endingAt; let drawn = false; ctx.globalAlpha = 1; ctx.filter = "none"; this.back = backdrop(end < 0 ? text.opening : text.ending, plan.type, plan.cut); this.kind = plan.type; this.look = end < 0 ? text.opening : text.ending; ctx.fillStyle = now || t < plan.drop ? this.back : "#000"; ctx.fillRect(0, 0, w, h);
    // Starting the 3D stage mid-frame can blank the picture, so have it ready first.
    if (plan.cut === "twist") this.stage ??= new Stage3D(this.glc, w, h);
    if (now) {
      const list = plan.slides || plan.acts || plan.board ? [] : shutter(plan, plan.loop ? over : t, detail, tune.blur).flatMap(({ n, weight }) => { const img = pic(n); return img ? [{ img, weight }] : []; }), laid = plan.board ? this.show(plan, plan.loop ? over : t, style) : plan.acts ? this.play(plan, plan.loop ? over : t, style) : !!plan.slides && this.lay(plan, t, tune.blur, pic, photos ?? []);
      // If the preview is still loading, hold the last picture instead of going black.
      if (list.length || laid || this.exposed) {
        drawn = true;
        const since = t - plan.drop, riding = since >= 0 && end < 0, hit = since >= 0 && plan.drop ? Math.exp(-since * 8) * tune.punch : 0, inBeat = (((since % plan.beat) + plan.beat) % plan.beat), strong = Math.floor(since / plan.beat + .01) % 4 === 0 ? 1 : .45, pulse = riding ? Math.exp(-inBeat * 7) * strong * tune.pulse : 0;
        if (list.length) { this.expose(list); if (plan.host && end < 0) this.join(plan, plan.loop ? over : t, style); } if (list.length || laid) this.exposed = true; const set = (k: string, x: number) => gl.uniform1f(u[k], x), g = [...GRADE[vibe]]; g[4] *= tune.glow; g[5] *= tune.grain;
        // The camera leans into the fast parts and rights itself on each scene.
        const lean = riding ? Math.sin(since / plan.beat * Math.PI / 8) * clamp((now.speed - 1) / 5) * .02 * tune.lean : 0;
        set("shape", w / h); set("rot", lean); set("zoom", 1.004 + Math.abs(lean) * 1.8 + hit * .2 + pulse * .012); set("gain", 1 + pulse * .1);
        set("push", hit * .3 + clamp((now.speed - 3) / 80, 0, .06) * tune.blur); set("split", hit * .022); set("flash", since >= 0 && plan.drop ? Math.exp(-since * 8) * .8 * tune.punch : 0);
        set("dim", themed || plan.acts || plan.board ? 0 : plan.loop && end >= 0 ? (plan.outro ? .42 * out3(end / .9) : 0) : plan.cut === "wall" ? .56 * (since < 0 ? 1 - into(clamp((since + .3) / .3)) : plan.outro ? out3(end / .5) : 0) : plan.cut === "dare" && plan.outro && end > 0 ? .42 * out3(end / .9) : plan.cut === "twist" && t < plan.turn ? .22 : 0); set("seed", Math.floor(t * 24) * 7.13 % 91);
        gl.uniform2f(u.shift, Math.sin(since * 61) * hit * .008, Math.cos(since * 53) * hit * .008);
        ["contrast", "sat", "warm", "lift", "glow", "grain", "vig"].forEach((k, i) => set(k, g[i])); set("tape", tapeNoise(plan, t));
        gl.drawArrays(gl.TRIANGLES, 0, 3); if (!themed) this.compose(plan, t);
        if (tune.bar && riding && !plan.slides && !plan.acts && !plan.board && !themed) this.scrollBar(plan, t, now.frame);
      }
    }
    if (themed) dress(ctx, drawn ? this.glc : null, plan, t);
    // For the goodbye they stand in front of it all. A theme fills its ending with a card of its own.
    if (plan.host && end >= 0 && (!themed || !plan.outro) && now && style.troupe) { this.walker ??= new Walker(w, h); const made = this.walker.draw(plan, style.troupe, plan.loop ? over : t); if (made) ctx.drawImage(made, 0, 0); }
  }

  /** Each cut's own way in and way out. In between, the site simply fills the frame. */
  private compose(plan: Plan, t: number) {
    const { ctx, w, h, glc } = this, { drop, turn, cut } = plan, before = t < drop, end = t - plan.endingAt, left = plan.duration - plan.blackout - t, full = () => ctx.drawImage(glc, 0, 0);
    if (!before && (end < 0 || !plan.outro || plan.loop)) { if (cut === "dare" && drop && t < drop + .35) { full(); this.eye(.5 + 2.4 * away(clamp((t - drop + .08) / .5))); } else full(); return; }
    if (cut === "place") {
      const second = plan.texts.find((x) => x.style === "window");
      if (before) { full(); if (second) this.letters(second.text, into(clamp((t - drop + .55) / .55)), (t - turn) / .11, .46 + this.look.height); }
      else { full(); this.letters(plan.name, 1 - through(clamp(end / .95)), 99, .47); }
    } else if (cut === "twist") {
      if (t < turn) { full(); const bar = h * .15 * (1 - into(clamp((t - turn + .25) / .25))); ctx.fillStyle = this.back; ctx.fillRect(0, 0, w, bar); ctx.fillRect(0, h - bar, w, bar); return; }
      const back = before ? settle(clamp((t - turn) / .8)) * (1 - into(clamp((t - drop + .36) / .36))) : settle(clamp(end / 1)), clickAt = before ? drop - .46 : plan.endingAt + 1.65;
      this.tiny.width = 27; this.tiny.height = 48; const s = this.tiny.getContext("2d")!; s.drawImage(glc, 0, 0, 27, 48);
      ctx.imageSmoothingQuality = "high"; ctx.drawImage(this.tiny, -w * .1, -h * .1, w * 1.2, h * 1.2); ctx.fillStyle = this.back; ctx.globalAlpha = .66; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
      const side = before ? 1 : -1, point = this.stage!.draw(back, side * (.36 - .1 * (before ? t - turn : end)), plan.link, !before && t > clickAt); ctx.drawImage(this.stage!.canvas, 0, 0);
      const go = through(clamp((t - clickAt + 1) / .85)), [x1, y1] = before ? point(.12, -.1) : point(.1, 1.06), seen = clamp((t - clickAt + 1) / .2) * (before ? 1 - clamp((t - clickAt - .12) / .15) : 1);
      if (seen > 0) this.cursor(w * (before ? 1.02 : .2) * (1 - go) + x1 * w * go, h * .92 * (1 - go) + y1 * h * go - Math.sin(go * Math.PI) * h * .03, t - clickAt, seen);
    } else if (cut === "dare") {
      full(); const at = t - drop;
      this.eye(before ? (at < -.22 ? .13 * Math.sin(clamp((at + .5) / .28) * Math.PI) : .5 * into(clamp((at + .16) / .16))) : left < .34 ? .9 * (left / .34) ** 1.6 : 2.6 - 1.7 * out3(end / .8));
    } else if (cut === "wall") full();
    else if (before) {
      const e = through(clamp((t - drop + .55) / .55)); ctx.drawImage(glc, 0, h * (1 - e)); this.lift = -h * e;
      const touch = clamp((t - drop + .7) / .12) * (1 - clamp((t - drop + .12) / .1)); if (touch > 0) { ctx.globalAlpha = touch * .5; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(w * .62, h * (.8 - .42 * e), 46 * w / 1080, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    } else { ctx.drawImage(glc, 0, -h * .5 * settle(clamp(end / 1.1))); }
  }
  private lift = 0;

  /** The site seen through heavy letters. At fly = 1 the camera has passed through one of them. */
  private kind: Plan["type"] = "song"; private marks = new Map<string, { lines: string[]; size: number; x: number; y: number; r: number }>();
  private letters(text: string, fly: number, shown: number, at: number) {
    if (fly >= .999) return; const { w, h, veil } = this; if (veil.width !== w) { veil.width = w; veil.height = h; } const c = veil.getContext("2d")!; const L = this.look, F = face(L, this.kind, true), id = `${text}|${at}|${JSON.stringify([L.font, L.weight, L.slant, L.caps, L.letter, L.size])}`; text = cased(text, L, true);
    const print = (g: CanvasRenderingContext2D, m: { lines: string[]; size: number }, count: number) => { g.textAlign = "left"; g.textBaseline = "middle"; g.font = F.font(m.size); g.letterSpacing = `${L.letter * m.size}px`; let i = 0; m.lines.forEach((l, j) => { let x = w / 2 - g.measureText(l).width / 2; const y = h * at + (j - (m.lines.length - 1) / 2) * m.size * .88; for (const word of l.split(" ")) { if (i++ < count) g.fillText(word, x, y); x += g.measureText(word + " ").width; } }); };
    let m = this.marks.get(id);
    if (!m) {
      const words = text.split(/\s+/).filter(Boolean); let best = { lines: [text], size: 0 }; c.font = F.font(100); c.letterSpacing = `${L.letter * 100}px`;
      for (let n = 1; n <= Math.min(words.length, 5); n++) { const total = c.measureText(text).width / n, lines: string[] = []; let line = ""; for (const x of words) { const next = line ? `${line} ${x}` : x; if (line && lines.length < n - 1 && c.measureText(next).width > total * 1.12) { lines.push(line); line = x; } else line = next; } lines.push(line); const size = Math.min(100 * w * .88 / Math.max(...lines.map((l) => c.measureText(l).width)), h * .44 / lines.length, w * .42) * Math.min(L.size, 1.05); if (size > best.size) best = { lines, size }; }
      // Find the thickest part of a letter near the middle, so the camera flies through solid shape and not into a gap.
      const q = 4, sw = Math.ceil(w / q), sh = Math.ceil(h / q), small = document.createElement("canvas"); small.width = sw; small.height = sh; const g = small.getContext("2d", { willReadFrequently: true })!; g.scale(1 / q, 1 / q); print(g, best, 99);
      const px = g.getImageData(0, 0, sw, sh).data, d = new Float32Array(sw * sh); for (let i = 0; i < d.length; i++) d[i] = px[i * 4 + 3] > 200 ? 999 : 0;
      for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) { const i = y * sw + x; d[i] = Math.min(d[i], d[i - 1] + 1, d[i - sw] + 1, d[i - sw - 1] + 1.41, d[i - sw + 1] + 1.41); }
      let top = 0, tx = sw / 2, ty = sh / 2, r = 1; for (let y = sh - 2; y > 0; y--) for (let x = sw - 2; x > 0; x--) { const i = y * sw + x; d[i] = Math.min(d[i], d[i + 1] + 1, d[i + sw] + 1, d[i + sw + 1] + 1.41, d[i + sw - 1] + 1.41); const v = d[i] * (1 - .5 * Math.abs(x / sw - .5)); if (v > top) { top = v; tx = x; ty = y; r = d[i]; } }
      m = { ...best, x: tx * q, y: ty * q, r: Math.max(r * q, 4) }; this.marks.set(id, m);
    }
    const big = (Math.hypot(w, h) / 2 / m.r * 1.15) ** fly, k = clamp(Math.log(big) / 2.2), cx = m.x + (w / 2 - m.x) * k, cy = m.y + (h / 2 - m.y) * k;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, w, h); c.fillStyle = this.back; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "destination-out"; c.setTransform(big, 0, 0, big, cx - m.x * big, cy - m.y * big); print(c, m, Math.floor(shown) + 1); c.setTransform(1, 0, 0, 1, 0, 0); this.ctx.drawImage(veil, 0, 0);
  }

  /** Two lids. At 0 they are shut, and by 2.5 they have left the frame. */
  private eye(open: number) {
    if (open >= 2.5) return; const { w, h, veil } = this; if (veil.width !== w) { veil.width = w; veil.height = h; } const c = veil.getContext("2d")!, cy = h * .47, up = Math.max(open, 0) * h * .5, out = w * (.06 + .5 * Math.max(open - .5, 0));
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, w, h); c.fillStyle = this.back; c.fillRect(0, 0, w, h); if (open > .004) { c.globalCompositeOperation = "destination-out"; c.filter = `blur(${w * .012}px)`; c.beginPath(); c.moveTo(-out, cy); c.bezierCurveTo(w * .25, cy - up * 1.35, w * .75, cy - up * 1.35, w + out, cy); c.bezierCurveTo(w * .75, cy + up * 1.35, w * .25, cy + up * 1.35, -out, cy); c.fill(); c.filter = "none"; }
    this.ctx.drawImage(veil, 0, 0);
  }

  private cursor(x: number, y: number, sinceClick: number, alpha: number) {
    const { ctx, w } = this, k = w / 1080 * 3.4; ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
    if (sinceClick > 0 && sinceClick < .4) { ctx.strokeStyle = `rgba(255,255,255,${1 - sinceClick / .4})`; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.arc(0, 0, (6 + sinceClick * 70) * k, 0, 7); ctx.stroke(); }
    const s = k * (1 - .16 * Math.exp(-((sinceClick / .06) ** 2))); ctx.scale(s, s); ctx.beginPath(); [[0, 0], [0, 21], [5, 16.5], [8.4, 24], [11.8, 22.4], [8.5, 15.2], [15, 15]].forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 5 * k; ctx.shadowOffsetY = 2 * k; ctx.fillStyle = "#111"; ctx.fill(); ctx.shadowColor = "transparent"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.7; ctx.lineJoin = "round"; ctx.stroke(); ctx.restore();
  }

  /** "part 1 of 3", shown through the opening and for a moment after it. */
  private tag(plan: Plan, t: number) {
    const { ctx, w, h } = this, k = w / 1080, gone = plan.drop + 1.6, said = plan.texts.find((x) => x.role === "first" && /\bpart \d/i.test(x.text)), a = clamp((t - (said ? plan.turn : 0)) / .3) * clamp((gone - t) / .4); if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.font = LINK.replace("1px", `${36 * k}px`); ctx.textAlign = "center"; ctx.textBaseline = "middle"; const wide = ctx.measureText(plan.tag).width + 48 * k, y = h * (plan.host ? .17 : .77);
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect((w - wide) / 2, y - 32 * k, wide, 64 * k, 8 * k); ctx.fill(); ctx.fillStyle = "#111"; ctx.fillText(plan.tag, w / 2, y + 2 * k); ctx.restore();
  }

  /** The page name, still in a corner or drifting slowly through the picture. */
  private sign(m: PageMark, t: number, plan: Plan) {
    const length = plan.duration, { ctx, w, h } = this, k = w / 1080, name = m.name.trim(); ctx.save(); let size = 48; ctx.font = LINK.replace("1px", `${size * k}px`); const most = w * .6, wide0 = ctx.measureText(name).width; if (wide0 > most) { size *= most / wide0; ctx.font = LINK.replace("1px", `${size * k}px`); }
    const wide = ctx.measureText(name).width, a = t / length * Math.PI * 2, still = m.mode === "still";
    // A slow drift: one lap takes about 20 seconds, and a short reel gets a smaller lap instead of a faster one.
    // Whole laps, so the name is back where it began when the reel starts again.
    const laps = Math.max(1, Math.round(length / 20)), reach = Math.min(1, length / laps / 20), side = Math.min(w * .28, w * .46 - wide / 2) * reach;
    const x = still ? 60 * k : (w - wide) / 2 + side * Math.sin(a * laps + .7), own = plan.acts || plan.host || plan.board ? this.clear(plan, t, still) + (still ? 0 : .012 * Math.sin(a * 3 + 1)) : null, y = own !== null ? h * own : still ? h * .8 : h * (.6 + .14 * reach * Math.sin(a * Math.max(laps - 1, 1) + 2.4));
    ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.globalAlpha = .3 + .65 * clamp(m.strength); const b = plan.board; ctx.shadowColor = b ? "transparent" : "rgba(0,0,0,.8)"; ctx.shadowBlur = 12 * k; ctx.fillStyle = !b ? "#fff" : b.kind === "verse" ? groundAt(plan, b, t).ink : SKINS[b.skin].ink; ctx.fillText(name, x, y); ctx.restore();
  }

  /** A height that keeps the page name off a character's face and out of the lyrics. */
  private clear(plan: Plan, t: number, still: boolean) { const a = plan.acts?.list.findLast((a) => t >= a.start); return !still && a && t >= plan.drop && t < plan.endingAt && a.frame !== "close" && a.frame !== "card" ? .7 : still ? .108 : .118; }

  /** A phone-style scroll bar, so it reads as somebody moving down a page. */
  private scrollBar(plan: Plan, t: number, frame: number) {
    const { ctx, w, h } = this, k = w / 1080, done = clamp(frame / plan.whole), top = 250 * k, room = h - 700 * k, size = 190 * k;
    ctx.save(); ctx.globalAlpha = .8 * clamp((t - plan.drop - .25) / .4) * (1 - clamp((t - plan.endingAt) / .5)); ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 8 * k;
    ctx.beginPath(); ctx.roundRect(w - 26 * k, top + done * (room - size), 9 * k, size, 5 * k); ctx.fill(); ctx.restore();
  }

  private wrap(text: string, max: number) {
    const words = text.split(/\s+/).filter(Boolean), { ctx } = this, lines: string[] = []; let line = "";
    for (const x of words) { const next = line ? line + " " + x : x; if (line && ctx.measureText(next).width > max) { lines.push(line); line = x; } else line = next; }
    if (line) lines.push(line);
    // Even out the lines so one word is never left alone.
    if (lines.length > 1) for (let want = ctx.measureText(text).width / lines.length; want < max; want *= 1.04) {
      const again: string[] = []; line = ""; for (const x of words) { const next = line ? line + " " + x : x; if (line && ctx.measureText(next).width > want) { again.push(line); line = x; } else line = next; } again.push(line);
      if (again.length <= lines.length) return again;
    }
    return lines;
  }

  /** A sung line. Words land on the beat, fill in, or take the screen one at a time. */
  private sing(x: Text, t: number, plan: Plan, L: Lettering) {
    const { ctx, w, h } = this, k = w / 1080, since = t - (x.cue ?? x.start), gone = clamp((x.end - t) / .12), how = x.how ?? "words", gap = x.gap ?? .3, big = how === "big", text = cased(x.text, L, big), F = face(L, plan.type, true); let size = 0;
    const font = (px: number) => { size = px; ctx.font = F.font(px * k); ctx.letterSpacing = `${L.letter * px * k}px`; }, wide = (s: string) => ctx.measureText(s).width - L.letter * size * k, x0 = (width: number) => (L.align === "left" ? 90 * k : L.align === "right" ? w - 90 * k - width : (w - width) / 2);
    const inset = plan.theme === "scrapbook" ? 760 : plan.theme === "booklet" ? 820 : 900; ctx.save(); ctx.translate(((x.x ?? .5) - .5) * w, 0); ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillStyle = L.color; const shade = () => { ctx.shadowColor = `rgba(0,0,0,${.9 * L.shadow})`; ctx.shadowBlur = 30 * k * (.4 + L.shadow); }, bare = () => { ctx.shadowColor = "transparent"; };
    const y = h * clamp(x.y + L.height, .16, .8), strip = (at: number, width: number, cy: number, alpha: number) => { if (!L.mark || alpha <= 0) return; bare(); ctx.globalAlpha = alpha; ctx.fillStyle = L.markColor; ctx.fillRect(at - 18 * k, cy - size * .6 * k, width + 36 * k, size * 1.2 * k); ctx.fillStyle = L.color; };
    if (big) {
      const words = text.split(/\s+/), each = x.role === "lyric" ? gap : Math.max(gap, Math.min((x.end - x.start) / words.length, .6)), i = x.wordStarts ? Math.max(0, x.wordStarts.findLastIndex(at => at <= since)) : Math.min(Math.floor(since / each), words.length - 1), a = since - (x.wordStarts?.[i] ?? i * each), pop = 1 + .32 * (1 - out3(a / .2)); font(200); font(Math.min(200 * (inset - 40) * k / wide(words[i]), 330) * Math.min(L.size, 1.3));
      ctx.translate(w / 2, y); ctx.scale(pop, pop); ctx.translate(-w / 2, 0); ctx.globalAlpha = gone * clamp(a / .05); const at = x0(wide(words[i])); strip(at, wide(words[i]), 0, ctx.globalAlpha); shade(); ctx.globalAlpha = gone * clamp(a / .05); ctx.fillText(words[i], at, 0);
    } else {
      font((text.length > 40 ? 78 : text.length > 24 ? 92 : 108) * L.size * (L.font === "auto" ? 1 : F.scale)); const lines = this.wrap(text, (inset - 60) * k), most = Math.max(...lines.map(wide)); if (most > inset * k) font(size * inset * k / most);
      const lh = size * L.line * .94 * k; let i = 0; lines.forEach((line, j) => {
        const cy = y + (j - (lines.length - 1) / 2) * lh; let px = x0(wide(line));
        for (const word of line.split(" ")) {
          const a = since - (how === "line" ? j * .07 : x.wordStarts?.[i] ?? i * gap), on = out3(a / .2), width = ctx.measureText(word + " ").width, own = ctx.measureText(word).width - L.letter * size * k; i++;
          const alpha = gone * (how === "fill" ? out3(since / .2) * (a >= 0 ? 1 : .34) : clamp(a / .07)); if (alpha > 0) { strip(px, own, cy, how === "fill" ? (a >= 0 ? gone : 0) : alpha); shade(); ctx.globalAlpha = alpha; ctx.save(); ctx.translate(px + own / 2, cy + (how === "fill" ? 0 : (1 - on) * 26 * k)); const z = how === "words" ? 1 + .22 * (1 - on) : how === "fill" && a >= 0 ? 1 + .07 * Math.exp(-a * 9) : 1; ctx.scale(z, z); ctx.fillText(word, -own / 2, 0); if (L.shadow > 0) ctx.fillText(word, -own / 2, 0); ctx.restore(); }
          px += width;
        }
      });
    }
    ctx.restore();
  }

  private write(x: Text, t: number, plan: Plan, L: Lettering) {
    const { ctx, w, h } = this, k = w / 1080, since = t - x.start, left = x.end - t, slam = x.style === "slam", where = h * (x.y + L.height), text = cased(x.text, L, slam);
    ctx.save(); ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillStyle = L.color; ctx.globalAlpha = 1;
    if (plan.cut === "journey" && x.role === "second" && t >= plan.drop) { ctx.restore(); return; }
    if (plan.cut === "journey" && t < plan.drop) { ctx.translate(0, this.lift); this.lift = 0; }
    // Over moving film the title has to be heavy to be read.
    const themed = !!plan.theme && plan.theme !== "plain", wide0 = themed ? THEME[plan.theme as Exclude<ThemeId, "plain">].wrap : 860, loud = plan.cut === "wall" && !themed && x.role !== "link", F = face(L, plan.type, slam || loud), font = (px: number, css = F.font(px * k)) => { ctx.font = css; ctx.letterSpacing = `${L.letter * px * k}px`; };
    // The space after the last letter shouldn't push the line off centre.
    let size = 0; const wide = (s: string) => ctx.measureText(s).width - L.letter * size * k, x0 = (width: number) => (L.align === "left" ? 90 * k : L.align === "right" ? w - 90 * k - width : (w - width) / 2);
    const shade = (on: boolean) => { ctx.shadowColor = on ? `rgba(0,0,0,${.9 * L.shadow})` : "transparent"; ctx.shadowBlur = on ? 40 * k * (.5 + L.shadow) : 0; };
    const strip = (line: string, y: number, alpha: number) => { if (!L.mark || !line) return; const a = ctx.globalAlpha, c = ctx.fillStyle, width = wide(line); shade(false); ctx.globalAlpha = alpha; ctx.fillStyle = L.markColor; ctx.fillRect(x0(width) - 22 * k, y - size * .62 * k, width + 44 * k, size * 1.24 * k); ctx.fillStyle = c; ctx.globalAlpha = a; };
    if (slam) {
      // One word per hit, as wide as the frame allows. Every other hit swaps the colours.
      const words = text.split(/\s+/).filter(Boolean), gap = x.role === "first" ? (x.end - x.start - .25) / words.length : 0, i = gap ? Math.min(Math.floor(since / gap), words.length - 1) : 0;
      size = 200; font(size); const lines = gap ? [words[i]] : this.wrap(words.join(" "), 700 * k), most = Math.max(...lines.map(wide)); size = Math.min(200 * 880 * k / most, gap ? 430 : 250) * L.size; font(size);
      const m = motion(x, gap ? words.length : 1); m.line.time(since); const pop = m.bits[i].s; shade(true); if (gap && i % 2) { shade(false); ctx.fillRect(0, 0, w, h); ctx.fillStyle = this.back; }
      ctx.translate(w / 2, where); ctx.scale(pop, pop); ctx.translate(-w / 2, 0); lines.forEach((l, j) => { const y = (j - (lines.length - 1) / 2) * size * .77 * L.line * k; if (!(gap && i % 2)) { strip(l, y, 1); shade(true); } ctx.fillText(l, x0(wide(l)), y); });
    } else if (x.role === "link") {
      size = 44 * Math.min(L.size, 1.3); const css = () => LINK.replace("1px", `${size * k}px`); font(size, css()); if (wide(text) > Math.min(800, wide0) * k) { size *= Math.min(800, wide0) * k / wide(text); font(size, css()); }
      const e = out3(since / .5), tw = wide(text), at = x0(tw), y = where + (1 - e) * 24 * k; ctx.globalAlpha = e * clamp(left / .15); strip(text, y, ctx.globalAlpha); shade(true); ctx.fillText(text, at, y); shade(false); if (!L.mark) ctx.fillRect(at, where + 40 * k, tw * e, 3 * k);
    } else {
      const opening = x.role === "first" || x.role === "second", tight = plan.cut === "twist" && x.role !== "first"; size = (opening ? (text.length > 34 ? 88 : loud ? 112 : 104) : loud ? 96 : 80) * (plan.board ? (plan.board.kind === "verse" ? 1.6 : 1.15) : 1) * L.size * F.scale; font(size);
      if (tight && wide(text) > 900 * k) { size *= 900 * k / wide(text); font(size); }
      const room = themed ? THEME[plan.theme as Exclude<ThemeId, "plain">].tall : 1300; let lines = this.wrap(text, (tight ? 940 : wide0) * k);
      // Words that run too long for the card get smaller until they fit on it.
      for (let i = 0; i < 24 && lines.length * size * L.line > room; i++) { size *= .94; font(size); lines = this.wrap(text, (tight ? 940 : wide0) * k); }
      const most = Math.max(...lines.map(wide)), fits = (themed ? wide0 : 900) * k; if (most > fits) { size *= fits / most; font(size); }
      const lh = size * L.line * k, y0 = where - (lines.length - 1) * lh / 2;
      if (x.style === "type") {
        const total = lines.reduce((n, l) => n + l.length, 0), count = Math.min(Math.floor(since / .052), total); let used = 0; ctx.globalAlpha = clamp(left / .08);
        lines.forEach((l, j) => {
          const n = clamp(count - used, 0, l.length), at = x0(wide(l)), y = y0 + j * lh, done = l.slice(0, n), end = at + ctx.measureText(done).width; if (n && L.mark) { shade(false); ctx.fillStyle = L.markColor; ctx.fillRect(at - 22 * k, y - size * .62 * k, end - at + 44 * k, size * 1.24 * k); ctx.fillStyle = L.color; } shade(true); ctx.fillText(done, at, y);
          const here = count >= used && (count < used + l.length || j === lines.length - 1); used += l.length;
          if (here && (count < total || Math.floor(since * 2.6) % 2 === 0)) ctx.fillRect(end + 8 * k, y - size * .42 * k, 4 * k, size * .8 * k);
        });
      } else {
        const words = lines.map((l) => l.split(" ")), m = motion(x, words.flat().length); m.line.time(since); let i = 0;
        words.forEach((ws, j) => {
          let px = x0(wide(lines[j])); const y = y0 + j * lh; strip(lines[j], y, clamp(m.bits[i].a)); shade(true);
          for (const s of ws) { const b = m.bits[i++]; ctx.globalAlpha = clamp(b.a); ctx.filter = b.blur > .3 ? `blur(${b.blur * k}px)` : "none"; ctx.fillText(s, px, y + b.y * k); px += ctx.measureText(s + " ").width; }
          ctx.filter = "none"; ctx.globalAlpha = 1;
        });
      }
    }
    ctx.restore();
  }
}

/** Keeps the filmed frames near the playhead in memory. */
export class Frames {
  private have = new Map<number, ImageBitmap>(); private asked = new Map<number, Promise<ImageBitmap | null>>(); private closed = false;
  constructor(private url: (n: number) => string, private count: number, private width: number | ((n: number) => number), private keep: number | ((n: number) => [group: number, most: number]) = 60) {}
  get(n: number) { return this.have.get(this.fix(n)) ?? null; }
  /** The nearest loaded frame, so preview never flashes black while loading. */
  near(n: number) { for (let d = 0; d < 24; d++) { const hit = this.get(n - d) ?? this.get(n + d); if (hit) return hit; } return null; }
  private fix(n: number) { return Math.min(Math.max(Math.floor(n), 0), this.count - 1); }
  get waiting() { return this.asked.size; }
  want(n: number) {
    n = this.fix(n); const hit = this.have.get(n); if (hit) { this.have.delete(n); this.have.set(n, hit); return Promise.resolve(hit); }
    let p = this.asked.get(n);
    if (!p) {
      p = fetch(this.url(n)).then((r) => { if (!r.ok) throw new Error("A filmed frame is missing."); return r.blob(); }).then((b) => { const width = typeof this.width === "number" ? this.width : this.width(n); return createImageBitmap(b, width < 1080 ? { resizeWidth: width, resizeQuality: "medium" } : {}); }).then((img) => {
        this.asked.delete(n); if (this.closed) { img.close(); return null; }
        this.have.set(n, img); const rule = this.keep, [mine, most] = typeof rule === "number" ? [0, rule] : rule(n), same = [...this.have.keys()].filter((k) => typeof rule === "number" || rule(k)[0] === mine); for (const k of same.slice(0, Math.max(same.length - most, 0))) { this.have.get(k)!.close(); this.have.delete(k); } return img;
      }, (e) => { this.asked.delete(n); throw e; });
      this.asked.set(n, p);
    }
    return p;
  }
  close() { this.closed = true; for (const b of this.have.values()) b.close(); this.have.clear(); }
}
/** Photos at full size for when they fill the screen, and small copies for when many share it. */
export const photoFrames = (id: string, count: number, preview = false) => new Frames((n) => (n < count ? frameUrl(id, n) : n < count * 2 ? smallUrl(id, n - count) : clipUrl(id, Math.floor((n - count * 2) / 1000), (n - count * 2) % 1000)), clipAt(count, count, 0), (n) => (preview && n >= count * 2 ? 540 : 1080), (n) => (n < count ? [0, 8] : n < count * 2 ? [1, Infinity] : [2, 44]));
/** The filmed frames that make up one moment, and how much each one counts. */
export function shutter(plan: Plan, t: number, detail: number, blur = .75) {
  const f = frameAt(plan, t); if (!f) return [];
  const n = Math.floor(f.frame); if (f.speed * blur < 1.6) return [{ n, weight: 1 - (f.frame - n) }, { n: n + 1, weight: f.frame - n }];
  const wide = f.speed * blur, count = Math.min(detail, Math.max(2, Math.ceil(wide) + 1));
  return Array.from({ length: count }, (_, i) => ({ n: Math.max(Math.round(f.frame + (i / (count - 1) - .5) * wide), 0), weight: 1 - Math.abs(i / (count - 1) - .5) * 1.2 }));
}
/** Every picture needed to draw one moment, counting the end of the reel while it lingers under the start. */
export const framesFor = (plan: Plan, t: number, detail = 6, blur = .75): number[] => (plan.loop && t >= 0 && t < LOOP ? [...needed(plan, t, detail, blur), ...needed(plan, plan.slides ? plan.duration + t : plan.duration - .002, detail, blur)] : needed(plan, t, detail, blur));
const needed = (plan: Plan, t: number, detail: number, blur: number) => { if (plan.acts || plan.board) return []; if (!plan.slides) return shutter(plan, t, detail, blur).map((x) => x.n); if (t >= plan.duration && !plan.loop) return []; const { now, before } = slidesAt(plan, t); return [now, ...(before ? [before] : [])].flatMap((s) => picturesFor(plan, s, t)); };
export const frameCount = (plan: Plan) => Math.round(plan.duration * FPS);
