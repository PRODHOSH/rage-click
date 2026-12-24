import * as THREE from 'three'
import gsap from 'gsap'
import { wait, burst, rand, makeSnow, clamp } from '../common.js'
import { mat, mesh, prop, box, sign } from '../assets.js'
import { makeSnowman } from '../actors.js'
import { say, fail, sub, stats, tricked, nag } from '../ui.js'
import { sound, setMusic } from '../audio.js'

const X0 = -1.55, X1 = 2.35
const LIFT = 1.2
const at = (v) => X0 + (X1 - X0) * (v / 100)
export default {
  color: '#a5cfe8', ink: '#0f3350', hole: { x: 0, z: 2.8, r: 1.1 }, cake: ['#ffffff', '#6aa5c9', '#eaf6ff', '#6aa5c9', '#d9921a'],
  light: { key: 3.1, env: 0.55, fill: 0.7, rim: 1, exposure: 1.02, bloom: 0.1 },
  view: { pw: 6.9, px0: -0.45, y: 2.35, w: 5.9, h: 6.6, pitch: 0.1 },
  land: [0.2, 2.5],
  build(r) {
    const g = r.shell.group, white = mat('#f7fbff', 0.85, { sheen: 0.6 })
    // The slider: an ice track with a scale cut into it, on a block of snow.
    const deck = new THREE.Group(); deck.position.y = LIFT; g.add(deck); r.deck = deck
    const ball = mesh(new THREE.SphereGeometry(0.62, 48, 32), white); ball.position.set((X0 + X1) / 2, 0.56, 0.35); g.add(ball); deck.position.x = (X0 + X1) / 2; const inner = new THREE.Group(); inner.position.x = -deck.position.x; deck.add(inner); r.tilt = deck; r.deck = inner
    const track = box(X1 - X0 + 0.7, 0.26, 1.15, 0.12, mat('#dff3ff', 0.12, { clearcoat: 1 })); track.position.set((X0 + X1) / 2, 0.13, 0.35); r.deck.add(track)
    const tk = mat('#c8202f', 0.5)
    for (let v = 0; v <= 100; v += 5) { const big = v % 20 === 0, m = box(0.035, 0.02, big ? 0.5 : 0.24, 0.008, tk, 1); m.position.set(at(v), 0.268, big ? 0.6 : 0.72); r.deck.add(m) }
    for (const v of [0, 20, 40, 60, 80, 100]) { const s = sign(String(v), 0.42, 0.24, { color: v === 20 ? '#c8202f' : '#0f3350', font: '400 440px Caprasimo' }); s.position.set(at(v), 0.13, 0.94); r.deck.add(s) }
    const flag = new THREE.Group(), pole = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 8), mat('#e7b549', 0.3, { metalness: 1 })); pole.position.y = 0.47
    const cloth = sign('20%', 0.5, 0.26, { bg: '#c8202f', color: '#fff', font: '400 330px Caprasimo' }); cloth.position.set(0.25, 0.8, 0); cloth.material.side = THREE.DoubleSide
    flag.add(pole, cloth); flag.position.set(at(20), 0.26, -0.05); r.deck.add(flag)
    r.sled = new THREE.Group(); const s = prop('sleigh', 0.42); s.rotation.y = Math.PI / 2; r.sled.add(s); r.deck.add(r.sled)
    r.sled.position.set(at(60), 0.27, 0.35)
    r.big = sign('0%', 4.4, 2, { font: '400 400px Caprasimo', color: '#0f3350' }); r.big.position.set(0.35, 2.95, -3.1); g.add(r.big)
    r.snowman = makeSnowman(); r.snowman.root.scale.setScalar(1.15); r.snowman.root.position.set(-2.85, 0, -0.55); r.snowman.root.rotation.y = 0.75; g.add(r.snowman.root)
    for (const [x, z, k] of [[-3.8, -1.8, 1.1], [-5.4, -2.4, 0.9], [5.2, -2.2, 1.2]]) { const t = prop('tree', k); t.position.set(x, 0, z); t.rotation.y = x; g.add(t) }
    for (let i = 0; i < 9; i++) { const m = mesh(new THREE.SphereGeometry(1, 32, 16), white); m.scale.set(rand(0.7, 1.7), rand(0.16, 0.42), rand(0.5, 0.9)); m.position.set((i - 4) * 1.55 + rand(-0.3, 0.3), 0, rand(-2.6, -1.5)); g.add(m) }
    r.snow = makeSnow(240); g.add(r.snow)
    r.tick = (dt, t) => { r.live?.(dt, t); r.snow.update(dt, t); r.snowman.head.rotation.z = Math.sin(t * 1.3) * 0.05; r.snowman.hat.rotation.z = Math.sin(t * 1.3 - 0.4) * 0.05 }
  },
  async run(r, ctx) {
    const b = ctx.button, st = ctx.stage
    say('Set the volume to 20%', ctx.touch ? 'Drag left and right to tilt it.' : 'Move your mouse to tilt it.')
    b.setText('It’s only ice')
    let p = 60, v = 0, held = 0, best = -1, tries = 0, time = 0, tilt = 0, frozen = false, res, bump = 0, away = false, asked = false
    const show = (q) => { const n = Math.round(q); if (n === r.shown) return; r.shown = n; r.big.text.draw(n + '%', Math.abs(n - 20) < 8 ? '#1f6b4c' : n > 60 ? '#b3121f' : '#0f3350'); setMusic(0.05 + 0.5 * (q / 100)) }
    const solved = new Promise((q) => (res = q)), put = () => { r.sled.position.x = at(p); r.p = p; r.v = v; show(p) }
    show(p)
    ctx.onAny = (e) => { if (e.clientX) ctx.mouse.x = e.clientX }
    r.live = (dt) => {
      if (frozen) return
      time += dt; bump = Math.max(0, bump - dt)
      // Wherever the mouse is, that end goes down. The ice does the rest.
      const want = ctx.moved || ctx.mouse.x > 0 ? clamp((ctx.mouse.x / innerWidth - 0.5) * 2.6, -1, 1) * 0.2 : 0.1
      tilt += (want - tilt) * (1 - Math.exp(-dt * 6)); r.tilt.rotation.z = -tilt
      v += Math.sin(tilt) * 430 * dt; v *= Math.exp(-dt * (0.45 + Math.max(0, time - 22) * 0.16)); p += v * dt
      if (time > 14) p += (20 - p) * (1 - Math.exp(-dt * (time - 14) * 0.13)) // help arrives slowly, and the number stays honest
      if (p > 100 || p < 0) { p = clamp(p, 0, 100); if (Math.abs(v) > 25 && !bump) { sound.thud(); st.shake(0.25); bump = 0.3; stats.volume++; tricked(0.03) } v *= -0.35 }
      put(); r.sled.rotation.z = -v * 0.0012
      const wide = 7
      held = Math.abs(p - 20) < wide && !away ? held + dt : 0
      const need = tries ? 2 : 3, left = Math.ceil(need - held)
      if (held && left !== best) { best = left; ctx.point(null); if (left > 0) { sub(`Hold it there. ${left}`); sound.tick(1 - left / 3) } }
      if (!held && best !== -1 && !away) { best = -1; sub('It slid off. Try again.') }
      if (tries && !asked && held > 0.7) { // the only way to close it is to move the mouse
        asked = away = true; tricked(0.12); say('Quick question', ctx.touch ? 'Answer it without letting the sleigh move.' : 'Close it without moving your mouse.')
        nag({ title: 'Allow the sleigh to move?', body: 'It is currently moving without permission.', buttons: ['Allow', 'Allow twice'], x: innerWidth * 0.86, y: innerHeight * 0.5, dodge: 1 }).then(() => { away = false; held = 0; best = -1; if (!frozen) say('Set the volume to 20%', 'Hold it there. From the start.') })
      }
      if (tries === 0 && held > 2.72) { frozen = true; sneeze() }
      else if (tries && held > need) { frozen = true; win() }
    }
    const S = r.snowman
    const slide = async (to, d) => { const o = { p }; gsap.to(r.tilt.rotation, { z: -0.14, duration: 0.3 }); await gsap.to(o, { p: to, duration: d, ease: 'power2.in', onUpdate: () => { p = o.p; put() } }) }
    const sneeze = async () => {
      ctx.point(null)
      gsap.to(S.head.rotation, { x: -0.55, duration: 0.3 }); await wait(0.32)
      gsap.to(S.head.rotation, { x: 0.45, duration: 0.07 }); sound.puff(); sound.smash(); st.shake(0.6)
      const from = S.root.position.clone().add(new THREE.Vector3(0.6, 1.75, 0.4)); burst(r.shell.group, from, { n: 50, size: 0.07, speed: 5, up: 1, life: 1.4 })
      tricked(0.2); say('The snowman sneezed', 'Bless him. You were at 2.9 seconds.')
      await slide(99, 0.55); sound.thud(); sound.error(); v = 0; tilt = 0.14
      gsap.to(S.head.rotation, { x: 0, duration: 0.6 }); b.setText('Bless you')
      await wait(1.5)
      tries++; held = 0; best = -1; time = 11; frozen = false
      say('Set the volume to 20%', ctx.touch ? 'Drag left and right. Hold it again.' : 'Tilt it back. Hold it again.')
    }
    const win = async () => {
      ctx.point(null); ctx.skip(0, null)
      gsap.to(r.tilt.rotation, { z: 0, duration: 0.3 }); p = 20; put()
      say('20%, exactly', 'You did it.'); sound.good(); await wait(1.3)
      say('Rounding up', 'To the nearest 99.'); tricked(0.15)
      gsap.timeline().to(S.root.position, { x: at(20) - 0.75, y: 0.5, duration: 0.4, ease: 'power2.inOut' }).to(S.root.position, { x: at(99) - 0.75, duration: 0.9, ease: 'power2.inOut' })
      await wait(0.4); sound.whoosh(); await slide(99, 0.9); sound.error(); await wait(0.9); res()
    }
    ctx.point(r.sled, { drag: st.portrait ? [-70, 0] : [-160, 0], label: ctx.touch ? 'Drag left and right' : 'Move left and right' })
    ctx.skip(16, res)
    await solved
    nag.clear?.(); r.live = null; ctx.onAny = null
    fail('Volume saved at 99%', 'Only 79% wrong.')
    setMusic(0.3)
    await wait(1.9)
  },
}
