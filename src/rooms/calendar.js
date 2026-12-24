import * as THREE from 'three'
import gsap from 'gsap'
import { wait, burst, rand } from '../common.js'
import { mat, mesh, prop, box, sign } from '../assets.js'
import { makeElf } from '../actors.js'
import { pill } from './cookies.js'
import { say, fail, stats, tricked, nag } from '../ui.js'
import { sound } from '../audio.js'

// The worst date picker in the world: one button, no brakes.
const XMAS = 358, YEAR = 365, W = 2.5, HH = 2.75
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const at = (d) => { const t = new Date(2026, 0, 1 + d); return [MONTHS[t.getMonth()], String(t.getDate()), t.toLocaleDateString('en-GB', { weekday: 'long' })] }
function sheet() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 704
  const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  return { tex, draw(d) {
    const [m, n, w] = at(d), hot = d === XMAS
    x.fillStyle = hot ? '#1f6b4c' : '#fdf8ee'; x.fillRect(0, 0, 640, 704)
    x.fillStyle = '#b8202f'; x.fillRect(0, 0, 640, 168)
    x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillStyle = '#fff6e6'; x.font = '400 104px Caprasimo'; x.fillText(m, 320, 94)
    x.fillStyle = hot ? '#fff6e6' : '#1d1512'; x.font = '400 370px Caprasimo'; x.fillText(n, 320, 408)
    x.font = '400 58px Caprasimo'; x.fillStyle = hot ? '#fff6e6' : '#7c1020'; x.fillText(w, 320, 636)
    tex.needsUpdate = true
  } }
}

export default {
  color: '#12503b', ink: '#fdf3dc', hole: { x: 0, z: 2.4, r: 1.15 }, cake: ['#fff6ea', '#1f5e46', '#f2c14e', '#1f5e46', '#7fb8da'],
  light: { key: 2.9, env: 0.5, fill: 0.6, rim: 0.7, exposure: 1, bloom: 0.12 },
  view: { pw: 5.4, y: 2.25, w: 5.2, h: 6.3, pitch: 0.06 },
  land: [-1.95, 1.7],
  build(r) {
    const g = r.shell.group, wood = mat('#8c4a1f', 0.55, { clearcoat: 0.35 }), gold = mat('#e7b549', 0.3, { metalness: 1 })
    const cal = (r.cal = new THREE.Group()); cal.position.set(0, 0.35, -0.75); cal.rotation.x = -0.07; g.add(cal)
    const back = box(W + 0.36, HH + 0.4, 0.2, 0.09, wood); back.position.set(0, HH / 2 + 0.12, -0.16); cal.add(back)
    for (const s of [-1, 1]) { const l = mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.2, 16), wood); l.position.set(s * 1.05, 0.05, -0.3); l.rotation.x = -0.25; cal.add(l) }
    const pad = box(W, HH, 0.16, 0.03, mat('#efe4cf', 0.9)); pad.position.set(0, HH / 2 + 0.08, 0); cal.add(pad)
    r.sheet = sheet(); r.sheet.draw(0)
    r.face = new THREE.Mesh(new THREE.PlaneGeometry(W, HH), new THREE.MeshStandardMaterial({ map: r.sheet.tex, roughness: 0.8 })); r.face.position.set(0, HH / 2 + 0.08, 0.086); r.face.receiveShadow = true; cal.add(r.face)
    for (let i = 0; i < 7; i++) { const k = mesh(new THREE.TorusGeometry(0.1, 0.026, 10, 24), gold); k.rotation.y = Math.PI / 2; k.position.set((i - 3) * 0.34, HH + 0.1, 0); cal.add(k) }
    // Loose pages: torn off, thrown at the visitor, left all over the floor.
    const faces = [12, 73, 131, 187, 245, 303].map((d) => { const s = sheet(); s.draw(d); return new THREE.MeshStandardMaterial({ map: s.tex, roughness: 0.85, side: THREE.DoubleSide }) })
    const geo = new THREE.PlaneGeometry(W * 0.62, HH * 0.62, 6, 6), p = geo.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2 + p.getY(i)) * 0.06)
    geo.computeVertexNormals()
    r.pages = Array.from({ length: 46 }, (_, i) => { const m = mesh(geo, faces[i % 6]); m.visible = false; g.add(m); return { m, v: new THREE.Vector3(), w: new THREE.Vector3(), fly: false } })
    let next = 0
    r.tear = (big = 1) => {
      const q = r.pages[next = (next + 1) % r.pages.length], s = Math.random() < 0.5 ? -1 : 1
      q.m.visible = q.fly = true; q.m.position.set(rand(-0.5, 0.5), rand(2, 3), -0.4); q.m.rotation.set(rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.5, 0.5))
      q.v.set(s * rand(1.6, 5.2), rand(2, 4.8), rand(0.5, 3)).multiplyScalar(big); q.w.set(rand(-7, 7), rand(-5, 5), rand(-6, 6))
    }
    r.next = pill('Next day', '#c01526', '#fff6e6', 2.3); r.next.scale.setScalar(1.12); r.next.position.set(innerWidth < innerHeight * 0.85 ? 0.95 : 0.35, 0.31, 1.55); r.next.rotation.x = -0.12; g.add(r.next)
    r.prev = pill('Previous day', '#1f6b4c', '#fff6e6', 2.3); r.prev.scale.setScalar(1.12); r.prev.position.copy(r.next.position); r.prev.rotation.x = -0.12; r.prev.visible = false; g.add(r.prev)
    for (const [x, z, s] of [[-3.5, -1.9, 1.15], [3.7, -2, 1]]) { const t = prop('tree', s); t.position.set(x, 0, z); t.rotation.y = x; g.add(t) }
    for (const [x, z, s, k] of [[2.75, 0, 1.4, 'A'], [-2.6, -0.5, 1.2, 'B']]) for (const e of ['base', 'lid']) { const o = prop(`gift${k}_${e}`, s); o.position.set(x, 0, z); o.rotation.y = x; g.add(o) }
    r.elf = makeElf(); r.elf.root.scale.setScalar(1.15); r.elf.root.position.set(1.75, 9, 0.35); r.elf.root.rotation.set(0, -0.3, Math.PI); g.add(r.elf.root)
    r.rope = mesh(new THREE.CylinderGeometry(0.025, 0.025, 8, 6), mat('#e9d9b4', 0.9)); r.rope.position.set(1.75, 13, 0.35); g.add(r.rope)
    r.elf.root.visible = r.rope.visible = false
    r.tick = (dt, t) => {
      for (const q of r.pages) {
        if (!q.fly) continue
        const o = q.m.position
        q.v.y -= 7 * dt; q.v.multiplyScalar(1 - dt * 0.9); o.addScaledVector(q.v, dt)
        q.m.rotation.x += q.w.x * dt; q.m.rotation.y += q.w.y * dt; q.m.rotation.z += q.w.z * dt
        if (o.z > 2.6) o.z = 2.6
        if (o.y < 0.06) { // lands flat, and never over the trapdoor
          q.fly = false; o.y = 0.05 + Math.random() * 0.05; q.m.rotation.set(-Math.PI / 2, 0, rand(0, 6))
          if (Math.hypot(o.x, o.z - 2.4) < 2.1) o.x = Math.sign(o.x || 1) * rand(2.3, 3.2)
        }
      }
      if (r.hang) r.elf.root.rotation.y = Math.sin(t * 1.6) * 0.5 - 0.3
      r.live?.(dt)
    }
  },
  async run(r, ctx) {
    const b = ctx.button, st = ctx.stage
    say('What date is Christmas?', 'Set it to 25 December.')
    b.setText('Click faster')
    let d = 0, v = 0, shown = 0, still = 0, tears = 0, years = 0, time = 0, frozen = false, told = -1, asked = false, away = false, slip = 0, res
    const solved = new Promise((q) => (res = q))
    const show = (i, throwOne = true) => { shown = r.day = i; r.sheet.draw(i); if (throwOne) r.tear() }
    r.live = (dt) => {
      if (frozen) return
      time += dt; tears += dt
      if (away) { // nobody answered, so the year runs backwards
        d = Math.max(120, d - 34 * dt); const i = Math.floor(d); if (i !== shown) { const f = tears > 0.08; if (f) { tears = 0; sound.tick(i / YEAR) } show(i, f) }
        return
      }
      if (!asked && d > 236) {
        asked = away = true; v = 0; tricked(0.15); st.shake(0.3); const s = st.project(r.next.getWorldPosition(new THREE.Vector3()))
        say('Are you still there?', 'The year runs backwards until you answer.')
        nag({ title: 'Are you still there?', body: 'You have only clicked 40 times. Are you a real person?', buttons: ['Yes', 'Still yes'], x: s.x, y: s.y, dodge: 1 }).then(() => { away = false; d = Math.floor(d) + 0.001; if (!frozen) say('Welcome back', 'Set it to 25 December.') })
      }
      // The first time, the brakes fail: every day is slow enough to read, and none of them will stop.
      if (!slip && !years && d > 347 && v > 14) { slip = 1; say('Slow down', 'Christmas is right there.'); sound.whoosh() }
      if (slip === 1 && d > XMAS + 1) { slip = 2; say('That was Christmas', 'It does not stop.'); sound.error(); st.shake(0.25) }
      // Nobody is kept here for long: after a while the year hurries along by itself.
      if (time > 10 && (!slip || years) && d < 325) v = Math.max(v, years ? 95 : 60)
      if (v > 0 && slip && !years) { d += (slip === 1 ? 6 : 4.2) * dt; r.cal.rotation.z = Math.sin(st.time * 40) * 0.008 }
      else if (v > 0) {
        v *= Math.exp(-1.1 * dt)
        // Mercy: once Christmas has been missed, December turns sticky.
        if (years && d > 325 && d < XMAS + 1) v = Math.min(v, Math.max(0.9, (XMAS + 0.4 - d) * 1.7))
        d += v * dt
        if (v < 0.55) { v = 0; d = Math.floor(d) + 0.001 }
        r.cal.rotation.z = Math.sin(st.time * 40) * Math.min(0.02, v * 0.0004)
      }
      if (d >= YEAR) {
        d -= YEAR; v *= 0.3; years++; stats.missed++; tricked(); show(Math.floor(d)); told = -1
        say('Happy New Year', years > 1 ? 'You missed Christmas again.' : 'You missed Christmas. Try again.'); sound.error(); st.shake(0.5)
        for (let i = 0; i < 8; i++) r.tear(1.2)
      }
      r.speed = v
      const i = Math.floor(d)
      if (i !== shown) { const fling = tears > (slip && !years ? 0.4 : 0.045); if (fling) { tears = 0; sound.tick(i / YEAR) } show(i, fling) }
      if (time > 26 && i >= XMAS && i < XMAS + 5) { v = 0; d = XMAS + 0.001; show(XMAS); frozen = true; return void kevin() } // nobody is kept here for ever
      still = v ? 0 : still + dt
      if (still > 0.75 && i === XMAS) { frozen = true; kevin() }
      else if (still > 0.9 && i > XMAS && told !== i) { told = i; tricked(); say(i === XMAS + 1 ? 'One day late' : `${i - XMAS} days late`, `Next Christmas is in ${YEAR - (i - XMAS)} days.`); sound.error() }
    }
    const push = () => {
      r.next.press(); sound.click()
      if (frozen || away) return
      ctx.point(null)
      if (v < 0.6) { d = Math.floor(d) + 1.001; v = 0.95 } else v = Math.min(95, v + 1.6 + v * (years ? 0.7 : 0.45))
      if (years && d < XMAS && d > 330 && v > 25) say('Slow down', 'Christmas is right there.')
      gsap.fromTo(r.cal.rotation, { x: -0.11 }, { x: -0.07, duration: 0.3 })
    }
    const kevin = async () => {
      ctx.point(null); ctx.skip(0, null)
      say('25 December', 'You did it. Nobody touch anything.'); sound.good(); b.setText('Finally')
      await wait(1.5)
      r.hang = r.elf.root.visible = r.rope.visible = true; sound.fall(); b.setText('Kevin, no')
      gsap.to(r.elf.root.position, { y: 3.3, duration: 0.6, ease: 'bounce.out' }); gsap.to(r.rope.position, { y: 7.2, duration: 0.6, ease: 'bounce.out' })
      await wait(0.85)
      sound.twang(); st.shake(0.4); show(XMAS + 1); for (let i = 0; i < 5; i++) r.tear(1.2)
      tricked(0.2); say('26 December', 'Kevin the elf helped.'); sound.error()
      gsap.to(r.next.position, { y: -0.7, duration: 0.3, ease: 'back.in(2)' })
      await wait(1.3)
      r.next.visible = false; r.prev.visible = true; gsap.from(r.prev.position, { y: -0.7, duration: 0.4, ease: 'back.out(2)' }); sound.pop()
      say('26 December', 'Fine. You may go back one day.')
      ctx.unclick(r.next); ctx.unclick(r.cal)
      const back = () => { if (shown === XMAS) return; r.prev.press(); sound.click(); show(XMAS); res() }
      ctx.click(r.prev, back); ctx.click(r.cal, back); ctx.point(r.prev); ctx.skip(12, res)
    }
    ctx.click(r.next, push); ctx.click(r.cal, push)
    ctx.point(r.next); ctx.skip(16, res)
    await solved
    nag.clear?.(); r.live = null; if (shown !== XMAS) show(XMAS)
    say('25 December', 'Saving. Please do not breathe.')
    for (const q of r.pages) if (Math.hypot(q.m.position.x, q.m.position.z - 2.4) < 1.9) q.m.position.x = Math.sign(q.m.position.x || 1) * 2.4
    await wait(1.4)
    show(0); for (let i = 0; i < 6; i++) r.tear(1.2)
    fail('Saved as 1 January', 'We rounded it down.')
    await wait(2.1)
  },
}
