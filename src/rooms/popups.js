import * as THREE from 'three'
import gsap from 'gsap'
import { wait, burst, rand } from '../common.js'
import { mat, mesh, prop } from '../assets.js'
import { makeGift, makeElf } from '../actors.js'
import { say, fail, sub, stats, addRage, tricked, foot } from '../ui.js'
import { sound } from '../audio.js'

// title, body, [buttons]
const POPS = [
  ['Before you go', 'Are you sure you don’t want to not unsubscribe?', ['Yes, no', 'No, yes']],
  ['Cookies again', 'You ate our cookies. Would you like to accept the crumbs?', ['Accept', 'Also accept']],
  ['Rate this pop-up', 'How was the pop-up you just closed?', ['Good', 'Very good']],
  ['Notifications', 'Santa would like to know when you are sleeping.', ['Allow', 'He knows']],
  ['Congratulations', 'You are our 1st visitor this second. Claim your elf.', ['Claim', 'Keep the elf']],
  ['Update ready', 'Christmas 2026.2 will install in the middle of dinner.', ['Now', 'During dessert']],
  ['Low battery', 'Your reindeer is at 4%. Plug it in.', ['Where', 'Never mind']],
  ['Chat with us', 'Kevin is typing. Kevin has been typing since November.', ['Wait', 'Keep waiting']],
  ['Newsletter', 'Get one email a year. We send it every eleven minutes.', ['Subscribe', 'Subscribe later']],
  ['Location', 'Allow this site to use your chimney?', ['While using', 'Always']],
  ['Are you still there', 'We noticed you were trying to leave.', ['I was', 'I still am']],
  ['Survey', 'How annoyed are you, from 8 to 10?', ['8', '10']],
  ['Password expired', 'Your new password must contain a carol.', ['Sing', 'Hum']],
  ['Warning', 'You have closed too many warnings.', ['Sorry', 'Not sorry']],
]
export default {
  color: '#86dbbb', ink: '#0b3a2b', hole: { x: 0, z: 2.6, r: 1.1 }, cake: ['#fff6ea', '#2f7d60', '#d9f5e8', '#2f7d60', '#1b2a66'],
  light: { key: 3.3, env: 0.75, fill: 0.95, rim: 0.9, exposure: 1, bloom: 0.08 },
  view: { pw: 5.7, y: 2.0, w: 5.2, h: 5.7, pitch: 0.1 },
  land: [-1.05, 2.4],
  build(r) {
    const g = r.shell.group
    for (let i = -7; i < 8; i++) { const t = prop('track', 1.6); t.position.set(i * 1.895 - 0.9, 0, -0.5); g.add(t) }
    r.train = new THREE.Group(); const tr = prop('train', 3.1); tr.position.y = 0.1; r.train.add(tr); r.train.position.set(-14, 0.03, -0.5); g.add(r.train)
    r.gifts = [['A', -2.1, -1.9, 2.3], ['B', -0.2, -2.1, 2.6], ['A', 1.9, -1.8, 2.5], ['B', 3.3, -1.5, 2], ['A', -3.7, -1.5, 1.9]].map(([k, x, z, s]) => { const q = makeGift(k); q.root.position.set(x, 0, z); q.root.scale.setScalar(s); q.root.rotation.y = x * 0.2; g.add(q.root); q.s = s; return q })
    r.elf = makeElf(); r.elf.root.scale.setScalar(1.35); r.elf.root.position.set(2.5, 0, 1.0); r.elf.root.rotation.y = -0.45; g.add(r.elf.root)
    const b1 = prop('bow', 3); b1.position.set(-4.6, 2.4, -4); g.add(b1); const b2 = prop('bow', 2.4); b2.position.set(4.8, 3, -4); g.add(b2)
    const sk = prop('sack', 1.6); sk.position.set(-5.2, 0, -1.8); g.add(sk)
    r.tick = (dt, t) => { r.elf.head.rotation.z = Math.sin(t * 2) * 0.08; r.elf.root.position.y = Math.abs(Math.sin(t * 3)) * 0.05; r.gifts.forEach((q, i) => (q.root.rotation.z = q.excited ? Math.sin(t * 40 + i) * 0.03 : 0)) }
  },
  async run(r, ctx) {
    const b = ctx.button, g = r.shell.group, layer = document.querySelector('#popups')
    say('Your presents have arrived', 'Please stand clear of the train.')
    b.setText('Don’t open them'); sound.train()
    gsap.to(r.train.position, { x: 14, duration: 3.6, ease: 'none' })
    for (let i = 0; i < 10; i++) { ctx.stage.shake(0.1); await wait(0.2) }
    r.gifts.forEach((q) => (q.excited = true))
    await wait(0.7)
    let open = [], z = 0, k = 0, closed = 0, res, over = false, pile = 0, drop
    const solved = new Promise((q) => (res = q))
    const status = () => { if (closed >= 9 && !pile) return; pile ? sub(`${closed} closed, ${open.length} open.`) : say('Close the pop-\u2060ups to continue', `${closed} closed, ${open.length} open.`) }
    const spawn = (from) => {
      if (over) return
      const [t, body, btns] = POPS[k++ % POPS.length], el = document.createElement('section')
      el.className = 'pop'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', t)
      el.innerHTML = `<header><b></b><i aria-hidden="true"></i><i aria-hidden="true"></i><button class="x" aria-label="Close"></button></header><p></p><footer></footer>`
      el.querySelector('b').textContent = t; el.querySelector('p').textContent = body
      btns.forEach((q) => { const e = document.createElement('button'); e.textContent = q; el.querySelector('footer').append(e) })
      layer.append(el)
      const w = el.offsetWidth, h = el.offsetHeight, top = innerHeight * 0.24, x = rand(12, Math.max(14, innerWidth - w - 12)), y = rand(top, Math.max(top + 4, innerHeight - h - foot()))
      const gift = from ?? r.gifts[k % r.gifts.length], p = ctx.stage.project(gift.root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.9, 0)))
      gsap.killTweensOf(gift.lid.rotation)
      gsap.timeline().to(gift.lid.rotation, { x: -1.5, duration: 0.12 }).to(gift.lid.rotation, { x: 0, duration: 0.5, delay: 0.25, ease: 'bounce.out' })
      gsap.fromTo(el, { x: p.x - w / 2, y: p.y - h / 2, scale: 0.05, rotation: rand(-30, 30) }, { x, y, scale: 1, rotation: rand(-2.5, 2.5), duration: 0.4, ease: 'back.out(1.5)' })
      sound.pop()
      open.push(el)
      let ran = k % 2 === 0
      const x$ = el.querySelector('.x')
      const flee = () => { if (!ran || over) return; ran = false; gsap.to(el, { x: rand(12, Math.max(14, innerWidth - w - 12)), y: rand(top, Math.max(top + 4, innerHeight - h - foot())), duration: 0.25, ease: 'power3.out' }); sound.hop() }
      x$.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && flee())
      const shut = () => {
        if (el.dead || over) return
        el.dead = true; closed++; stats.popups++; sound.click()
        open = open.filter((q) => q !== el)
        gsap.to(el, { scale: 0.6, opacity: 0, duration: 0.14, onComplete: () => el.remove() })
        if (pile) { status(); if (--pile === 0) drop(); return }
        if (closed === 9) finale()
        if (closed >= 9) return
        const n = open.length < 7 ? (closed % 3 === 2 ? 1 : 2) : 1
        for (let i = 0; i < n; i++) gsap.delayedCall(0.1 + i * 0.13, spawn)
        gsap.delayedCall(0.35, () => !over && status())
      }
      x$.onclick = () => (ran && ctx.touch ? flee() : shut())
      el.querySelectorAll('footer button').forEach((q) => { q.onclick = shut; if (k % 4 === 1) { ran = true; q.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && flee()) } })
      el.style.zIndex = ++z
      el.addEventListener('pointerdown', () => (el.style.zIndex = ++z))
    }
    const finale = async () => {
      if (over === 'x') return
      gsap.killTweensOf(spawn)
      say('Kevin can fix this', 'He has found a button called Close all.')
      sound.good(); gsap.to(r.elf.root.rotation, { y: '+=6.283', duration: 0.6 })
      await wait(1.6)
      say('That was Open all', 'Sorry. Kevin is sorry.')
      for (let i = 0; i < (ctx.touch ? 12 : 20); i++) { spawn(r.gifts[i % 5]); addRage(0.02); await wait(0.055) }
      ctx.stage.shake(0.6); await wait(1.4); if (over) return
      say('Close them all again', `${open.length} open.`); tricked(0.1)
      await new Promise((q) => { drop = q; pile = 5 }); if (over) return
      over = 'x'
      sound.fall()
      ;[...layer.children].forEach((e, i) => gsap.to(e, { y: innerHeight + 400, rotation: rand(-70, 70), duration: rand(0.7, 1.2), delay: i * 0.02, ease: 'power2.in', onComplete: () => e.remove() }))
      await wait(1.1); sound.thud(); ctx.stage.shake(0.8)
      await wait(0.5); res()
    }
    for (let i = 0; i < 3; i++) { spawn(); await wait(0.25) }
    status()
    ctx.skip(12, () => { over = 'x'; layer.replaceChildren(); res() })
    await solved
    r.gifts.forEach((q) => (q.excited = false))
    layer.replaceChildren()
    fail('That does not count', 'They fell off. You closed nothing.')
    await wait(1.9)
  },
}
