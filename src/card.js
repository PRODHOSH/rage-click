import * as THREE from 'three'
import gsap from 'gsap'
import { mat, mesh, prop, box, shadowed } from './assets.js'
import { rand, makeSnow, burst } from './common.js'

const W = 2.25, HT = 3
function coverMaps(img) {
  const w = 1152, h = 1536, c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })
  x.fillStyle = '#a30f1d'; x.fillRect(0, 0, w, h)
  if (img) { const k = Math.max(w / img.width, h / img.height); x.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k) }
  x.fillStyle = '#f2c14e'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.font = '400 196px Caprasimo'; x.fillText('Merry', w / 2, h * 0.225); x.font = '400 158px Caprasimo'; x.fillText('Christmas', w / 2, h * 0.345)
  // Anything gold in the artwork becomes actual metal foil, slightly raised.
  const d = x.getImageData(0, 0, w, h), a = d.data, s = new Uint8ClampedArray(a.length), b = new Uint8ClampedArray(a.length)
  for (let i = 0; i < a.length; i += 4) {
    const g = Math.max(0, Math.min(1, (a[i + 1] - 45) / 110))
    s[i] = 255; s[i + 1] = 215 - g * 135; s[i + 2] = g * 255; s[i + 3] = 255
    b[i] = b[i + 1] = b[i + 2] = g * 255; b[i + 3] = 255
    a[i] = 122 + g * 133; a[i + 1] = 8 + g * 212; a[i + 2] = 20 + g * 118
  }
  x.putImageData(d, 0, 0)
  const tex = (data) => { const k = document.createElement('canvas'); k.width = w; k.height = h; k.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0); const t = new THREE.CanvasTexture(k); t.anisotropy = 8; return t }
  const color = new THREE.CanvasTexture(c); color.colorSpace = THREE.SRGBColorSpace; color.anisotropy = 8
  return { color, surf: tex(s), bump: tex(b) }
}
export function pageTexture(name) {
  const w = 1152, h = 1536, c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d')
  x.fillStyle = '#fbf5e9'; x.fillRect(0, 0, w, h)
  x.strokeStyle = '#a30f1d'; x.lineWidth = 6; x.strokeRect(56, 56, w - 112, h - 112); x.lineWidth = 2; x.strokeRect(74, 74, w - 148, h - 148)
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#a30f1d'
  const put = (t, y, px) => { x.font = `400 ${px}px Caprasimo`; const m = x.measureText(t).width; if (m > w - 220) x.font = `400 ${(px * (w - 220)) / m}px Caprasimo`; x.fillText(t, w / 2, y) }
  put('Merry Christmas', 270, 138)
  if (name) put(name, 420, 96)
  x.fillStyle = '#23453a'
  const o = name ? 0 : -70
  put('May your year have', 620 + o, 72); put('fewer pop-ups,', 710 + o, 72); put('better buttons', 800 + o, 72); put('and nobody asking', 890 + o, 72); put('about cookies.', 980 + o, 72)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

let maps
export function makeCard(coverTex, name) {
  maps ??= coverMaps(coverTex?.image)
  const root = new THREE.Group(), paper = mat('#fbf5e9', 0.9), red = mat('#a30f1d', 0.8)
  const back = box(W, HT, 0.035, 0.015, red, 2)
  back.position.set(0, HT / 2, 0)
  const page = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.985, HT * 0.985), mat('#ffffff', 0.9, { map: pageTexture(name) }))
  page.position.set(0, HT / 2, 0.021); page.receiveShadow = true
  const hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, 0.03)
  const front = box(W, HT, 0.035, 0.015, red, 2); front.position.set(W / 2, HT / 2, 0.018)
  const art = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.985, HT * 0.985), new THREE.MeshPhysicalMaterial({ map: maps.color, roughnessMap: maps.surf, metalnessMap: maps.surf, roughness: 1, metalness: 1, bumpMap: maps.bump, bumpScale: 1.2, envMapIntensity: 2.6 }))
  art.position.set(W / 2, HT / 2, 0.0375); art.receiveShadow = true
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.985, HT * 0.985), paper)
  inner.rotation.y = Math.PI; inner.position.set(W / 2, HT / 2, -0.002); inner.receiveShadow = true
  hinge.add(front, art, inner)
  root.add(back, page, hinge)
  return { root, hinge, page, art, W, HT }
}

/* The red studio. Used for the first room and, identically, for the last one. */
export function dressCardRoom(shell, assets, name, opts = {}) {
  const g = shell.group
  const plinth = mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.34, 96), mat('#8d0b18', 0.7)); plinth.position.set(0, 0.17, -0.9)
  const lip = mesh(new THREE.TorusGeometry(2.25, 0.035, 12, 128).rotateX(Math.PI / 2), mat('#e7b549', 0.28, { metalness: 1 })); lip.position.set(0, 0.34, -0.9)
  g.add(plinth, lip)
  const card = makeCard(assets.cover, name)
  card.root.position.set(0, 0.34, -0.9); card.root.rotation.set(-0.06, 0, 0)
  card.hinge.rotation.y = -0.14
  g.add(card.root)
  const put = (n, s, x, y, z, ry = 0) => { const p = prop(n, s); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p }
  put('tree', 1.02, 3.55, 0, -1.7, 0.5)
  put('giftA_base', 1.5, -2.3, 0, 0.15, 0.4); put('giftA_lid', 1.5, -2.3, 0, 0.15, 0.4)
  put('giftB_base', 1.35, -3.15, 0, -0.5, -0.3); put('giftB_lid', 1.35, -3.15, 0, -0.5, -0.3)
  put('giftC', 1.7, -1.72, 0, 0.75, 0.9)
  put('sack', 1.25, -3.6, 0, -1.8, 0.5)
  put('baubles', 1.5, 2.35, 0, 0.35, -0.3)
  const cane = put('cane', 1.7, 2.15, 0, -0.35, -0.2); cane.rotation.z = -0.12
  put('snowman_body', 0.001, 0, -1, 0)
  const snow = makeSnow(opts.snow ?? 130, [13, 7.5, 5], 0.028)
  g.add(snow)
  return { card, snow }
}

export async function openCard(card, shell, stage) {
  const g = shell.group
  const tl = gsap.timeline()
  tl.to(card.hinge.rotation, { y: -2.62, duration: 1.9, ease: 'power3.inOut' }, 0)
    .to(card.root.position, { x: 0.95, z: -0.6, duration: 1.7, ease: 'power3.inOut' }, 0)
    .to(card.root.rotation, { x: 0, y: -0.1, duration: 1.7, ease: 'power3.inOut' }, 0)
    .to(stage.view, { x: 0.05, y: shell.y + 2.35, w: 5.2, h: 5.6, pitch: 0.07, duration: 2, ease: 'power3.inOut' }, 0)
  const pops = []
  const add = (n, s, x, z, ry, d, dy = 0.34) => { const p = prop(n, s); p.position.set(x, dy, z); p.rotation.y = ry; p.scale.setScalar(0.001); g.add(p); pops.push(p); tl.to(p.scale, { x: s, y: s, z: s, duration: 0.9, ease: 'elastic.out(1,0.55)' }, d) }
  add('tree', 0.62, -1.05, 0.05, 0.4, 1.15)
  add('ginger', 0.5, -1.72, 0.35, 0.3, 1.45); add('elf_body', 0.5, 1.5, 0.55, -0.35, 1.5); add('elf_head', 0.5, 1.5, 0.55, -0.35, 1.5)
  add('giftC', 1, -0.52, 0.62, 0.4, 1.6); add('giftA_base', 0.7, 0.05, 0.75, 0.3, 1.65); add('giftA_lid', 0.7, 0.05, 0.75, 0.3, 1.65); add('stocking', 0.9, 0.55, 0.85, -0.2, 1.7)
  tl.add(() => burst(g, new THREE.Vector3(-0.6, 2.2, 0.6), { n: 70, colors: ['#f2c14e', '#ffffff', '#2f7d4f', '#ff5b4f'], size: 0.035, speed: 4.2, up: 3.5, life: 3, g: 3.2 }), 1.5)
  await new Promise((r) => tl.eventCallback('onComplete', r))
}
