import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const base = import.meta.env.BASE_URL
const geo = {}
export let toy // the one material every toy shares

// The atlas is a 10 x 3 grid of colour ramps. This matching grid decides what each colour is
// made of: gold becomes metal, black becomes lacquer, everything else stays soft vinyl.
function surfaceMap() {
  const d = new Uint8Array(30 * 4)
  const metal = { 3: 1, 4: 1, 22: 1, 23: 1, 24: 1 }
  const gloss = { 0: 0.45, 1: 0.35, 5: 0.42, 8: 0.42, 12: 0.4 }
  for (let i = 0; i < 30; i++) d.set([255, 255 * (metal[i] ? 0.3 : gloss[i] ?? 0.62), metal[i] ? 235 : 0, 255], i * 4)
  const t = new THREE.DataTexture(d, 10, 3)
  t.magFilter = t.minFilter = THREE.NearestFilter
  t.needsUpdate = true
  return t
}

export async function loadAssets(onProgress) {
  const mgr = new THREE.LoadingManager()
  mgr.onProgress = (_, a, b) => onProgress?.(a / b)
  const tex = new THREE.TextureLoader(mgr)
  const [gltf, atlas, cover] = await Promise.all([
    new GLTFLoader(mgr).setMeshoptDecoder(MeshoptDecoder).loadAsync(base + 'models/toys.glb'),
    tex.loadAsync(base + 'models/atlas.png'),
    tex.loadAsync(base + 'art/cover.webp').catch(() => null),
  ])
  atlas.flipY = false
  atlas.colorSpace = THREE.SRGBColorSpace
  const surf = surfaceMap()
  toy = new THREE.MeshPhysicalMaterial({
    map: atlas, roughnessMap: surf, metalnessMap: surf, roughness: 1, metalness: 1,
    sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'),
  })
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return
    const g = new THREE.BufferGeometry()
    for (const k of ['position', 'normal', 'uv']) {
      const a = o.geometry.attributes[k], f = new Float32Array(a.count * a.itemSize)
      for (let i = 0; i < a.count; i++) for (let e = 0; e < a.itemSize; e++) f[i * a.itemSize + e] = a.getComponent(i, e)
      g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize))
    }
    g.setIndex(o.geometry.index)
    g.applyMatrix4(o.matrixWorld)
    geo[o.name] = g
  })
  return { cover }
}

export const geometry = (name) => geo[name]

export function shadowed(o, cast = true, receive = true) {
  o.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive } })
  return o
}

export function prop(name, scale = 1) {
  const m = new THREE.Mesh(geo[name] || geo[name + '_all'], toy)
  m.scale.setScalar(scale)
  m.userData.prop = name
  return shadowed(m)
}

// A part with its own pivot, so heads nod from the neck and lids flip from the rim.
export function part(name, px = 0, py = 0, pz = 0) {
  const pivot = new THREE.Group()
  pivot.position.set(px, py, pz)
  const m = new THREE.Mesh(geo[name], toy)
  m.position.set(-px, -py, -pz)
  pivot.add(m)
  pivot.mesh = m
  return shadowed(pivot)
}

export const mat = (color, rough = 0.6, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, ...extra })
export const glow = (color, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: true })
export const box = (w, h, d, r, m, seg = 4) => shadowed(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, r), m))
export const mesh = (g, m) => shadowed(new THREE.Mesh(g, m))

// Text drawn on a canvas and used as a texture.
export function label(text, { w = 1024, h = 256, font = '400 150px Caprasimo', color = '#fff', bg = null, align = 'center', line = 1.15, radius = 0, pad = 0 } = {}) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  t.draw = (txt, col = color, back = bg) => {
    const x = c.getContext('2d')
    x.clearRect(0, 0, w, h)
    if (back) { x.fillStyle = back; x.beginPath(); x.roundRect(0, 0, w, h, radius); x.fill() }
    x.fillStyle = col
    x.font = font
    x.textAlign = align
    x.textBaseline = 'middle'
    const rows = String(txt).split('\n'), size = parseFloat(font.match(/(\d+)px/)[1]) * line
    const widest = Math.max(...rows.map((s) => x.measureText(s).width)), fit = Math.min(1, (w - pad * 2 - 20) / widest)
    x.save()
    x.translate(align === 'left' ? pad : w / 2, h / 2)
    x.scale(fit, fit)
    rows.forEach((s, i) => x.fillText(s, 0, (i - (rows.length - 1) / 2) * size + size * 0.04))
    x.restore()
    t.needsUpdate = true
  }
  t.draw(text)
  return t
}
export function sign(text, w, h, opts = {}) {
  const map = label(text, { w: 1024, h: Math.round((1024 * h) / w), ...opts })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: !opts.bg || !!opts.radius, roughness: 0.75 }))
  m.receiveShadow = true
  m.text = map
  return m
}
