import * as THREE from 'three'
import gsap from 'gsap'
import { part, prop, geometry, toy, mat, mesh, box, shadowed, label } from './assets.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)

/* The star of the show: a real, pressable, thoroughly uncooperative button. */
export function makeButton() {
  const root = new THREE.Group(), body = new THREE.Group()
  root.add(body)
  const W = 1.9, H = 0.6, D = 0.34
  const shellMat = mat('#f4f1ea', 0.38, { clearcoat: 0.6, clearcoatRoughness: 0.25 })
  const shell = mesh(new RoundedBoxGeometry(W, H, D, 10, 0.17), shellMat)
  shell.scale.set(1, 1, 1)
  body.add(shell)
  const text = label('Open your card', { w: 1536, h: 384, font: '400 192px Caprasimo', color: '#a30f1d' })
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.92, W * 0.23), new THREE.MeshStandardMaterial({ map: text, transparent: true, roughness: 0.6 }))
  face.position.z = D / 2 + 0.004
  body.add(face)

  // Eyes and legs stay hidden until the button realises it has been clicked.
  const eyes = new THREE.Group()
  const white = mat('#ffffff', 0.2, { clearcoat: 1 }), black = mat('#16100f', 0.15, { clearcoat: 1 })
  const pupils = []
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.13, 24, 18), white)
    e.position.set(s * 0.17, H / 2 + 0.05, 0.05)
    const p = mesh(new THREE.SphereGeometry(0.062, 18, 14), black)
    p.position.set(0, 0, 0.088)
    e.add(p)
    pupils.push(p)
    eyes.add(e)
  }
  body.add(eyes)
  const legs = []
  for (const s of [-1, 1]) {
    const leg = new THREE.Group()
    leg.position.set(s * 0.42, -H / 2 + 0.05, 0)
    const l = mesh(new THREE.CapsuleGeometry(0.04, 0.2, 4, 10), black)
    l.position.y = -0.13
    const f = mesh(new THREE.SphereGeometry(0.1, 18, 12), mat('#a30f1d', 0.3, { clearcoat: 1 }))
    f.scale.set(0.9, 0.55, 1.3)
    f.position.set(0, -0.29, 0.05)
    leg.add(l, f)
    legs.push(leg)
    body.add(leg)
  }
  const stand = H / 2 + 0.31
  const self = {
    root, body, shell, face, eyes, legs, text, shellMat, stand, alive: false, look: V(0, 0, 5), walking: 0,
    setText(t, color = '#a30f1d') { text.draw(t, color) },
    wake(on = true, d = 0.3) {
      self.alive = on
      const s = on ? 1 : 0.001
      gsap.to(eyes.scale, { x: s, y: s, z: s, duration: d, ease: on ? 'back.out(3)' : 'power2.in' })
      for (const l of legs) gsap.to(l.scale, { x: s, y: s, z: s, duration: d, ease: on ? 'back.out(2)' : 'power2.in' })
    },
    hop(to, { height = 0.9, dur = 0.5, spin = 0, onLand } = {}) {
      const p = root.position, from = p.clone(), o = { t: 0 }
      gsap.killTweensOf(body.scale)
      const tl = gsap.timeline()
      tl.to(body.scale, { x: 1.14, y: 0.76, z: 1.1, duration: 0.09, ease: 'power2.out' })
        .to(body.scale, { x: 0.9, y: 1.18, z: 0.95, duration: 0.1 })
        .to(o, {
          t: 1, duration: dur, ease: 'none',
          onUpdate: () => {
            p.lerpVectors(from, to, o.t)
            p.y += Math.sin(o.t * Math.PI) * height
            body.rotation.z = -spin * o.t * Math.PI * 2
          },
        }, '<')
        .add(() => { body.rotation.z = 0; onLand?.() })
        .to(body.scale, { x: 1.18, y: 0.72, z: 1.12, duration: 0.07 })
        .to(body.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'elastic.out(1.1,0.4)' })
      return tl
    },
    press() {
      gsap.timeline().to(body.scale, { z: 0.5, x: 1.05, y: 1.05, duration: 0.07 }).to(body.scale, { x: 1, y: 1, z: 1, duration: 0.4, ease: 'elastic.out(1.2,0.4)' })
    },
    update(dt, t, camera, pointer) {
      if (!self.alive) return
      for (const p of pupils) p.position.set(pointer.x * 0.035, pointer.y * 0.035, 0.088)
      const blink = (t % 3.4) < 0.12 ? 0.1 : 1
      for (const e of eyes.children) e.scale.y += (blink - e.scale.y) * Math.min(1, dt * 40)
      legs.forEach((l, i) => { l.rotation.x = self.walking ? Math.sin(t * 22 + i * Math.PI) * 0.8 * self.walking : l.rotation.x * 0.85 })
      if (self.walking) body.position.y = Math.abs(Math.sin(t * 22)) * 0.06 * self.walking
      else body.position.y *= 0.8
    },
  }
  self.eyes.scale.setScalar(0.001)
  legs.forEach((l) => l.scale.setScalar(0.001))
  root.traverse((o) => { o.userData.button = true })
  return self
}

/* Santa's body is one piece, so his arms are skinned here by distance from the spine. */
export function makeSanta() {
  const root = new THREE.Group()
  const g = geometry('santa_body').clone(), p = g.attributes.position
  const idx = new Uint16Array(p.count * 4), w = new Float32Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    const a = THREE.MathUtils.smoothstep(Math.abs(x), 0.36, 0.5) * THREE.MathUtils.smoothstep(y, 0.42, 0.58)
    idx.set([0, x > 0 ? 1 : 2, 0, 0], i * 4)
    w.set([1 - a, a, 0, 0], i * 4)
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4))
  g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4))
  const spine = new THREE.Bone(), armL = new THREE.Bone(), armR = new THREE.Bone()
  armL.position.set(0.38, 0.98, 0)
  armR.position.set(-0.38, 0.98, 0)
  spine.add(armL, armR)
  const body = new THREE.SkinnedMesh(g, toy)
  body.add(spine)
  body.updateMatrixWorld(true)
  body.bind(new THREE.Skeleton([spine, armL, armR]))
  body.frustumCulled = false
  const head = part('santa_head', 0, 0.98, 0)
  const browL = part('santa_browL', 0.17, 1.39, 0.25), browR = part('santa_browR', -0.06, 1.375, 0.25)
  const eyes = part('santa_eyes', 0.057, 1.29, 0.28)
  for (const b of [browL, browR, eyes]) { b.position.y -= 0.98; head.add(b) }
  root.add(body, head, part('santa_bootL'), part('santa_bootR'))
  shadowed(root)
  return {
    root, body, head, armL, armR, browL, browR, eyes, spine,
    angry(k = 1) {
      gsap.to(browL.rotation, { z: 0.55 * k, duration: 0.2 })
      gsap.to(browR.rotation, { z: -0.55 * k, duration: 0.2 })
      gsap.to(browL.position, { y: 0.41 - 0.035 * k, duration: 0.2 })
      gsap.to(browR.position, { y: 0.395 - 0.035 * k, duration: 0.2 })
    },
  }
}

export function makeDeer(withGlasses = true) {
  const root = new THREE.Group(), head = part('deer_head', 0, 0.95, 0.1)
  root.add(part('deer_body'), head)
  let glasses = null
  if (withGlasses) {
    glasses = new THREE.Group()
    const m = mat('#17130f', 0.25, { clearcoat: 1 })
    const lens = new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: 0.05, transparent: true, opacity: 0.28 })
    for (const s of [-1, 1]) {
      const r = mesh(new THREE.TorusGeometry(0.105, 0.02, 12, 36), m), l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 28), lens)
      r.position.x = l.position.x = s * 0.145
      r.rotation.y = l.rotation.y = s * 0.22
      glasses.add(r, l)
      const arm = mesh(new THREE.CapsuleGeometry(0.014, 0.28, 3, 8), m)
      arm.position.set(s * 0.27, 0.03, -0.14)
      arm.rotation.x = Math.PI / 2
      glasses.add(arm)
    }
    const bridge = mesh(new THREE.CapsuleGeometry(0.016, 0.06, 3, 8), m)
    bridge.rotation.z = Math.PI / 2
    glasses.add(bridge)
    glasses.position.set(0, 0.2, 0.43)
    head.add(glasses)
  }
  return { root, head, glasses }
}

export function makeSnowman() {
  const root = new THREE.Group()
  const hat = part('snowman_hat', 0, 1.24, 0), head = part('snowman_head', 0, 1.0, 0), scarf = part('snowman_scarf', 0, 0.9, 0)
  const armL = part('snowman_armL', 0.32, 0.8, 0), armR = part('snowman_armR', -0.32, 0.8, 0), body = part('snowman_body')
  root.add(body, head, hat, scarf, armL, armR)
  return { root, hat, head, scarf, armL, armR, body }
}

export function makeElf() {
  const root = new THREE.Group(), head = part('elf_head', 0, 0.64, 0), body = part('elf_body')
  root.add(body, head)
  return { root, head, body }
}

export function makeGift(kind = 'A') {
  const root = new THREE.Group(), base = part(`gift${kind}_base`)
  const h = kind === 'A' ? 0.33 : 0.21
  const lid = part(`gift${kind}_lid`, 0, h, -0.22)
  root.add(base, lid)
  return { root, base, lid }
}

/* Santa's computer desk, used only for the ending. */
export function makeDesk(screenTexture) {
  const root = new THREE.Group()
  const wood = mat('#6b3a1e', 0.55, { clearcoat: 0.3, clearcoatRoughness: 0.4 }), dark = mat('#4b2612', 0.6)
  const top = box(7.2, 0.22, 2.9, 0.09, wood)
  top.position.set(0, -0.11, 0)
  root.add(top)
  for (const x of [-3.1, 3.1]) {
    const l = box(0.6, 2.6, 2.3, 0.06, dark)
    l.position.set(x, -1.5, 0)
    root.add(l)
  }
  const plastic = mat('#e9e2d0', 0.5, { clearcoat: 0.25 }), key = mat('#f7f3e8', 0.45), grey = mat('#cfc7b3', 0.5)
  // Monitor. Its picture is a live render of the website you were just using.
  const mon = new THREE.Group()
  const SW = 3.2, SH = 2
  const shell = box(SW + 0.44, SH + 0.56, 0.5, 0.13, plastic)
  shell.position.set(0, SH / 2 + 0.52, -0.02)
  const back = box(SW * 0.72, SH * 0.8, 0.7, 0.2, plastic)
  back.position.set(0, SH / 2 + 0.5, -0.5)
  const neck = box(0.7, 0.4, 0.4, 0.08, grey)
  neck.position.set(0, 0.18, -0.25)
  const foot = box(1.7, 0.1, 1, 0.05, plastic)
  foot.position.set(0, 0.05, -0.1)
  const bezel = box(SW + 0.12, SH + 0.12, 0.05, 0.05, mat('#16130f', 0.4))
  bezel.position.set(0, SH / 2 + 0.6, 0.225)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false }))
  screen.position.set(0, SH / 2 + 0.6, 0.256)
  const led = mesh(new THREE.SphereGeometry(0.028, 12, 10), new THREE.MeshBasicMaterial({ color: '#49ff7c' }))
  led.position.set(SW / 2 + 0.02, 0.42, 0.235)
  mon.add(shell, back, neck, foot, bezel, screen, led)
  mon.position.set(-0.35, 0, -0.55)
  root.add(mon)
  // Keyboard and mouse.
  const kb = new THREE.Group()
  const plate = box(1.9, 0.09, 0.66, 0.04, plastic)
  plate.position.y = 0.05
  kb.add(plate)
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(0.1, 0.06, 0.1, 2, 0.018), key, 60)
  const m4 = new THREE.Matrix4()
  for (let i = 0; i < 60; i++) keys.setMatrixAt(i, m4.makeTranslation(-0.84 + (i % 15) * 0.12, 0.115, -0.2 + Math.floor(i / 15) * 0.125))
  keys.castShadow = keys.receiveShadow = true
  kb.add(keys)
  kb.position.set(-0.55, 0, 0.72)
  root.add(kb)
  const mouse = new THREE.Group()
  const mb = mesh(new THREE.SphereGeometry(0.2, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), plastic)
  mb.scale.set(0.78, 0.62, 1.15)
  const slit = box(0.012, 0.012, 0.18, 0.005, grey)
  slit.position.set(0, 0.115, 0.1)
  mouse.add(mb, slit)
  mouse.position.set(1.05, 0, 0.75)
  root.add(mouse)
  return { root, mon, screen, mouse, kb, SW, SH, led }
}

export { prop }
