import * as THREE from 'three'
import gsap from 'gsap'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
export const touch = matchMedia('(pointer: coarse)').matches

const FOV = 28

// Lens pass: vignette, a breath of grain, and a tint that heats up with rage.
const LensShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRage: { value: 0 }, uWash: { value: 0 }, uHit: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uRage,uWash,uHit; uniform vec2 uPx; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453); }
    void main(){
      vec2 c=vUv-.5; float r=dot(c,c);
      vec2 o=c*r*uHit*.03;
      vec3 col=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
      // Light sharpening, so edges and lettering stay crisp after anti-aliasing.
      vec3 b=(texture2D(tDiffuse,vUv+vec2(uPx.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(uPx.x,0.)).rgb+texture2D(tDiffuse,vUv+vec2(0.,uPx.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,uPx.y)).rgb)*.25;
      col=clamp(col+clamp((col-b)*.55,-.12,.12),0.,1.);
      col*=1.-r*(.2+uRage*.4);
      col=mix(col,col*vec3(1.12,.82,.78),uRage*r*1.6);
      col+=(h(vUv*900.)-.5)*.008;
      float l=dot(col,vec3(.3,.6,.1));
      col=mix(col,mix(vec3(l),vec3(1.),.55),uWash);
      gl_FragColor=vec4(col,1.);
    }`,
}

export class Stage {
  constructor(canvas) {
    this.low = touch || (navigator.hardwareConcurrency || 8) <= 4
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.info.autoReset = false

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#a30f1d')
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80)

    this.key = new THREE.DirectionalLight('#fff1dc', 3)
    this.key.castShadow = true
    const s = this.key.shadow
    s.mapSize.setScalar(this.low ? 1024 : 2048)
    Object.assign(s.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 34 })
    s.bias = -0.0004
    s.normalBias = 0.03
    s.radius = 5
    this.rim = new THREE.DirectionalLight('#ffffff', 0.8)
    this.fill = new THREE.HemisphereLight('#ffffff', '#884433', 0.5)
    this.scene.add(this.key, this.key.target, this.rim, this.rim.target, this.fill)

    // Camera state: everything tweens these numbers, never the camera directly.
    this.view = { x: 0, y: 1.6, z: 0, w: 5, h: 5.2, pitch: 0.09, yaw: 0, zoom: 1, px: 1, roll: 0 }
    this.light = { key: 3, env: 0.55, fill: 0.5, rim: 0.8, exposure: 1, bloom: 0.16 }
    this.pointer = new THREE.Vector2()
    this.smooth = new THREE.Vector2()
    this.trauma = 0
    this.rage = 0
    this.time = 0
    this.tickers = new Set()
    this.dpr = Math.min(devicePixelRatio || 1, 2)
    this.minDpr = Math.min(this.dpr, touch ? 1.5 : 1.4)

    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })
    this.composer = new EffectComposer(this.renderer, rt)
    this.renderPass = new RenderPass(this.scene, this.camera)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.6, 1.25)
    this.lens = new ShaderPass(LensShader)
    this.composer.addPass(this.renderPass)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.composer.addPass(this.lens)

    addEventListener('resize', () => this.resize())
    addEventListener('pointermove', (e) => this.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), { passive: true })
    this.resize()
  }

  async loadEnv(url) {
    const hdr = await new HDRLoader().loadAsync(url)
    hdr.mapping = THREE.EquirectangularReflectionMapping
    const pm = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pm.fromEquirectangular(hdr).texture
    hdr.dispose()
    pm.dispose()
  }

  resize() {
    const w = innerWidth, h = innerHeight
    this.aspect = w / h
    this.portrait = this.aspect < 0.85
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(w, h, false)
    this.composer.setPixelRatio(this.dpr)
    this.composer.setSize(w, h)
    this.lens.uniforms.uPx.value.set(1 / (w * this.dpr), 1 / (h * this.dpr))
    this.camera.aspect = this.aspect
    this.camera.updateProjectionMatrix()
  }

  // Distance that keeps a w x h rectangle in view whatever the screen shape.
  distance(w, h) {
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    return Math.max(h / 2 / t, w / 2 / (t * this.aspect))
  }

  shake(v) { this.trauma = Math.min(1, this.trauma + (reduced ? v * 0.2 : v)) }

  frame(dt) {
    this.time += dt
    for (const f of [...this.tickers]) f(dt, this.time)
    this.smooth.lerp(this.pointer, 1 - Math.exp(-dt * 4))
    const v = this.view
    const d = this.distance(v.w, v.h) / v.zoom
    const yaw = v.yaw + this.smooth.x * 0.05 * v.px
    const pitch = v.pitch - this.smooth.y * 0.03 * v.px
    const c = this.camera
    c.position.set(v.x + Math.sin(yaw) * Math.cos(pitch) * d, v.y + Math.sin(pitch) * d, v.z + Math.cos(yaw) * Math.cos(pitch) * d)
    c.lookAt(v.x, v.y, v.z)
    c.rotateZ(v.roll)
    this.trauma = Math.max(0, this.trauma - dt * 1.6)
    if (this.trauma > 0) {
      const k = this.trauma ** 2, t = this.time * 38
      c.position.x += Math.sin(t * 1.1) * k * 0.16
      c.position.y += Math.sin(t * 1.37 + 2) * k * 0.16
      c.rotateZ(Math.sin(t * 0.9 + 4) * k * 0.012)
    }
    const L = this.light
    this.key.intensity = L.key
    this.rim.intensity = L.rim
    this.fill.intensity = L.fill
    this.scene.environmentIntensity = L.env
    this.renderer.toneMappingExposure = L.exposure
    this.bloom.strength = L.bloom
    this.lens.uniforms.uTime.value = this.time % 10
    this.lens.uniforms.uRage.value += (this.rage - this.lens.uniforms.uRage.value) * Math.min(1, dt * 5)
    this.lens.uniforms.uHit.value = this.trauma > 0.25 ? this.trauma : 0 // colour split only on a big hit
    this.renderer.info.reset()
    this.composer.render(dt)
  }

  aimLight(y) {
    this.key.position.set(-5, y + 11, 9)
    this.key.target.position.set(0, y + 0.8, 0)
    this.rim.position.set(6, y + 6, -4)
    this.rim.target.position.set(0, y + 1, 0)
  }

  // Projects a world point to CSS pixels.
  project(p, out = {}) {
    const q = p.clone().project(this.camera)
    out.x = (q.x * 0.5 + 0.5) * innerWidth
    out.y = (-q.y * 0.5 + 0.5) * innerHeight
    return out
  }

  start() {
    let last = performance.now(), slow = 0, n = 0, bad = 0
    this.renderer.setAnimationLoop((now) => {
      const raw = (now - last) / 1000
      last = now
      // Drop resolution if the machine can't hold the frame rate.
      if (document.visibilityState === 'visible' && raw < 0.1 && this.time > 3) { // hitches from loading a room don't count
        n++; slow += raw
        if (n === 90) {
          const avg = slow / n
          bad = avg > 1 / 40 ? bad + 1 : 0
          if (bad >= 2 && this.dpr > this.minDpr) { bad = 0; this.dpr = Math.max(this.minDpr, this.dpr * 0.88); this.resize() }
          n = 0; slow = 0
        }
      }
      this.frame(Math.min(raw, 1 / 20))
    })
  }
}

export { gsap }
