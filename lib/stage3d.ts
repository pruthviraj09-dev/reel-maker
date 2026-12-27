import * as THREE from "three";

const SHOW = `varying vec2 v; uniform sampler2D map; uniform float r,shape,alpha,shine; void main(){
  vec2 p=(v-.5)*vec2(shape,1.), b=vec2(shape,1.)*.5-r; vec2 q=abs(p)-b; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r, e=fwidth(d);
  vec3 c=texture2D(map,v).rgb; c+=shine*smoothstep(.16,0.,abs(v.x*.6+v.y*.8-shine*9.)); gl_FragColor=vec4(c,alpha*(1.-smoothstep(-e,e,d))); }`;

/** The site as a browser window standing in real 3D space. */
export class Stage3D {
  readonly canvas = document.createElement("canvas"); private gl: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam: THREE.PerspectiveCamera;
  private group = new THREE.Group(); private page: THREE.CanvasTexture; private barCanvas = document.createElement("canvas"); private barTex: THREE.CanvasTexture;
  private pageMat: THREE.ShaderMaterial; private barMat: THREE.ShaderMaterial; private shown = ""; private far: number;
  constructor(source: HTMLCanvasElement, w: number, h: number) {
    this.gl = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, premultipliedAlpha: false }); this.gl.setPixelRatio(1); this.gl.setSize(w, h, false); this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.setClearColor(0, 0);
    const fov = 34; this.far = 1 / Math.tan(THREE.MathUtils.degToRad(fov / 2)); this.cam = new THREE.PerspectiveCamera(fov, w / h, .1, 50);
    this.page = new THREE.CanvasTexture(source); this.page.generateMipmaps = false; this.page.minFilter = THREE.LinearFilter;
    this.barCanvas.width = 1080; this.barCanvas.height = 128; this.barTex = new THREE.CanvasTexture(this.barCanvas); this.barTex.anisotropy = 8;
    const wide = 2 * w / h, tall = wide * 128 / 1080, mat = (map: THREE.Texture, shape: number) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, r: { value: 0 }, shape: { value: shape }, alpha: { value: 1 }, shine: { value: 0 } }, vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: SHOW, transparent: true, depthTest: false });
    this.pageMat = mat(this.page, w / h); this.barMat = mat(this.barTex, 1080 / 128);
    const page = new THREE.Mesh(new THREE.PlaneGeometry(wide, 2), this.pageMat), bar = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), this.barMat); bar.position.y = 1 + tall / 2 + .012; bar.renderOrder = 1; this.group.add(page, bar); this.scene.add(this.group);
  }
  private address(link: string, lit: boolean) {
    const sign = `${link}|${lit}`; if (sign === this.shown) return; this.shown = sign; const c = this.barCanvas.getContext("2d")!;
    c.fillStyle = "#eceeed"; c.fillRect(0, 0, 1080, 128); c.fillStyle = "#fff"; c.beginPath(); c.roundRect(40, 24, 1000, 80, 40); c.fill(); if (lit) { c.strokeStyle = "#1d5fd1"; c.lineWidth = 6; c.stroke(); }
    c.fillStyle = "#1a1c1d"; c.textAlign = "center"; c.textBaseline = "middle"; let size = 42; do { c.font = `550 ${size}px "Archivo Variable"`; size -= 2; } while (c.measureText(link).width > 900 && size > 16); c.fillText(link, 540, 66); this.barTex.needsUpdate = true;
  }
  /** `away` goes from 0, filling the frame exactly, to 1, standing back as a window. Returns where a point on the window lands on screen. */
  draw(away: number, turn: number, link: string, lit: boolean) {
    this.address(link, lit); this.page.needsUpdate = true; this.pageMat.uniforms.r.value = .022 * away; this.barMat.uniforms.r.value = .22; this.barMat.uniforms.alpha.value = Math.min(away * 2.5, 1); this.pageMat.uniforms.shine.value = .05 * away;
    this.cam.position.set(0, 0, this.far * (1 + .62 * away)); this.group.rotation.set(-.09 * away, turn * away, -turn * .06 * away); this.group.position.y = -.17 * away; this.group.updateMatrixWorld(); this.cam.updateMatrixWorld(); this.gl.render(this.scene, this.cam);
    return (x: number, y: number) => { const p = new THREE.Vector3(x, y, 0).applyMatrix4(this.group.matrixWorld).project(this.cam); return [p.x * .5 + .5, .5 - p.y * .5] as const; };
  }
  dispose() { this.page.dispose(); this.barTex.dispose(); this.pageMat.dispose(); this.barMat.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); }
}
