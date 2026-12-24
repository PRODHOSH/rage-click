import * as THREE from 'three'
import gsap from 'gsap'
import { wait, burst, rand, H } from '../common.js'
import { mat, mesh, prop, box, sign, shadowed } from '../assets.js'
import { say, fail, sub, stats, tricked } from '../ui.js'
import { sound } from '../audio.js'

const dough = () => mat('#c98a4b', 0.88, { sheen: 0.4, bumpScale: 2, bumpMap: crumb() })
let bump
function crumb() {
  if (bump) return bump
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 1500; i++) { const v = rand(70, 190); x.fillStyle = `rgba(${v},${v},${v},.5)`; x.beginPath(); x.arc(rand(0, 256), rand(0, 256), rand(1, 7), 0, 7); x.fill() }
  bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(0.6, 0.6)
  return bump
}
const chocolate = mat('#3a1c10', 0.35, { clearcoat: 0.5 })

// A cookie you can really bite: the outline is cut and the solid rebuilt after every mouthful.
function makeCookie(R = 0.82) {
  const root = new THREE.Group(), bites = [], m = dough()
  const body = mesh(new THREE.BufferGeometry(), m)
  root.add(body)
  const chips = Array.from({ length: 13 }, (_, i) => {
    const a = i * 2.4, d = Math.sqrt((i + 0.5) / 13) * R * 0.84
    const c = mesh(new THREE.DodecahedronGeometry(rand(0.06, 0.1), 1), chocolate)
    c.position.set(Math.cos(a) * d, Math.sin(a) * d, 0.17); c.scale.z = 0.6; c.userData = { a, d }
    root.add(c); return c
  })
  const edge = (a) => {
    let r = R * (1 + Math.sin(a * 5) * 0.012 + Math.sin(a * 9 + 1) * 0.01)
    for (const b of bites) {
      const dx = Math.cos(a) * b.x + Math.sin(a) * b.y, q = b.x * b.x + b.y * b.y - dx * dx, k = b.r * (1 + 0.07 * Math.abs(Math.sin(a * 34)))
      if (q < k * k && dx > 0) r = Math.min(r, Math.max(0.05, dx - Math.sqrt(k * k - q)))
    }
    return r
  }
  const rebuild = () => {
    const s = new THREE.Shape()
    for (let i = 0; i <= 150; i++) { const a = (i / 150) * Math.PI * 2, r = edge(a) - 0.06; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) }
    body.geometry.dispose()
    body.geometry = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 1 })
    body.geometry.translate(0, 0, -0.03)
    chips.forEach((c) => (c.visible = c.userData.d < edge(c.userData.a) - 0.05))
  }
  rebuild()
  return { root, bites, reset() { bites.length = 0; rebuild() }, bite(a) { bites.push({ x: Math.cos(a) * R * 0.98, y: Math.sin(a) * R * 0.98, r: R * 0.62 }); rebuild() } }
}

export function pill(text, color, ink, w = 1.7) {
  const g = new THREE.Group()
  const b = box(w, 0.5, 0.3, 0.14, mat(color, 0.4, { clearcoat: 0.5 }))
  const s = sign(text, w * 0.9, 0.36, { font: '400 165px Caprasimo', color: ink })
  s.position.z = 0.155
  g.add(b, s)
  g.press = () => gsap.timeline().to(g.scale, { z: 0.4, x: 1.05, duration: 0.06 }).to(g.scale, { x: 1, z: 1, duration: 0.35, ease: 'elastic.out(1.2,.4)' })
  return g
}

export default {
  color: '#ff9fb2', ink: '#560c1d', hole: { x: 0, z: 2.5, r: 1.15 }, cake: ['#fff6ea', '#a14a5e', '#ffd9df', '#a14a5e', '#0f4030'],
  light: { key: 3.3, env: 0.75, fill: 0.95, rim: 0.8, exposure: 1, bloom: 0.08 },
  view: { pw: 6.2, y: 1.95, w: 5.0, h: 5.5, pitch: 0.09 },
  land: [-1.75, 1.7],
  build(r) {
    const g = r.shell.group
    const plate = mesh(new THREE.LatheGeometry([[0, 0], [1.1, 0], [1.2, 0.1], [2.3, 0.26], [2.36, 0.31], [2.3, 0.33], [1.2, 0.17], [0, 0.15]].map((p) => new THREE.Vector2(...p)), 96), mat('#fdf6ee', 0.25, { clearcoat: 1 }))
    plate.position.set(0, 0, -0.75); plate.scale.set(1.05, 1, 0.72)
    g.add(plate)
    r.cookies = [[-1.42, 1.06, -0.75, 0.2, 0.08], [0.05, 1.12, -1.0, 0, -0.03], [1.46, 1.05, -0.7, -0.22, -0.1]].map(([x, y, z, ry, rz]) => {
      const c = makeCookie(); c.root.position.set(x, y, z); c.root.rotation.set(-0.16, ry, rz); g.add(c.root); c.home = c.root.position.clone(); return c
    })
    r.accept = pill('Accept all', '#1f6b4c', '#fff6e6'); r.accept.position.set(0.55, 0.26, 1.5); r.accept.rotation.x = -0.1
    r.reject = pill('Reject all', '#fdf6ee', '#8a5a63', 1.5); r.reject.position.set(2.2, 0.26, 1.35); r.reject.rotation.set(-0.1, -0.12, 0)
    g.add(r.accept, r.reject)
    r.ginger = prop('ginger', 1.25); r.ginger.position.set(3.25, 0, -0.7); r.ginger.rotation.y = -0.45; g.add(r.ginger)
    const mug = new THREE.Group(), cer = mat('#c8283a', 0.3, { clearcoat: 0.8 })
    mug.add(mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.9, 48), cer))
    const h = mesh(new THREE.TorusGeometry(0.24, 0.065, 12, 32), cer); h.position.x = -0.48; mug.add(h)
    const milk = new THREE.Mesh(new THREE.CircleGeometry(0.38, 40).rotateX(-Math.PI / 2), mat('#fffaf0', 0.3)); milk.position.y = 0.455; mug.add(milk)
    mug.position.set(-3.2, 0.45, -0.7); g.add(mug)
    const cane = prop('cane', 1.1); cane.position.set(-3.1, 0.3, -0.75); cane.rotation.z = -0.25; g.add(cane)
    r.tick = (dt, t) => { r.live?.(); r.ginger.rotation.z = Math.sin(t * (r.fear ? 34 : 1.5)) * (r.fear ? 0.022 : 0.015) }
  },
  async run(r, ctx) {
    const g = r.shell.group, b = ctx.button
    say('This website uses cookies', 'Accept or reject?')
    b.setText('Reject them')
    ctx.point(r.accept)
    let ok, swaps = 0, moving = false, yanked = false
    const choice = new Promise((res) => (ok = res)), p = {}
    const swap = () => { // the two buttons trade places under your finger
      moving = true; swaps++; tricked(0.07); sound.whoosh()
      const A = r.accept.position, B = r.reject.position, ax = A.x, bx = B.x
      gsap.timeline({ onComplete: () => (moving = false) }).to(A, { x: bx, duration: 0.14, ease: 'power2.inOut' }, 0).to(B, { x: ax, duration: 0.14, ease: 'power2.inOut' }, 0).to(A, { z: '+=0.5', duration: 0.07, yoyo: true, repeat: 1 }, 0)
    }
    const accept = async (byItself) => {
      r.accept.press(); sound.click(); ctx.point(null)
      if (r.accepted) { tricked(0.1); ctx.rain(r); if (!byItself) say(...[['That was Accept all', 'Another 4,096 cookies are on the way.'], ['Accept all again', 'You must really like cookies.'], ['Still Accept all', 'Reject all is the other one. Was.']][r.again = ((r.again ?? -1) + 1) % 3]); return }
      r.accepted = true; moving = true; tricked(0.12)
      say('You accepted 4,096 cookies', 'They will be delivered now.')
      ctx.rain(r)
      await wait(2.3)
      if (r.chosen) return
      moving = false; swaps = 0
      say('That is too many cookies', 'Reject them.')
      ctx.point(r.accept, { delay: 4.5, now: true, label: 'This one' }) // the one time the hand lies
    }
    const last = () => {
      if (ctx.touch || yanked) return false
      yanked = moving = true
      ctx.yank(r.accept).then((did) => { moving = false; if (!did) return; accept(true); say('That was not you', 'Your mouse moved by itself. Try again.') })
      return true
    }
    const near = () => { ctx.stage.project(r.reject.getWorldPosition(new THREE.Vector3()), p); return Math.abs(ctx.mouse.x - p.x) < 105 && Math.abs(ctx.mouse.y - p.y) < 44 }
    r.live = () => { if (moving || r.chosen || ctx.touch || !ctx.moved || !near()) return; if (!r.accepted ? swaps < 4 : swaps < 3) swap(); else if (r.accepted) last() }
    ctx.click(r.accept, () => { if (!moving) accept() })
    ctx.click(r.reject, () => {
      if (moving) return
      if (!r.accepted) { swap(); if (ctx.touch || swaps > 4) gsap.delayedCall(0.2, () => accept()); return }
      if (ctx.touch && swaps < 2) { swap(); say('Too slow', 'They swapped. Reject them.'); return }
      r.reject.press(); sound.click(); r.chosen = true; ok('reject')
    })
    ctx.skip(15, () => ok('skip'))
    const how = await choice; r.live = null; ctx.point(null)
    if (how === 'skip') return
    ctx.unclick(r.accept); ctx.unclick(r.reject)
    say('To reject them, eat them', 'Click the big cookies.')
    gsap.to([r.accept.position, r.reject.position], { y: -0.8, duration: 0.4, ease: 'back.in(2)', stagger: 0.08, onComplete: () => { r.accept.visible = r.reject.visible = false } })
    let left = 3, restored = false
    const eaten = new Set(), aim = () => ctx.point([1, 2, 0].map((k) => r.cookies[k]).find((q) => !eaten.has(q))?.root, { delay: 0.3 })
    aim()
    const restore = () => { // one bite each this time, but still
      restored = true; left = 3; eaten.clear(); tricked(0.2); sound.error(); ctx.stage.shake(0.4)
      r.cookies.forEach((c, i) => { c.reset(); c.n = 1; gsap.killTweensOf(c.root.scale); gsap.fromTo(c.root.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.45, delay: i * 0.1, ease: 'back.out(2)', onStart: sound.pop }) })
      say('Cookies restored', 'From a backup. Click them all again.'); aim()
    }
    await new Promise((res) => {
      ctx.skip(14, res)
      r.cookies.forEach((c, ci) => {
        c.n = 0
        const seq = [0.7, 2.9]
        ctx.click(c.root, () => {
          if (c.n >= 2) return
          c.bite(seq[c.n++] + ci * 0.3)
          stats.bites++
          sound.bite()
          ctx.stage.shake(0.16)
          burst(g, c.root.position.clone().add(new THREE.Vector3(rand(-0.3, 0.3), 0.2, 0.3)), { n: 18, colors: ['#c98a4b', '#a86d35', '#3a1c10'], size: 0.04, speed: 2.4, life: 1.2 })
          gsap.fromTo(c.root.rotation, { z: rand(-0.12, 0.12) }, { z: 0, duration: 0.5, ease: 'elastic.out(1.3,.3)' })
          if (c.n === 2) {
            left--; eaten.add(c); left ? aim() : ctx.point(null)
            gsap.to(c.root.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.25, delay: 0.1, ease: 'back.in(2)' })
            r.fear = true
            sub(['All rejected. The gingerbread man saw everything.', 'One more. The gingerbread man is scared.', 'Two more to go.'][left])
            gsap.to(r.ginger.position, { x: '+=0.22', z: '-=0.3', duration: 0.3 })
            if (!left && restored) res()
            else if (!left) gsap.delayedCall(1.1, restore)
          }
        })
      })
    })
    await wait(0.8)
    ctx.rain(r); ctx.stage.shake(0.3)
    fail('Rejection rejected', 'You have accepted all cookies, forever.')
    await wait(2.6)
  },
}
