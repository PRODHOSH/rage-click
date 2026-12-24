import * as THREE from 'three'
import gsap from 'gsap'
import { wait, rand, pickOne } from '../common.js'
import { mat, mesh, prop, box, sign } from '../assets.js'
import { makeDeer } from '../actors.js'
import { say, fail, stats, tricked } from '../ui.js'
import { sound } from '../audio.js'

const C = 1.42
export default {
  color: '#f5ad1f', ink: '#3a1d02', hole: { x: 0, z: 2.6, r: 1.1 }, cake: ['#fff6ea', '#8a4b1c', '#ffe3a3', '#8a4b1c', '#3f9c7c'],
  light: { key: 3.3, env: 0.7, fill: 0.85, rim: 0.9, exposure: 1, bloom: 0.08 },
  view: { drop: -0.1, y: 3.05, w: 5.2, h: 7.7, pitch: 0.03 },
  land: [-1.5, 2.3],
  build(r) {
    const g = r.shell.group, wood = mat('#8c4a1f', 0.55, { clearcoat: 0.35 }), inside = [mat('#f6dfb0', 0.9), mat('#1f6b4c', 0.9), mat('#b8202f', 0.9)]
    const S = C * 3 + 0.12, cy = S / 2 + 0.12
    r.cells = []
    for (const x of [-S / 2 + 0.3, S / 2 - 0.3]) for (const z of [-0.4, 0.4]) { const l = mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.72, 16), wood); l.position.set(x, 0.38, z - 1.2); g.add(l) }
    const shelf = new THREE.Group(); shelf.position.set(0, 0.62, -1.2); g.add(shelf); r.shelf = shelf
    for (let i = 0; i <= 3; i++) {
      const v = box(0.12, S, 1.25, 0.04, wood); v.position.set(-S / 2 + 0.06 + i * C, cy, 0); shelf.add(v)
      const h = box(S, 0.12, 1.25, 0.04, wood); h.position.set(0, 0.18 + i * C, 0); shelf.add(h)
    }
    for (let i = 0; i < 9; i++) {
      const c = i % 3, w = Math.floor(i / 3), x = (c - 1) * C, y = 0.24 + (2 - w) * C
      const back = new THREE.Mesh(new THREE.PlaneGeometry(C, C), inside[(i * 2) % 3]); back.position.set(x, y + C / 2, -0.58); back.receiveShadow = true; shelf.add(back)
      const d = makeDeer(true); d.root.scale.setScalar(0.66); d.root.position.set(x, y, -0.08); d.root.rotation.y = rand(-0.18, 0.18); shelf.add(d.root)
      const ring = new THREE.Group(), rm = new THREE.MeshStandardMaterial({ color: '#2fbf71', emissive: '#2fbf71', emissiveIntensity: 0.7 })
      for (const [px, py, pw, ph] of [[0, C / 2, C, 0.07], [0, -C / 2, C, 0.07], [C / 2, 0, 0.07, C], [-C / 2, 0, 0.07, C]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.06), rm); q.position.set(px, py, 0); ring.add(q) }
      ring.position.set(x, y + C / 2 - 0.06, 0.64); ring.visible = false; shelf.add(ring)
      const hit = new THREE.Mesh(new THREE.BoxGeometry(C, C, 1.1), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(x, y + C / 2, 0); shelf.add(hit)
      r.cells.push({ d, ring, hit, on: false, phase: rand(0, 6), look: 0 })
    }
    for (const c of r.cells) { c.d.glasses.scale.setScalar(0.001); c.d.glasses.visible = false }
    for (const [x, z, s, k] of [[-3.5, -0.9, 1.3, 'A'], [3.35, -0.6, 1.5, 'B'], [3.9, -1.6, 1.6, 'A']]) for (const p of ['base', 'lid']) { const o = prop(`gift${k}_${p}`, s); o.position.set(x, 0, z); o.rotation.y = x; g.add(o) }
    const t = prop('tree', 1.05); t.position.set(-4.4, 0, -2.2); g.add(t)
    const st = prop('stocking', 2.2); st.position.set(3.7, 2.9, -4.05); g.add(st)
    r.tick = (dt, t) => { r.live?.(dt); r.cells.forEach((c, i) => {
      const p = r.ctx?.stage.smooth
      if (p) c.d.head.rotation.y += ((p.x * 0.45 - (i % 3 - 1) * 0.12) - c.d.head.rotation.y) * dt * 5
      c.d.head.rotation.z = Math.sin(t * 0.9 + c.phase) * 0.05
    }) }
  },
  async run(r, ctx) {
    r.ctx = ctx
    const b = ctx.button
    const wear = (c, on) => {
      c.on = on; const gl = c.d.glasses
      gl.visible = true
      gsap.killTweensOf(gl.scale); gsap.killTweensOf(gl.position)
      if (on) { gsap.fromTo(gl.position, { y: 0.75 }, { y: 0.2, duration: 0.35, ease: 'bounce.out' }); gsap.to(gl.scale, { x: 1.3, y: 1.3, z: 1.3, duration: 0.2 }) }
      else gsap.to(gl.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.15, onComplete: () => (gl.visible = false) })
    }
    say('Prove you are human', 'Find 4 reindeer wearing glasses.')
    b.setText('I am human')
    ;[1, 5, 6].forEach((i, k) => gsap.delayedCall(0.3 + k * 0.15, () => { wear(r.cells[i], true); sound.pop() }))
    const aim = () => ctx.point(() => { const c = r.cells.find((q) => q.on); return c && c.hit.getWorldPosition(new THREE.Vector3()) })
    aim()
    let got = 0, expired = false, busy = false, over = false, pass = 0, time = 0, res
    const solved = new Promise((q) => (res = q))
    const share = () => { const on = r.cells.filter((q) => q.on), free = r.cells.filter((q) => !q.on); if (!on.length) return; wear(pickOne(on), false); wear(pickOne(free), true); sound.hop() }
    // They pass the glasses around while you are aiming.
    r.live = (dt) => { if (busy || over) return; pass += dt; time += dt; if (time < 40 && pass > (expired ? 1.5 : 1.15)) { pass = 0; share() } }
    r.cells.forEach((c) => ctx.click(c.hit, async () => {
      if (busy || over) return
      busy = true; pass = 0; ctx.point(null)
      sound.click()
      gsap.timeline().to(c.d.root.scale, { y: 0.56, x: 0.72, duration: 0.07 }).to(c.d.root.scale, { x: 0.66, y: 0.66, duration: 0.5, ease: 'elastic.out(1.2,.35)' })
      if (c.on) {
        c.ring.visible = true; got++; sound.good()
        const free = r.cells.filter((q) => !q.on && q !== c); wear(c, false); wear(pickOne(free), true)
        say(`${got} of 4`, ['One more. And then two more.', 'Halfway human.', 'Find one more.', 'Human enough.'][got - 1])
      } else { stats.wrong++; tricked(0.05); sound.error(); say(null, 'He gave them away. Find another one.') }
      await wait(0.22)
      c.ring.visible = false
      if (got === 3 && !expired) {
        await wait(0.5)
        expired = true; got = 1; tricked(0.18); sound.error(); ctx.stage.shake(0.4)
        r.cells.forEach((q) => { q.ring.visible = true; gsap.delayedCall(0.5, () => (q.ring.visible = false)) })
        say('Verification expired', 'You have 1 of 4 again. Find 3 more.'); b.setText('So close')
        await wait(0.9)
      }
      if (got >= 4) {
        over = true
        say('Hey', 'Where did the glasses go?')
        r.cells.forEach((q) => q.on && wear(q, false))
        await wait(0.8)
        b.glasses ??= ctx.glassesFor(b)
        b.glasses.visible = true
        gsap.fromTo(b.glasses.position, { y: 2.2 }, { y: b.glassesY, duration: 0.6, ease: 'bounce.out' })
        sound.good(); b.setText('Moo')
        say('It was the button', 'Click it. It is a reindeer now.')
        ctx.point(b)
        ctx.onButton = () => { b.press(); sound.click(); res() }
        return
      }
      busy = false; aim()
    }))
    ctx.skip(14, res)
    await solved
    ctx.onButton = null; r.live = null
    b.setText('I am human')
    fail('Verification failed', 'The button is human. You are not.')
    await wait(2.1)
  },
}
