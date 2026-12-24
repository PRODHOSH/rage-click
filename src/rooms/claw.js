import * as THREE from 'three'
import gsap from 'gsap'
import { wait, burst, rand, makeSnow } from '../common.js'
import { mat, mesh, prop, box, sign } from '../assets.js'
import { say, fail, tricked } from '../ui.js'
import { sound } from '../audio.js'

/* A keyboard, except it is a claw machine. It only drops the letters you need. */
const tall = innerWidth / innerHeight < 0.85
const USEFUL = 'AESNRIM', DEL = '⌫'
const ROWS = [['A', 'Q', 'E', 'X', 'S', 'Z', 'N'], ['J', 'R', 'K', 'I', DEL, 'M', 'V']]
const PAINT = ['#c8283a', '#1f7a4d', '#e0a11b', '#2f62b8', '#b8452f', '#6a3fa0', '#178a8a']
const RAIL = 3.72, REST = 0.5, CHUTE = 2.02

export default {
  color: '#1e2f73', ink: '#eef3ff', hole: { x: 0, z: 2.7, r: 1.1 }, cake: ['#ffffff', '#2d4397', '#a5cfe8', '#2d4397', '#a30f1d'],
  light: { key: 2.5, env: 0.42, fill: 0.7, rim: 1.1, exposure: 1.05, bloom: 0.26 },
  view: { pw: 5.7, y: 2.5, w: 5.4, h: 6.1, pitch: 0.08 },
  land: tall ? [-1.3, 3.5] : [-3.85, 0.3],
  build(r) {
    const g = r.shell.group, red = mat('#b3121f', 0.35, { clearcoat: 0.8 }), gold = mat('#e7b549', 0.25, { metalness: 1 }), steel = mat('#dfe6f2', 0.18, { metalness: 1 }), deep = mat('#16245c', 0.8)
    const add = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o }
    add(box(5.3, 0.36, 2.1, 0.08, red), 0, 0.18, -0.1)
    add(box(5.1, 3.7, 0.12, 0.04, deep), 0, 2.1, -1.08)
    add(box(3.95, 0.34, 0.7, 0.05, deep), -0.45, 0.5, -0.5) // the back row stands on a step
    for (const x of [-2.55, 2.55]) for (const z of [0.85, -1]) { add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 3.75, 20), z > 0 ? gold : red), x, 2.1, z) }
    add(box(5.45, 0.42, 2.2, 0.12, red), 0, 4.1, -0.1)
    const rail = add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 16), steel), 0, RAIL + 0.06, 0); rail.rotation.z = Math.PI / 2
    r.bulbs = Array.from({ length: 19 }, (_, i) => { const m = new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb21e', emissiveIntensity: 1, roughness: 0.3 }); add(mesh(new THREE.SphereGeometry(0.07, 14, 10), m), -2.52 + i * 0.28, 4.1, 1.02); return m })
    // The chute: a box in front, so letters vanish behind it.
    add(box(0.92, 0.86, 0.1, 0.04, gold), CHUTE, 0.78, 0.72); add(box(0.1, 0.86, 0.9, 0.04, gold), CHUTE - 0.46, 0.78, 0.3)
    const tag = sign('Name', 0.8, 0.5, { w: 512, h: 320, font: '400 190px Caprasimo', color: '#3a0a0e' }); add(tag, CHUTE, 0.8, 0.775)
    r.out = sign('_ _ _', 4.2, 1.15, { font: '400 250px Caprasimo', color: '#ffe3a1' }); r.out.material = new THREE.MeshBasicMaterial({ map: r.out.text, transparent: true, toneMapped: false }); add(r.out, -0.1, 2.2, -1.0)
    r.blocks = ROWS.flatMap((row, z) => row.map((letter, i) => {
      const m = new THREE.Group(), n = i + z * 7
      m.add(box(0.5, 0.5, 0.5, 0.07, mat(PAINT[n % PAINT.length], 0.45, { clearcoat: 0.5 })))
      const face = sign(letter, 0.46, 0.46, { w: 256, h: 256, font: `400 ${letter === DEL ? 150 : 200}px Caprasimo`, color: '#fff6e6' }); face.position.z = 0.253; m.add(face)
      const b = { m, letter, home: new THREE.Vector3(-2.05 + i * 0.54 + z * 0.12, z ? 0.92 : 0.61, z ? -0.42 : 0.28), tilt: rand(-0.09, 0.09) }
      m.position.copy(b.home); m.rotation.set(-0.08, 0, b.tilt); g.add(m); return b
    }))
    // The claw
    const c = (r.claw = { x: 0, L: REST, grip: 0, ang: 0, w: 0, hold: null })
    c.root = new THREE.Group(); c.root.position.set(0, RAIL, 0); g.add(c.root)
    c.root.add(box(0.42, 0.2, 0.42, 0.05, gold)); c.swing = new THREE.Group(); c.root.add(c.swing)
    c.cable = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 10).translate(0, -0.5, 0), steel); c.swing.add(c.cable)
    c.head = new THREE.Group(); c.swing.add(c.head)
    c.head.add(mesh(new THREE.SphereGeometry(0.17, 28, 20), red)); const cap = mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.16, 24), gold); cap.position.y = 0.16; c.head.add(cap)
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0.08], [0, -0.1, 0.33], [0, -0.38, 0.4], [0, -0.62, 0.22]].map((p) => new THREE.Vector3(...p))), prong = new THREE.TubeGeometry(curve, 24, 0.038, 10)
    c.prongs = [0.25, 0.75, 1.25, 1.75].map((a) => { const y = new THREE.Group(), p = new THREE.Group(); y.rotation.y = a * Math.PI; p.add(mesh(prong, steel)); y.add(p); c.head.add(y); return p })
    for (const [x, z, s] of [[-4.6, -1.6, 1.15], [4.5, -1.5, 1.25], [-6.2, -2.4, 1]]) { const t = prop('tree', s); t.position.set(x, 0, z); g.add(t) }
    const cane = prop('cane', 1.5); cane.position.set(3.3, 0, 0.7); g.add(cane)
    r.snow = makeSnow(220, [14, 8, 6], 0.028, '#c9d6ff'); r.snow.position.z = -1.5; g.add(r.snow)
    r.pose = (dt) => {
      c.root.position.x = c.x; c.swing.rotation.z = c.ang; c.cable.scale.y = c.L; c.head.position.y = -c.L
      for (const p of c.prongs) p.rotation.x = -0.42 * (1 - c.grip)
      if (c.hold) { const s = Math.sin(c.ang) * (c.L + 0.42), y = Math.cos(c.ang) * (c.L + 0.42); c.hold.m.position.set(c.x + s, RAIL - y, c.root.position.z); c.hold.m.rotation.z = c.ang * 1.6 }
    }
    r.pose(0)
    r.tick = (dt, t) => { r.snow.update(dt, t); r.bulbs.forEach((m, i) => (m.emissiveIntensity = (Math.floor(t * 5) + i) % 3 ? 0.5 : 3)); r.live?.(dt, t); r.pose(dt) }
  },
  async run(r, ctx) {
    const b = ctx.button, c = r.claw, st = ctx.stage, g = r.shell.group
    say('Type your name', ctx.touch ? 'Tap to drop the claw.' : 'Click to drop the claw.')
    b.setText('Weak claw')
    let busy = false, over = false, name = '', slips = 0, aim = 0, last = 0, res
    const solved = new Promise((q) => (res = q)), L = {}, R = {}, V = new THREE.Vector3()
    const toX = (sx) => { st.project(V.set(-2, r.y + 2, 0), L); st.project(V.set(2, r.y + 2, 0), R); return THREE.MathUtils.clamp(-2 + (4 * (sx - L.x)) / (R.x - L.x), -2.1, 1.35) }
    const show = () => r.out.text.draw((name + '___').slice(0, 3).split('').join(' '))
    r.live = (dt, t) => {
      if (!busy && !over) { aim = ctx.moved || ctx.mouse.x > 0 ? toX(ctx.mouse.x) : Math.sin(t * 0.8) * 1.5; c.x += (aim - c.x) * (1 - Math.exp(-dt * 5)) }
      const v = (c.x - last) / Math.max(dt, 0.001); last = c.x // it swings behind you, so you are never quite where you aimed
      c.w += (-c.ang * 42 - c.w * 2.1 - v * 1.6) * Math.min(dt, 0.033) ; c.ang = THREE.MathUtils.clamp(c.ang + c.w * Math.min(dt, 0.033), -0.5, 0.5)
      for (const q of r.blocks) if (!q.busy) { const near = !busy && Math.abs(q.home.x - c.x) < 0.27; q.m.position.y += (q.home.y + (near ? 0.05 : 0) - q.m.position.y) * Math.min(1, dt * 12) }
    }
    const home = (q) => {
      q.busy = true; gsap.to(q.m.position, { x: q.home.x, z: q.home.z, duration: 0.45, ease: 'none' }); gsap.to(q.m.rotation, { z: q.tilt + Math.PI * 2 * Math.sign(rand(-1, 1)), duration: 0.6 })
      gsap.to(q.m.position, { y: q.home.y, duration: 0.7, ease: 'bounce.out', onComplete: () => { q.m.rotation.z = q.tilt; q.busy = false } }); gsap.delayedCall(0.25, () => { sound.thud(); st.shake(0.2) })
    }
    const drop = async (sx) => {
      if (busy || over) return
      busy = true; ctx.point(null); sound.click()
      if (sx != null) aim = toX(sx)
      await gsap.to(c, { x: aim, duration: Math.min(0.5, Math.abs(aim - c.x) * 0.4 + 0.05) })
      const q = r.blocks.filter((o) => !o.gone && !o.busy).map((o) => [Math.abs(o.home.x - c.x) + (o.home.z > 0 ? 0 : 0.03), o]).sort((a, z) => a[0] - z[0])[0]
      const it = q && q[0] < 0.42 ? q[1] : null
      sound.fall()
      gsap.to(c.root.position, { z: it ? it.home.z : 0, duration: 0.4 })
      await gsap.to(c, { L: RAIL - (it ? it.home.y + 0.42 : 1.05), duration: 0.55, ease: 'power2.in' })
      await gsap.to(c, { grip: 1, duration: 0.14 }); sound.pop()
      if (!it) { gsap.to(c, { L: REST, duration: 0.5 }); say('You caught nothing', 'Good grip, though.'); tricked(0.05); await wait(0.5); c.grip = 0; busy = false; return }
      it.busy = true; it.m.rotation.x = 0; c.hold = it
      const good = USEFUL.includes(it.letter)
      if (good && slips < 5) {
        await gsap.to(c, { L: REST + 0.95, duration: 0.65, ease: 'power1.out' })
        c.w += 3; await wait(0.22)
        c.hold = null; gsap.to(c, { grip: 0, duration: 0.1 }); home(it); slips++; tricked(0.1); sound.twang(); b.setText('Slippery')
        say(...[['It slipped', 'The claw is a little weak.'], [`It dropped the ${it.letter}`, 'You needed that one.'], ['It slipped again', 'It only drops the useful letters.'], ['Not that one either', 'Try a letter nobody wants.'], ['Slippery', 'Q is very easy to pick up.']][slips - 1])
        await gsap.to(c, { L: REST, duration: 0.35 }); gsap.to(c.root.position, { z: 0, duration: 0.3 }); busy = false
        return
      }
      await gsap.to(c, { L: REST + 0.1, duration: 0.6, ease: 'power1.inOut' }); b.setText('Perfect grip')
      gsap.to(c.root.position, { z: 0.22, duration: 0.6 })
      await gsap.to(c, { x: CHUTE, duration: 0.35 + (CHUTE - c.x) * 0.17, ease: 'power1.inOut' })
      await wait(0.12)
      c.hold = null; c.grip = 0; it.gone = true; gsap.to(it.m.position, { x: CHUTE, y: 0.3, z: 0.22, duration: 0.42, ease: 'power2.in', onComplete: () => (it.m.visible = false) })
      await wait(0.42); sound.thud(); st.shake(0.2)
      if (it.letter === DEL) { name = ''; tricked(0.15); sound.error(); say('That was backspace', 'Everything is deleted.') }
      else {
        const k = good ? 'QXZ'[name.length] : it.letter; name += k; tricked(0.06); sound.good()
        if (good) say(`Your ${it.letter} arrived as ${k}`, 'It got damaged on the way.')
        else say(`You typed ${k}`, ['It never drops that one.', 'Beautiful. One more.', 'What a lovely name.'][name.length - 1])
      }
      show(); burst(g, new THREE.Vector3(CHUTE, 1.3, 0.4), { n: 16, colors: ['#ffb21e', '#fff', '#ff4d43'], size: 0.04, speed: 2.4, up: 2, life: 0.9 })
      if (name.length >= 3) { over = true; await wait(1.25); res(); return }
      busy = false
    }
    ctx.onAny = (e) => drop(e.clientX || null)
    ctx.point(() => r.blocks[2].m.getWorldPosition(new THREE.Vector3()), { delay: 1 })
    ctx.skip(14, res)
    await solved
    over = true; ctx.onAny = null; ctx.typed = name || 'QXZ'
    b.setText(ctx.typed + '?')
    fail(`Hello, ${ctx.typed}`, 'That is your name now.')
    await wait(2.3)
    r.live = null
  },
}
