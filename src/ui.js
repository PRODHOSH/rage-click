import gsap from 'gsap'
import { reduced } from './stage.js'
import { sound } from './audio.js'
const $ = (s) => document.querySelector(s)

export const stats = { clicks: 0, peak: 0, popups: 0, bites: 0, volume: 0, wrong: 0, tricked: 0, missed: 0, skips: 0, start: 0, end: 0 }
let rage = 0, floor = 0, stage, recent = []

export function initUI(s) {
  stage = s
  addEventListener('pointerdown', () => {
    if (!stats.start || stats.end) return
    stats.clicks++
    const now = performance.now()
    recent = recent.filter((t) => now - t < 1000)
    recent.push(now)
    stats.peak = Math.max(stats.peak, recent.length)
    addRage(0.01 + recent.length * 0.004)
  }, true)
  // A click hurries the sign along, and rattles it.
  addEventListener('pointerdown', () => { if (sign.reading) hoist(); else kick(9) }, true)
  stage.tickers.add((dt) => {
    sign.vel += (-sign.ang * 95 - sign.vel * 3.2) * Math.min(dt, 0.033)
    sign.ang = Math.max(-2.6, Math.min(2.6, sign.ang + sign.vel * Math.min(dt, 0.033)))
    $('#board').style.transform = `rotate(${sign.ang.toFixed(2)}deg)`
    const tag = $('#sub').style
    tag.rotate = sign.ang.toFixed(2) + 'deg'; tag.transformOrigin = `50% ${-117 - $('#board').offsetHeight}px` // swings as one piece with the board
    rage = rage < floor ? Math.min(floor, rage + dt * 0.12) : rage
    stage.rage = rage
    $('#rage-fill').style.transform = `scaleX(${rage.toFixed(3)})`
    const n = Math.round(rage * 100)
    if (n !== addRage.last) { addRage.last = n; $('#rage-num').textContent = n + '%'; $('#rage').setAttribute('aria-valuenow', n) }
  })
}
// Every time the site cheats: counted on the receipt, felt on the meter.
export const tricked = (v = 0.1) => { stats.tricked++; addRage(v); if (v >= 0.05) { count.total++; count.draw() } }
export function addRage(v) { rage += v * (1 - rage) * 0.27 }

const coarse = matchMedia('(pointer: coarse)').matches
export const words = (t) => (coarse && t ? t.replace(/\b([Cc])lick(ing|ed)?/g, (_, c, end) => (c === 'C' ? 'Tap' : 'tap') + (end ? 'p' + end : '')).replace(/\bScrolling/g, 'Swiping') : t)

/* The banner is a shop sign on two ropes. In a new room it drops in front of you, waits to be read, then is hoisted up.
   The red tag under it is always the next thing to do. A green tag is only a remark. */
const sign = { up: false, open: false, reading: false, ang: 0, vel: 0, glance: 0 }
const DO = /\b(open it|set it|reject them|accept or reject|hold|prove it|build him|slow down|you may|close them|click|tap|press|drag|scroll|swipe|find|try|keep|one more time)\b/i
export const openWithSign = () => { sign.open = true }
export const readingSign = () => performance.now() < sign.glance
const kick = (v) => { if (!reduced) sign.vel += v * 0.42 * (Math.random() < 0.5 ? -1 : 1) }
function hoist() {
  if (!sign.reading) return
  sign.reading = false; clearTimeout(sign.timer)
  document.body.classList.remove('reading')
  gsap.to('#sign', { y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.3)', overwrite: true })
  kick(30)
}
export function say(head, sub = '') {
  head = words(head); sub = words(sub)
  if (head !== null && head !== $('#head').textContent) $('#stamp').hidden = true
  const h = $('#head'), p = $('#sub'), el = $('#sign')
  if (head === '') {
    sign.up = sign.reading = false; clearTimeout(sign.timer); document.body.classList.remove('reading')
    gsap.to(el, { y: -innerHeight * 0.6, duration: 0.35, ease: 'power2.in', overwrite: true })
    return
  }
  const fresh = head !== null && (h.textContent !== head || !sign.up), tag = p.textContent !== sub
  if (head !== null) h.textContent = head
  if (tag || fresh) {
    p.textContent = sub
    p.classList.toggle('do', DO.test(sub))
    if (!reduced && sub) gsap.fromTo(p, { y: -12 }, { y: 0, duration: 0.45, ease: 'back.out(3)' })
  }
  if (!fresh) return
  sign.glance = performance.now() + 1100
  if (sign.up) { kick(55); if (!sign.reading && !reduced) gsap.fromTo(el, { y: -16 }, { y: 0, duration: 0.5, ease: 'back.out(3)', overwrite: true }); return }
  sign.up = true
  const big = sign.open && !reduced
  sign.open = false
  gsap.killTweensOf(el)
  if (!big) { gsap.fromTo(el, { y: reduced ? 0 : -innerHeight * 0.5, scale: 1 }, { y: 0, duration: 0.7, ease: 'back.out(1.5)' }); kick(40); return }
  sign.reading = true
  document.body.classList.add('reading')
  const k = Math.min(1.35, (innerWidth - 24) / el.offsetWidth)
  gsap.fromTo(el, { y: -innerHeight * 0.5, scale: k }, { y: innerHeight * 0.42 - (el.offsetTop + el.offsetHeight * k * 0.5), duration: 0.6, ease: 'back.out(1.5)' })
  kick(40); sound.whoosh()
  sign.timer = setTimeout(hoist, 1300 + Math.min(900, (head.length + sub.length) * 14))
}
export const sub = (t) => say(null, t)
export function ink(color) { document.documentElement.style.setProperty('--ink', color) }

// Nobody passes anything here. Whatever you did, it gets stamped.
export function fail(head, text = '') {
  say(head, text); tricked(0.15); sound.error()
  setTimeout(() => {
    if (!sign.up || $('#head').textContent !== words(head)) return
    const e = $('#stamp'); e.hidden = false; sound.thud(); kick(70); stage.shake(0.3)
    if (!reduced) gsap.fromTo(e, { scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.16, ease: 'power3.in' })
  }, 420)
}
/* Skip never skips. It runs, it counts, it loads, and it makes things longer. */
let skipTimer, skips = 0
export function armSkip(sec, on) {
  const b = $('#skip'), low = matchMedia('(max-height:480px) and (orientation:landscape)').matches, at = (x, y) => (b.style.translate = x || y ? `${-innerWidth * x}px ${innerHeight * (low ? y : -y)}px` : '')
  clearTimeout(skipTimer); clearInterval(skipTimer)
  b.hidden = true; b.onclick = null; b.textContent = 'Skip this'; b.classList.remove('loose'); at(0, 0)
  if (!on) return
  const again = (ms) => { skipTimer = setTimeout(() => armSkip(6, on), ms) }
  const run = [
    () => { // the whole world turns over, and stays that way for a while
      b.onclick = null; b.textContent = 'Skipped gravity'; const was = [$('#head').textContent, $('#sub').textContent]; say('You skipped gravity', 'It was holding the website together.'); sound.whoosh(); sound.meltdown(); kick(90)
      gsap.to(stage.view, { roll: Math.PI, duration: 1.1, ease: 'back.inOut(1.2)' })
      skipTimer = setTimeout(() => { b.textContent = 'Undoing…'; sound.whoosh(); if ($('#head').textContent === 'You skipped gravity') say(...was); gsap.to(stage.view, { roll: Math.PI * 2, duration: 1.1, ease: 'back.inOut(1.2)', onComplete: () => (stage.view.roll = 0) }); again(1600) }, 6500)
    },
    () => { b.textContent = 'Nice try'; b.classList.add('loose'); at(coarse ? 0.42 : 0.3, 0.38); sound.hop() },
    () => { at(coarse ? 0.3 : 0.55, 0.12); b.textContent = 'Still no'; sound.hop() },
    () => { let n = 5; b.onclick = null; b.textContent = 'Skip in 5'; skipTimer = setInterval(() => { n--; sound.tick(1 - n / 5); b.textContent = n > 0 ? `Skip in ${n}` : 'Skip in 60'; if (n <= 0) { clearInterval(skipTimer); sound.error(); again(1600) } }, 1000) },
    () => { b.onclick = null; b.textContent = 'Skipping…'; skipTimer = setTimeout(() => { b.textContent = 'Skipped the skip'; sound.error(); again(1800) }, 1800) },
    () => { b.onclick = null; b.textContent = '10 rooms added'; count.total += 10; count.draw(); sound.error(); stage.shake(0.3); again(2200) },
  ]
  skipTimer = setTimeout(() => { b.hidden = false; b.onclick = () => { stats.skips++; tricked(0.08); run[skips++ % run.length]() } }, sec * 1000)
}

/* A big cartoon hand that helps, but only once somebody has been stuck for 8 seconds: tap here, or drag from here to there. */
const hand = { target: null }
if (import.meta.env.DEV) window.__hand = hand
export function point(target, { drag = null, label = '', delay = 8, now = false } = {}) {
  clearTimeout(hand.timer)
  const el = $('#hand')
  el.classList.remove('on')
  hand.target = null
  if (!target) return
  hand.timer = setTimeout(() => {
    Object.assign(hand, { target, drag, t: 0 })
    $('#hand-label').textContent = words(label)
    el.classList.toggle('labelled', !!label)
    el.classList.add('on')
  }, (now ? delay : Math.max(8, delay)) * 1000)
}
export function startHand(stage, center) {
  const el = $('#hand'), p = {}
  addEventListener('pointerdown', () => el.classList.add('held'), true)
  for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => el.classList.remove('held'), true)
  stage.tickers.add((dt) => {
    if (!hand.target) return
    const w = center(hand.target)
    if (!w) return
    stage.project(w, p)
    hand.t += dt
    let x = p.x, y = p.y + (coarse ? Math.min(30, innerHeight * 0.036) : Math.min(48, innerHeight * 0.056)), press = 0
    if (hand.drag) {
      const u = (hand.t % 2) / 2, k = u < 0.2 ? 0 : u < 0.65 ? (u - 0.2) / 0.45 : 1, e = k * k * (3 - 2 * k)
      x += hand.drag[0] * e; y += hand.drag[1] * e; press = u > 0.1 && u < 0.78 ? 1 : 0
      el.style.setProperty('--fade', u > 0.9 ? 0 : 1)
    } else { press = Math.max(0, Math.sin(hand.t * 5.2)); x += (1 - press) * 9; y += (1 - press) * 12; el.style.setProperty('--fade', 1) }
    x = Math.max(12, Math.min(innerWidth - 60, x)); y = Math.min(innerHeight - 44, y)
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(1 - press * 0.1).toFixed(3)})`
  })
}
// Space to keep clear at the bottom, so pop-ups never slide under the bar.
export const foot = () => (innerWidth < 600 && innerHeight > innerWidth ? 148 : innerHeight < 480 ? 12 : 76)
// One pop-up, dropped exactly where you were about to click. It dodges first, and nothing continues until it is answered.
export function nag({ title, body, buttons, x, y, dodge = 1 }) {
  return new Promise((res) => {
    const el = document.createElement('section'), q = (s) => el.querySelector(s)
    el.className = 'pop nag'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', title)
    el.innerHTML = '<header><b></b><i aria-hidden="true"></i><i aria-hidden="true"></i><button class="x" aria-label="Close"></button></header><p></p><footer></footer>'
    q('b').textContent = title; q('p').textContent = body
    for (const t of buttons) { const e = document.createElement('button'); e.textContent = t; q('footer').append(e) }
    $('#popups').append(el)
    const w = el.offsetWidth, h = el.offsetHeight, cx = (v) => Math.max(10, Math.min(innerWidth - w - 10, v)), cy = (v) => Math.max(innerHeight * 0.24, Math.min(innerHeight - h - foot(), v))
    let px = cx(x - w / 2), py = cy(y - h * 0.62), left = dodge, gone = false
    gsap.fromTo(el, { x: px, y: py, scale: 0.3, rotation: -8 }, { scale: 1, rotation: 0, duration: 0.35, ease: 'back.out(2)' })
    sound.pop(); sound.error()
    const flee = () => {
      left--; tricked(0.05); sound.hop()
      px = cx(px + (px + w / 2 > innerWidth / 2 ? -1 : 1) * Math.max(innerWidth * 0.3, w * 0.7)); py = cy(py + (left % 2 ? -1 : 1) * innerHeight * 0.16)
      gsap.to(el, { x: px, y: py, duration: 0.2, ease: 'power3.out' })
    }
    const close = () => { if (gone) return; if (left > 0) return flee(); gone = true; stats.popups++; sound.click(); gsap.to(el, { scale: 0.6, opacity: 0, duration: 0.14, onComplete: () => el.remove() }); res() }
    nag.clear = () => { if (!gone) { gone = true; el.remove(); res() } }
    el.querySelectorAll('button').forEach((e) => { e.onclick = close; e.addEventListener('pointerenter', (v) => v.pointerType === 'mouse' && left > 0 && flee()) })
  })
}
export function setRage(v) { rage = v }
// The counter is no help either. Every trick you fall for adds another room.
const count = { at: 1, total: 8, draw() { const e = $('#room'); e.textContent = `Room ${this.at} of ${this.total}`; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump') } }
export function progress(i, restart) {
  floor = (i - 1) * 0.11; document.body.dataset.room = i
  if (restart) { count.at = 1; count.total = 8 } else { count.at = [1, 1, 3, 2, -4, 1, 90, 8][i - 1]; count.total = [8, 12, 2, 31, 60, 404, 89, 365][i - 1] }
  count.draw()
}

/* Scroll, swipe, press a key, click the cue, or simply wait: every one of them follows the button down. */
export function follow(onProgress) {
  return new Promise((res) => {
    const cue = $('#cue'), ac = new AbortController(), o = { signal: ac.signal, passive: false }
    let target = 0, cur = 0, ty = null, idle = 0
    cue.hidden = false; cue.classList.toggle('up', coarse)
    cue.querySelector('span').textContent = coarse ? 'Swipe up to chase it' : 'Scroll down to chase it'
    const push = (d) => { idle = 0; target = Math.min(1, target + Math.max(-0.05, d)) }
    addEventListener('wheel', (e) => { e.preventDefault(); push((e.deltaY * (e.deltaMode ? 30 : 1)) / 900) }, o)
    addEventListener('touchstart', (e) => { ty = e.touches[0].clientY }, o)
    addEventListener('touchmove', (e) => { e.preventDefault(); const y = e.touches[0].clientY; push((ty - y) / 280); ty = y }, o)
    addEventListener('keydown', (e) => { if (['ArrowDown', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); push(0.5) } }, o)
    cue.onclick = () => push(1)
    const tick = (_, ms) => {
      const dt = Math.min(0.05, ms / 1000)
      idle += dt
      if (idle > (target > 0.05 ? 0.7 : 3)) target = Math.min(1, target + dt * 0.7)
      cur += (target - cur) * (1 - Math.exp(-dt * 5.5))
      if (target >= 1 && cur > 0.99) cur = 1
      if (cur > 0.3) cue.hidden = true
      onProgress(cur)
      if (cur >= 1) { gsap.ticker.remove(tick); ac.abort(); cue.hidden = true; cue.onclick = null; res() }
    }
    gsap.ticker.add(tick)
  })
}
