import * as THREE from 'three'
import gsap from 'gsap'
import { wait, burst } from '../common.js'
import { say, fail, stats, tricked } from '../ui.js'
import { sound } from '../audio.js'
import { dressCardRoom } from '../card.js'
import { makeButton } from '../actors.js'

export default {
  color: '#b01020', ink: '#fff3e2', hole: { x: 0, z: 2.1, r: 1.15 },
  light: { key: 3.1, env: 0.5, fill: 0.55, rim: 1, exposure: 1, bloom: 0.14 },
  view: { y: 2.1, w: 4.8, h: 5.9, pitch: 0.075 },
  build(r, ctx) { Object.assign(r, dressCardRoom(r.shell, ctx.assets, '')); r.tick = (dt, t) => r.snow.update(dt, t) },
  async run(r, ctx) {
    const { button: b, stage } = ctx, y = b.stand - 0.31
    say(ctx.name ? `${ctx.name}, you have a card` : 'You have a card', 'Open it.')
    const DODGES = 5, all = stage.portrait ? [[1.1, 1.5], [-1.1, 1.4], [0.9, 2.5], [-0.9, 2.4], [0, 1.2]] : [[2.3, 1.4], [-2.2, 1.3], [1.5, 2.4], [-1.6, 2.3], [3.2, 2.2], [0, 1.2]]
    const scr = {}, where = (s) => { stage.project(new THREE.Vector3(s[0], r.y + b.stand, s[1]), scr); return Math.hypot(ctx.mouse.x - scr.x, ctx.mouse.y - scr.y) }
    let last = null
    const pick = () => { const c = all.filter((s) => s !== last).sort((a, z) => where(z) - where(a)); return (last = c[Math.floor(Math.random() * 3)]) }
    let n = 0, busy = false, caught
    const got = new Promise((res) => (caught = res))
    // It multiplies. Whichever one you click was a fake, until only one is left.
    let set = [], ready = false
    const split = async () => {
      ctx.point(null)
      const gap = stage.portrait ? 1.42 : 2.3, k = stage.portrait ? 0.68 : 1
      for (let i = 0; i < 2; i++) { const f = makeButton(); f.wake(true, 0); f.root.position.copy(b.root.position); stage.scene.add(f.root); set.push(f) }
      set.push(b); r.fakes = set.slice(0, 2)
      set.forEach((q, i) => { gsap.to(q.root.scale, { x: k, y: k, z: k, duration: 0.2 }); q.hop(new THREE.Vector3([-gap, gap, 0][i], r.y + b.stand * k, 1.9), { height: 1.1, dur: 0.4 }) })
      set.forEach((q) => q.setText('')); gsap.delayedCall(0.36, () => set.forEach((q) => q.setText('Open your card')))
      sound.pop(); sound.hop()
      say('Now there are three', 'Click the real one.')
      r.fakes.forEach((f) => ctx.click(f.root, () => guess(f)))
      await wait(0.55); ready = true
    }
    const guess = async (q) => {
      if (!ready) return
      if (set.length === 1) return caught()
      ready = false
      if (q === b) { const o = set.find((f) => f !== b), t = b.root.position.clone(); b.root.position.copy(o.root.position); o.root.position.copy(t); q = o } // it was real a moment ago
      set = set.filter((f) => f !== q); ctx.unclick(q.root)
      burst(r.shell.group, q.root.position.clone().sub(new THREE.Vector3(0, r.y, 0)), { n: 34, colors: ['#f4f1ea', '#a30f1d'], size: 0.07, speed: 3.5, life: 1 })
      stage.scene.remove(q.root); sound.puff(); sound.error(); tricked(0.08); stage.shake(0.2)
      if (set.length > 1) {
        say('That was a fake', 'Click the real one.')
        const [m, o] = set.map((f) => f.root.position.clone()); await wait(0.25); set[0].hop(o, { height: 1, dur: 0.35 }); set[1].hop(m, { height: 0.3, dur: 0.35 }); await wait(0.5)
      } else {
        say('Also a fake', 'Click the last one. Obviously.'); b.setText('Fine.')
        gsap.to(b.root.scale, { x: 1, y: 1, z: 1, duration: 0.2 }); await b.hop(new THREE.Vector3(0, r.y + b.stand, 2.1)); ctx.point(b, { delay: 3, now: true })
      }
      ready = true
    }
    const dodge = async () => {
      if (busy || n >= DODGES) return
      busy = true
      n++; const [sx, z] = n === DODGES ? [0, 1.9] : pick(), m = stage.portrait ? 1.2 : 9, x = Math.max(-m, Math.min(m, sx))
      sound.hop()
      b.setText(['Missed', 'Too slow', 'Over here', 'Nope', 'Open your card'][n - 1])
      if (n === 2) b.wake()
      const big = n === 2
      await b.hop(new THREE.Vector3(x, r.y + (b.alive ? b.stand : y), z), { height: big ? 1.7 : 0.9, dur: big ? 0.55 : 0.3, spin: big ? (x > 0 ? 1 : -1) : 0, onLand: () => { sound.land(); burst(r.shell.group, new THREE.Vector3(x, 0.05, z), { n: 10, speed: 1.4, up: 1, size: 0.03, life: 0.6 }) } })
      if (n < DODGES) say(...[['It moved', 'Try again.'], ['It has eyes now', 'Click it.'], ['It is faster than you', 'Try clicking faster.'], ['Still no', 'Everyone else got it by now.']][n - 1]); tricked(0.06)
      if (n >= DODGES) { b.root.rotation.y = 0; await split() }
      busy = false
    }
    // With a mouse it runs before you arrive. On a phone it runs as you tap.
    const p = {}
    r.tick = (dt, t) => {
      r.snow.update(dt, t); r.fakes?.forEach((f) => f.update(dt, t, stage.camera, stage.smooth))
      if (busy || ctx.touch || n >= DODGES || !ctx.moved) return
      stage.project(b.root.position, p)
      if (Math.hypot((ctx.mouse.x - p.x) * 0.6, ctx.mouse.y - p.y) < 88) dodge()
    }
    ctx.onButton = () => { if (n >= DODGES) guess(b); else dodge() }
    ctx.point(b, { delay: 1.2 })
    ctx.skip(16, () => { n = DODGES; caught() })
    await got
    ready = false; r.fakes?.forEach((f) => { ctx.unclick(f.root); stage.scene.remove(f.root) }); r.fakes = null; b.root.scale.setScalar(1)
    ctx.onButton = null; ctx.point(null)
    b.press(); sound.click()
    b.setText('Opening…')
    if (b.root.position.distanceTo(new THREE.Vector3(0, r.y + b.stand, 2.1)) > 0.3) { b.wake(); await b.hop(new THREE.Vector3(0, r.y + b.stand, 2.1)) }
    say('Opening your card', '')
    await wait(0.9)
    b.setText('AAAAAA')
    sound.whoosh()
    fail('It fell through the floor', ctx.touch ? 'Swipe up to chase it.' : 'Scroll down to chase it.')
  },
}
