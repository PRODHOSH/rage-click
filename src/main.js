import * as THREE from 'three'
import gsap from 'gsap'
import '@fontsource/caprasimo/latin-400.css'
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css'
import '@fontsource/courier-prime/latin-400.css'
import '@fontsource/courier-prime/latin-700.css'
import './style.css'
import { Stage, touch, reduced } from './stage.js'
import { loadAssets, geometry, toy, mat, mesh } from './assets.js'
import { makeButton, makeDeer } from './actors.js'
import { makeShell, H, SLAB, wait, rand } from './common.js'
import { initUI, say, sub, ink, armSkip, follow, stats, words, point, startHand, progress, openWithSign, readingSign, setRage, tricked } from './ui.js'
import { startAudio, setMuted, isMuted, sound, setMusic } from './audio.js'
import { openCard, dressCardRoom, pageTexture } from './card.js'
import { prepareFinale } from './finale.js'
import { drawReceipt } from './receipt.js'
import first from './rooms/first.js'
import cookies from './rooms/cookies.js'
import calendar from './rooms/calendar.js'
import volume from './rooms/volume.js'
import captcha from './rooms/captcha.js'
import popups from './rooms/popups.js'
import claw from './rooms/claw.js'

const $ = (s) => document.querySelector(s)
const query = new URLSearchParams(location.search)
const name = (query.get('to') || '').replace(/\s+/g, ' ').trim().slice(0, 24)

const last = {
  color: '#b01020', ink: '#fff3e2', light: first.light, view: { y: 2.1, w: 4.8, h: 5.9, pitch: 0.075 }, land: [0.1, 2.1],
  build(r, ctx) { Object.assign(r, dressCardRoom(r.shell, ctx.assets, name)); r.tick = (dt, t) => r.snow.update(dt, t) },
  async run(r, ctx) {
    const b = ctx.button
    const reveal = prepareFinale(ctx) // Santa's office is built now, so the ending never makes anyone wait
    say('The button gives up', 'Click it. Your card opens now.')
    b.setText('Open your card')
    setMusic(0.2)
    await new Promise((res) => { ctx.onButton = res; ctx.point(b, { delay: 0.5 }); ctx.skip(12, res) })
    // The cruellest joke here: this room looks exactly like the first one.
    ctx.onButton = null; armSkip(0, null); ctx.point(null); b.press(); sound.click(); setMusic(0)
    await wait(0.35)
    say('', ''); sound.error(); sound.thud(); stage.shake(0.5); await wait(0.4)
    if (b.glasses) b.glasses.visible = false
    b.wake(false, 0.15); b.root.position.y = r.y + b.stand - 0.31; setRage(0); progress(1, true); document.body.dataset.room = 8
    say('Session expired', 'You have a card. Open it.')
    const began = stage.time
    await Promise.race([wait(4.6), new Promise((res) => (ctx.onButton = res))])
    ctx.onButton = null
    if (stage.time - began < 4.4) { // they tried, so it runs away again, exactly like the first time
      sound.hop(); b.setText('Missed'); say('It moved', 'Try again.')
      await b.hop(new THREE.Vector3(stage.portrait ? 1 : 2.2, r.y + b.stand - 0.31, 1.7), { dur: 0.35, onLand: sound.land })
      await wait(0.9)
    }
    tricked(0.6); b.wake(); if (b.glasses) b.glasses.visible = true
    b.setText('Gotcha'); progress(defs.length)
    say('Only joking', 'Click it. It really opens now.'); sound.good(); setMusic(0.2)
    await b.hop(new THREE.Vector3(0.1, r.y + b.stand, 2.1), { height: 0.7, spin: 1, onLand: sound.land })
    await new Promise((res) => { ctx.onButton = res; ctx.point(b); ctx.skip(12, res) })
    ctx.onButton = null; armSkip(0, null); ctx.point(null); b.press(); sound.click()
    if (ctx.typed) r.card.page.material.map = pageTexture(`Dear ${ctx.typed}`)
    b.setText('Finally')
    $('#copy').classList.add('gone')
    await wait(0.15)
    await b.hop(new THREE.Vector3(stage.portrait ? 1.35 : 1.9, r.y + b.stand, 1.15), { height: 0.7 })
    sound.fanfare()
    stats.end = performance.now()
    await openCard(r.card, r.shell, ctx.stage)
    await wait(1.9)
    await (await reveal)()
    await receipt()
  },
}
const defs = [first, captcha, cookies, calendar, volume, popups, claw, last]

const stage = new Stage($('#gl'))
const ctx = { stage, name, touch, ink, mouse: { x: -999, y: -999 }, moved: false }
const rooms = []
let current = null, dropping = false

/* ---------- picking ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
let targets = new Map(), drags = new Map(), dragging = null
ctx.click = (o, fn) => targets.set(o, fn)
ctx.unclick = (o) => targets.delete(o)
ctx.drag = (o, h) => drags.set(o, h)
ctx.skip = (sec, fn) => armSkip(sec, fn)
ctx.point = point
const aim = (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, stage.camera) }
const under = (list) => {
  const hit = ray.intersectObjects(list, true).find((h) => h.object.visible)
  if (!hit) return null
  let o = hit.object
  while (o && !list.includes(o)) o = o.parent
  return o
}
// Fingers are wide: if a touch lands beside a target, take the nearest one within a thumb's reach.
const box3 = new THREE.Box3(), mid = new THREE.Vector3(), at2 = {}
const near = (e, list) => {
  let best = null, d = 46
  for (const o of list) {
    if (o.scale.x < 0.05) continue
    stage.project(box3.setFromObject(o).getCenter(mid), at2)
    const k = Math.hypot(at2.x - e.clientX, at2.y - e.clientY)
    if (k < d) { d = k; best = o }
  }
  return best
}
const all = () => [...targets.keys(), ...drags.keys(), ...(ctx.onButton && ctx.button ? [ctx.button.root] : [])].filter((o) => o.visible)
addEventListener('pointermove', (e) => {
  ctx.mouse.x = e.clientX; ctx.mouse.y = e.clientY; ctx.moved = true // rooms that tilt or flee read this
  if (!current) return
  aim(e)
  if (dragging) { dragging.move(ray.ray); return }
  if (e.pointerType === 'mouse') document.body.classList.toggle('hot', !!under(all()))
}, { passive: true })
$('#gl').addEventListener('pointerdown', (e) => {
  startAudio()
  if (!current || yanking) return
  aim(e)
  ctx.onAny?.(e)
  ripple(e)
  const list = all(), o = under(list) ?? (e.pointerType === 'mouse' ? null : near(e, list))
  if (!o) return
  if (touch) navigator.vibrate?.(12)
  if (o === ctx.button?.root) ctx.onButton?.()
  else if (drags.has(o)) { const d = drags.get(o); if (d.down()) { dragging = d; $('#gl').setPointerCapture(e.pointerId) } }
  else targets.get(o)()
})
const drop = () => { if (dragging) { const d = dragging; dragging = null; d.up() } }
addEventListener('pointerup', drop)
addEventListener('pointercancel', drop)
// Keyboard: Enter or Space activates whatever the room is asking for.
addEventListener('keydown', (e) => {
  if (e.repeat || !current || (e.key !== 'Enter' && e.key !== ' ') || e.target.closest?.('button,a,input')) return
  startAudio(); e.preventDefault(); stats.clicks++
  if (ctx.onAny) return ctx.onAny(e)
  if (ctx.onButton) return ctx.onButton()
  const t = [...targets.entries()].filter(([o]) => o.visible && o.scale.x > 0.01)
  if (t.length) return t[Math.floor(Math.random() * t.length)][1]()
  const d = [...drags.values()][0], o = [...drags.keys()][0]
  if (d && d.down()) { o.position.x -= rand(0.3, 0.8); d.up() }
})
function ripple(e) {
  const r = document.createElement('i'); r.className = 'tap'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'
  document.body.append(r); r.addEventListener('animationend', () => r.remove())
}

/* ---------- helpers rooms borrow ---------- */
// Somebody else is holding the mouse. It goes where it likes, clicks, and comes back. (You meet him at the end.)
let yanking = false
ctx.yank = async (o) => {
  if (touch || !ctx.moved || yanking) return false
  yanking = true
  const p = { x: ctx.mouse.x, y: ctx.mouse.y }, q = {}, el = $('#ghost'), put = () => (el.style.transform = `translate(${p.x - 3}px,${p.y - 2}px)`)
  stage.project(box3.setFromObject(o).getCenter(mid), q)
  put(); document.body.classList.add('yanked'); sound.whoosh()
  await gsap.to(p, { x: p.x + 60, y: p.y - 90, duration: 0.14, onUpdate: put })
  await gsap.to(p, { x: q.x, y: q.y, duration: 0.34, ease: 'power2.in', onUpdate: put })
  ripple({ clientX: q.x, clientY: q.y }); sound.click()
  await wait(0.45)
  const from = { ...p }, k = { t: 0 }
  await gsap.to(k, { t: 1, duration: 0.3, onUpdate: () => { p.x = from.x + (ctx.mouse.x - from.x) * k.t; p.y = from.y + (ctx.mouse.y - from.y) * k.t; put() } })
  document.body.classList.remove('yanked'); yanking = false
  return true
}
ctx.glassesFor = (b) => {
  const g = makeDeer(true).glasses
  g.scale.setScalar(1.25); ctx.glassesY = undefined; b.glassesY = 0.36
  g.position.set(0, b.glassesY, 0.2); b.body.add(g); return g
}
// Four thousand cookies, or as many as physics allows.
let rapier
const loadPhysics = () => (rapier ??= import('@dimforge/rapier3d-compat').then(async (m) => { await (m.default ?? m).init(); return m.default ?? m }))
ctx.rain = async (r) => {
  if (r.more) return r.more()
  const N = stage.low || touch ? 70 : 170, n = N * 3 // three deliveries
  let live = 0
  r.more = () => { if (live < n) { live += N; t = 0; im.count = live; chips.count = live * 5; for (let i = live - N; i < live; i++) bodies[i].setEnabled(true); for (let i = 0; i < 12; i++) gsap.delayedCall(0.7 + i * 0.12, () => sound.land()) } }
  const R = await loadPhysics(), w = new R.World({ x: 0, y: -14, z: 0 })
  w.createCollider(R.ColliderDesc.cuboid(30, 0.5, 6).setTranslation(0, -0.5, 0).setFriction(0.8))
  w.createCollider(R.ColliderDesc.cuboid(30, 8, 0.5).setTranslation(0, 8, -2.6))
  w.createCollider(R.ColliderDesc.cylinder(0.16, 2.2).setTranslation(0, 0.16, -0.75))
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.26, 0.09, 24), mat('#c98a4b', 0.9), n)
  const chips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), mat('#3a1c10', 0.4), n * 5)
  im.castShadow = im.receiveShadow = true; im.frustumCulled = chips.frustumCulled = false
  r.shell.group.add(im, chips)
  const bodies = Array.from({ length: n }, (_, i) => {
    const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setEnabled(false).setTranslation(i % 3 ? rand(-4.6, 4.6) : rand(-3.6, -2.6), 7 + (i % N) * 0.07, i % 3 ? rand(-1.4, 0.2) : rand(-1, 2)).setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), 0))))
    w.createCollider(R.ColliderDesc.cylinder(0.045, 0.25).setRestitution(0.25).setFriction(0.7), b)
    return b
  })
  // Keep the two buttons clear, so nobody loses them under the pile.
  for (const q of [r.accept, r.reject]) w.createCollider(R.ColliderDesc.cuboid(0.8, 0.7, 0.75).setTranslation(q.position.x, 0.4, q.position.z + 0.5))
  const b = ctx.button.root.position
  w.createCollider(R.ColliderDesc.cuboid(0.95, 0.45, 0.2).setTranslation(b.x, 0.5, b.z))
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), k = new THREE.Matrix4()
  let acc = 0, t = 0
  const tick = (dt) => {
    t += dt; acc = Math.min(acc + dt, 0.05)
    if (t < 9) while (acc > 1 / 60) { w.step(); acc -= 1 / 60 }
    else if (!tick.idle) tick.idle = true
    else return
    bodies.forEach((o, i) => {
      if (i >= live) return
      m.compose(p.copy(o.translation()), q.copy(o.rotation()), s); im.setMatrixAt(i, m)
      for (let c = 0; c < 5; c++) chips.setMatrixAt(i * 5 + c, k.makeTranslation(Math.cos(c * 2.5 + i) * 0.13, 0.05, Math.sin(c * 2.5 + i) * 0.13).premultiply(m))
    })
    im.instanceMatrix.needsUpdate = chips.instanceMatrix.needsUpdate = true
  }
  r.extra = tick; r.more()
}

// Looking at another tab does not help.
const title = document.title
document.addEventListener('visibilitychange', () => { document.title = document.hidden && current && !stats.end ? 'We can see you left' : title })

/* ---------- rooms ---------- */
// Phones are narrow: bring trees and toys in from the wings so nobody misses them.
function huddle(g, half) {
  const lim = half * 0.9
  for (const o of g.children) {
    const x = Math.abs(o.position.x)
    if (!o.userData.prop || x <= lim) continue
    if (x > 5 && o.userData.prop === 'tree') { o.visible = false; continue }
    o.position.x = Math.sign(o.position.x) * (lim + (x - lim) * 0.12)
    if (o.userData.prop === 'tree') o.position.z -= 0.7
  }
}
function room(i) {
  if (rooms[i]) return rooms[i]
  const def = defs[i], next = defs[i + 1], cake = def.cake ?? ['#fff6ea', '#7a3b1f', '#f7d9a8', '#7a3b1f', '#000']
  const shell = makeShell({ index: i, color: def.color, hole: def.hole, cake: [...cake.slice(0, 4), next ? new THREE.Color(next.color).multiplyScalar(0.8) : cake[4]] })
  const r = { def, shell, y: shell.y }
  def.build(r, ctx)
  if (stage.portrait) huddle(shell.group, (def.view.pw ?? def.view.w) / 2)
  shell.group.visible = false
  stage.scene.add(shell.group)
  return (rooms[i] = r)
}
const landOf = (i) => { const [x, z] = defs[i].land ?? [0, 2.1], m = stage.portrait ? 1.3 : 9; return [Math.max(-m, Math.min(m, x)), z] }
const viewOf = (i) => { const { pw, px0 = 0, drop = 0.55, ...v } = defs[i].view; if (stage.portrait) { v.x = px0; if (pw) v.w = pw; v.y -= drop } return { x: 0, z: 0, roll: 0, yaw: 0, zoom: 1, ...v, y: v.y - i * H } }
const bg = new THREE.Color(), up = { x: 0, y: 1.25 } // the button looks at the sign whenever it changes
function setMood(i, d = 0) {
  const def = defs[i]
  gsap.to(stage.light, { ...def.light, duration: d })
  bg.set(def.color); gsap.to(stage.scene.background, { r: bg.r, g: bg.g, b: bg.b, duration: d })
  ink(def.ink)
}
stage.tickers.add((dt, t) => {
  for (const r of rooms) if (r?.shell.group.visible) { r.tick?.(dt, t); r.extra?.(dt, t) }
  ctx.button?.update(dt, t, stage.camera, readingSign() ? up : stage.smooth)
})

async function play(i) {
  const r = room(i)
  r.shell.group.visible = true
  current = r
  if (i === 1) loadPhysics() // one room before the cookies need it
  progress(i + 1)
  targets = new Map(); drags = new Map(); ctx.onButton = ctx.onAny = null
  if (i + 1 < defs.length) (window.requestIdleCallback ?? setTimeout)(() => { const n = room(i + 1); n.shell.group.visible = false; stage.renderer.compileAsync(stage.scene, stage.camera).catch(() => {}) }, { timeout: 1500 })
  await defs[i].run(r, ctx)
  targets.clear(); drags.clear(); ctx.onButton = ctx.onAny = null; armSkip(0, null); point(null); document.body.classList.remove('hot')
  if (i + 1 < defs.length) { await descend(i); return play(i + 1) }
}

async function descend(i) {
  const b = ctx.button, r = rooms[i], n = room(i + 1), h = defs[i].hole, def = defs[i + 1]
  n.shell.group.visible = true
  const over = new THREE.Vector3(h.x, r.y + b.stand, h.z)
  if (!b.alive) b.wake()
  if (b.root.position.distanceTo(over) > 0.4) await b.hop(over, { height: 0.9, spin: 1, onLand: sound.land })
  b.setText(['AAAAAA', 'Moo?', 'Not again', 'Oh no', 'Bye', 'Why', 'Last one'][i])
  sound.pop(); r.shell.openLid()
  gsap.to(b.body.scale, { y: 1.25, x: 0.9, duration: 0.2 })
  await wait(0.28)
  sound.fall()
  gsap.to(b.root.rotation, { z: rand(-0.7, 0.7), duration: 0.6 })
  await gsap.to(b.root.position, { y: r.y - SLAB - 1.2, duration: 0.75, ease: 'power2.in' })
  const from = viewOf(i), to = viewOf(i + 1), v = stage.view, start = { ...v }
  let mood = false
  const land = new THREE.Vector3(landOf(i + 1)[0], n.y + b.stand, landOf(i + 1)[1])
  await follow((p) => {
    const e = p < 0 ? p : p * p * (3 - 2 * p)
    for (const k of ['x', 'w', 'h', 'pitch', 'roll', 'yaw', 'zoom']) v[k] = THREE.MathUtils.lerp(start[k], to[k], Math.max(0, e))
    v.y = THREE.MathUtils.lerp(from.y, to.y, e)
    stage.aimLight(THREE.MathUtils.lerp(r.y, n.y, e))
    b.root.position.set(THREE.MathUtils.lerp(h.x, land.x, Math.max(0, e)), v.y - 0.5 + Math.sin(stage.time * 3) * 0.15, THREE.MathUtils.lerp(h.z, land.z, Math.max(0, e)) )
    b.root.rotation.z = Math.sin(stage.time * 4) * 0.35 + e * Math.PI * 2
    const m = e > 0.5
    if (m !== mood) { mood = m; setMood(m ? i + 1 : i, 0.5); if (m) say('', '') }
  })
  Object.assign(v, to); stage.aimLight(n.y)
  b.root.rotation.z = 0; b.body.scale.set(1, 1, 1)
  gsap.to(b.root.position, { x: land.x, y: land.y, z: land.z, duration: 0.24, ease: 'power2.in' })
  await wait(0.24)
  sound.thud(); stage.shake(0.55)
  gsap.timeline().to(b.body.scale, { x: 1.35, y: 0.55, duration: 0.07 }).to(b.body.scale, { x: 1, y: 1, duration: 0.7, ease: 'elastic.out(1.1,.35)' })
  r.shell.group.visible = false
  openWithSign()
  await wait(0.35)
}

/* ---------- the end ---------- */
async function receipt() {
  const c = await drawReceipt(ctx.typed || name), box = $('#end'), img = $('#receipt')
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'))
  img.src = URL.createObjectURL(blob)
  img.alt = `Rage receipt: ${stats.clicks} clicks to open one Christmas card.`
  box.hidden = false
  document.body.classList.add('ended')
  gsap.fromTo('#paper', { yPercent: -104 }, { yPercent: 0, duration: reduced ? 0 : 1.5, ease: 'steps(14)' })
  $('#save').onclick = async () => {
    const f = new File([blob], 'rage-receipt.png', { type: 'image/png' })
    if (touch && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }) } catch {} return }
    const a = document.createElement('a'); a.href = img.src; a.download = 'rage-receipt.png'; a.click()
  }
  $('#again').onclick = () => location.reload()
  const form = $('#send')
  form.onsubmit = async (e) => {
    e.preventDefault()
    const u = new URL(location.href); u.hash = ''; u.search = ''
    const to = $('#to').value.trim(); if (to) u.searchParams.set('to', to)
    const btn = form.querySelector('button')
    try { await navigator.clipboard.writeText(u.href); btn.textContent = 'Link copied' } catch { $('#to').value = u.href; $('#to').select(); btn.textContent = 'Copy it above' }
    setTimeout(() => (btn.textContent = 'Copy link'), 2500)
  }
}

/* ---------- boot ---------- */
async function boot() {
  const bar = $('#load-num')
  try {
    const [assets] = await Promise.all([
      loadAssets((p) => (bar.textContent = Math.round(p * 99) + '%')),
      stage.loadEnv(import.meta.env.BASE_URL + 'models/studio.hdr'),
      document.fonts.load('400 100px Caprasimo'), document.fonts.load('600 20px "Atkinson Hyperlegible Next Variable"'),
    ])
    ctx.assets = assets
  } catch (err) {
    console.error(err)
    document.body.classList.add('nogl')
    return
  }
  const startAt = import.meta.env.DEV || query.has('room') ? Math.min(defs.length - 1, Math.max(0, parseInt(query.get('room') || '0', 10) || 0)) : 0
  const b = (ctx.button = makeButton())
  const write = b.setText
  b.setText = (t, c) => write.call(b, words(t), c)
  stage.scene.add(b.root)
  initUI(stage)
  const c0 = new THREE.Vector3(), b0 = new THREE.Box3()
  startHand(stage, (o) => (typeof o === 'function' ? o(c0) : o === b ? b.root.getWorldPosition(c0) : b0.setFromObject(o).getCenter(c0)))
  room(startAt).shell.group.visible = true
  Object.assign(stage.view, viewOf(startAt)); setMood(startAt); stage.aimLight(-startAt * H)
  Object.assign(stage.light, defs[startAt].light)
  const l = landOf(startAt)
  b.root.position.set(l[0], -startAt * H + (startAt ? b.stand : b.stand - 0.31), l[1])
  if (startAt) b.wake(true, 0)
  await stage.renderer.compileAsync(stage.scene, stage.camera).catch(() => {})
  bar.textContent = '100%'
  stage.start()
  stats.start = performance.now()
  await wait(0.15)
  $('#loader').classList.add('done')
  stage.view.zoom = 0.82
  gsap.to(stage.view, { zoom: 1, duration: 1.6, ease: 'power3.out' })
  setTimeout(() => $('#loader').remove(), 900)
  if (import.meta.env.DEV) window.__g = { stage, ctx, rooms, stats, THREE, gsap, targets: () => targets, drags: () => drags, receipt }
  play(startAt)
}
let wantMute = false
$('#sound').onclick = () => {
  startAudio(); wantMute = !wantMute; setMuted(wantMute)
  $('#sound').setAttribute('aria-pressed', String(!wantMute)); $('#sound').title = wantMute ? 'Turn sound on' : 'Turn sound off'
}
document.addEventListener('visibilitychange', () => setMuted(document.hidden || wantMute))
// iPhones only unlock audio when a finger lifts, not when it lands.
for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, startAudio, { passive: true })
boot()
