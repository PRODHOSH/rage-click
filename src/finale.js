import * as THREE from 'three'
import gsap from 'gsap'
import { mat, mesh, prop, box, sign, shadowed } from './assets.js'
import { makeDesk, makeSanta } from './actors.js'
import { wait, burst, rand, makeSnow } from './common.js'
import { say, stats } from './ui.js'
import { sound, setMusic } from './audio.js'

const SW = 1600, SH = 1000, BAR = 62
// What Santa sees: the site you just finished, in his browser, not responding.
function screenshot(canvas, c) {
  const x = c.getContext('2d'), a = canvas.width / canvas.height, h = SH - BAR, w = SW
  x.fillStyle = '#a30f1d'; x.fillRect(0, 0, SW, SH)
  const k = Math.max(w / canvas.width, h / canvas.height)
  x.drawImage(canvas, (w - canvas.width * k) / 2, BAR + (h - canvas.height * k) / 2, canvas.width * k, canvas.height * k)
  x.fillStyle = '#1c5a37'; x.fillRect(0, 0, SW, BAR)
  x.fillStyle = '#fff'; x.font = '600 28px "Atkinson Hyperlegible Next Variable"'; x.textBaseline = 'middle'
  x.fillText('Merry_Christmas_v99 final Final_html (Not Responding)', 24, BAR / 2 + 2)
  ;[0, 1, 2].forEach((i) => { x.fillStyle = '#e9e2d0'; x.fillRect(SW - 156 + i * 48, 13, 38, 36); x.strokeStyle = '#1c1c1c'; x.lineWidth = 3; x.beginPath(); const l = SW - 146 + i * 48; if (i === 0) { x.moveTo(l, 40); x.lineTo(l + 18, 40) } else if (i === 1) x.rect(l, 22, 18, 18); else { x.moveTo(l, 22); x.lineTo(l + 18, 40); x.moveTo(l + 18, 22); x.lineTo(l, 40) } x.stroke() })
}

/* Builds Santa's office ahead of time and returns the function that reveals it. */
export async function prepareFinale(ctx) {
  const { stage } = ctx, renderer = stage.renderer, L = stage.lens.uniforms
  const pic = document.createElement('canvas'); pic.width = SW; pic.height = SH
  const tex = new THREE.CanvasTexture(pic); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16
  const s = new THREE.Scene()
  s.background = new THREE.Color('#173d30'); s.environment = stage.scene.environment; s.environmentIntensity = 0.32
  const desk = makeDesk(tex); s.add(desk.root)
  const floorY = -2.7
  const wall = mesh(new THREE.PlaneGeometry(40, 18), mat('#1b4a3a', 0.95)); wall.position.set(0, 4, -3.4); s.add(wall)
  for (let i = -20; i <= 20; i++) { const b = box(0.05, 3.4, 0.06, 0.02, mat('#143b2e', 0.8), 1); b.position.set(i * 0.95, -1, -3.35); s.add(b) }
  const rail = box(40, 0.12, 0.14, 0.03, mat('#143b2e', 0.7), 1); rail.position.set(0, 0.72, -3.32); s.add(rail)
  const floor = mesh(new THREE.PlaneGeometry(40, 30).rotateX(-Math.PI / 2), mat('#5b2f18', 0.75)); floor.position.y = floorY; s.add(floor)
  const rug = mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.06, 80), mat('#a32230', 0.98, { sheen: 1 })); rug.position.set(1, floorY + 0.03, 2); s.add(rug)
  // Window with snow
  const win = new THREE.Group(), fr = mat('#efe3cb', 0.6)
  const night = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.9), new THREE.MeshBasicMaterial({ color: '#29468c' })); win.add(night)
  for (const [x, y, w, h] of [[0, 1.5, 2.8, 0.16], [0, -1.5, 3, 0.2], [-1.32, 0, 0.16, 3], [1.32, 0, 0.16, 3], [0, 0, 0.08, 3], [0, 0.2, 2.6, 0.08]]) { const q = box(w, h, 0.16, 0.03, fr, 1); q.position.set(x, y, 0.05); win.add(q) }
  win.position.set(-4.1, 2.8, -3.3); s.add(win)
  const put = (n, k, x, y, z, ry = 0) => { const p = prop(n, k); p.position.set(x, y, z); p.rotation.y = ry; s.add(p); return p }
  put('tree', 1.65, 4.9, floorY, -1.5, 0.6)
  put('giftA_base', 1.9, 3.7, floorY, -0.6, 0.4); put('giftA_lid', 1.9, 3.7, floorY, -0.6, 0.4); put('giftB_base', 2, 5.9, floorY, 0.2, 0.9); put('giftB_lid', 2, 5.9, floorY, 0.2, 0.9)
  put('sack', 1.7, -5.2, floorY, -1.6, 0.3); put('elf_body', 0.62, -2.75, 0, -0.45, 0.5); const elfH = put('elf_head', 0.62, -2.75, 0, -0.45, 0.5)
  put('stocking', 2, 2.1, 1.9, -3.2); put('stocking', 2, 3, 1.75, -3.2, 0.1); put('giftC', 1.5, -2.3, 0, 0.55, 0.6)
  const plate = mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.05, 40), mat('#fdf6ee', 0.3, { clearcoat: 1 })); plate.position.set(-2.3, 0.03, 1.02)
  s.add(plate)
  const mug = mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 32), mat('#c8202f', 0.3, { clearcoat: 1 })); mug.position.set(-1.78, 0.17, 0.25); s.add(mug)
  const shade = mesh(new THREE.CylinderGeometry(0.2, 0.42, 0.42, 40, 1, true), new THREE.MeshStandardMaterial({ color: '#ffcf87', emissive: '#ffa94a', emissiveIntensity: 1.3, side: THREE.DoubleSide })); shade.position.set(2.75, 1.15, -0.75); shade.castShadow = false
  const stem = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 10), mat('#e7b549', 0.3, { metalness: 1 })); stem.position.set(2.75, 0.5, -0.75)
  const lb = mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.06, 32), mat('#e7b549', 0.3, { metalness: 1 })); lb.position.set(2.75, 0.03, -0.75); s.add(shade, stem, lb)
  const lamp = new THREE.PointLight('#ffb566', 16, 9, 1.8); lamp.position.set(2.75, 1.2, -0.35); s.add(lamp)
  const scr = new THREE.PointLight('#ffb3b0', 7, 5, 2); scr.position.set(-0.35, 1.5, 0.7); s.add(scr)
  const key = new THREE.DirectionalLight('#ffe2bd', 1.7); key.position.set(-4, 7, 7); key.castShadow = true; key.shadow.mapSize.setScalar(stage.low ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -5, far: 24 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 5; s.add(key)
  const moon = new THREE.DirectionalLight('#6f8dff', 0.9); moon.position.set(-7, 5, -1); s.add(moon)
  // The man himself.
  const santa = makeSanta(); santa.root.scale.setScalar(1.85); santa.root.position.set(1.95, -1.32, 1.05); santa.root.rotation.y = -0.98; s.add(santa.root)
  // His sculpted pose is a wave. Find the glove, then aim that arm at the desk and put the mouse where it lands.
  const geo = santa.body.geometry.attributes, sh = santa.armR.position, far = []
  for (let i = 0; i < geo.position.count; i++) if (geo.skinIndex.getY(i) === 2 && geo.skinWeight.getY(i) > 0.95) { const q = new THREE.Vector3().fromBufferAttribute(geo.position, i).sub(sh); far.push([q.length(), q]) }
  far.sort((a, b) => b[0] - a[0]); far.length = Math.max(1, Math.floor(far.length * 0.25))
  const glove = far.reduce((a, [, q]) => a.add(q), new THREE.Vector3()).divideScalar(far.length), len = glove.length(), dir = glove.clone().normalize()
  const down = Math.min(0.85, (santa.root.position.y + sh.y * 1.85 - 0.26) / (len * 1.85))
  const fwd = Math.sqrt(1 - down * down)
  const aimAt = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(dir, new THREE.Vector3(x, y, z).normalize())
  const qSlam = aimAt(-0.12, -down, fwd), qUp = aimAt(-0.3, 0.75, 0.55), qRest = new THREE.Quaternion()
  santa.armR.quaternion.copy(qSlam); s.updateMatrixWorld(true)
  const hand = santa.armR.localToWorld(glove.clone())
  if (hand.z > 1.2) { santa.root.position.z -= hand.z - 1.2; hand.z = 1.2 }
  desk.mouse.position.set(hand.x, 0, hand.z); desk.mouse.rotation.y = -0.98
  const steam = new THREE.Group(); s.add(steam)
  const puffs = Array.from({ length: 10 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0.8, roughness: 1 })); steam.add(m); return { m, p: i / 10, side: i % 2 ? 1 : -1 } })

  // Compile now, so the pull-back never stutters.
  await renderer.compileAsync(s, stage.camera).catch(() => {})

  return async () => {
  document.querySelector('#copy').classList.add('gone')
  document.body.classList.add('office')
  stage.frame(0.001)
  screenshot(renderer.domElement, pic); tex.needsUpdate = true

  // 3. Camera starts with the picture filling the viewport, so nothing seems to change.
  const v = stage.view, center = desk.screen.getWorldPosition(new THREE.Vector3())
  const inner = desk.SH * (1 - BAR / SH), cover = Math.min(inner, desk.SW / stage.aspect)
  Object.assign(v, { x: center.x, y: center.y - (desk.SH * BAR) / SH / 2, z: center.z, w: 0.001, h: cover, pitch: 0, yaw: 0, zoom: 1, px: 0, roll: 0 })
  L.uWash.value = 0
  stage.key.visible = stage.rim.visible = stage.fill.visible = false
  stage.renderPass.scene = s
  stage.light.exposure = 1; stage.light.bloom = 0.2
  let calm = false, beat = 0
  stage.tickers.add((dt, t) => {
    s.environmentIntensity = 0.32
    if (!calm) {
      beat += dt * 7.5
      const h = Math.sin(beat), hit = Math.max(0, h)
      santa.armR.quaternion.slerpQuaternions(qSlam, qUp, hit * hit * (3 - 2 * hit)); santa.armL.rotation.set(-0.75 - hit * 0.5, 0, 0.2)
      santa.head.rotation.set(0.1 + hit * 0.12, Math.sin(t * 9) * 0.1, Math.sin(t * 13) * 0.05)
      santa.root.position.y = -1.32 + hit * 0.06
      santa.root.rotation.z = Math.sin(t * 11) * 0.02
      desk.mouse.position.y = Math.max(0, -h) * 0.05; desk.mouse.rotation.y = -0.98 + Math.sin(t * 17) * 0.12
      desk.mon.rotation.z = Math.sin(t * 23) * 0.004
      if (Math.sin(beat - dt * 7.5) > 0 && h <= 0 && stage.officeLoud) { sound.smash(); stage.shake(0.13) }
    } else {
      const e = Math.min(1, dt * 4)
      santa.armR.quaternion.slerp(qRest, e); santa.armR.rotation.z += Math.sin(t * 6) * 0.012; santa.armL.rotation.x += (0 - santa.armL.rotation.x) * e
      santa.head.rotation.y += (0.75 - santa.head.rotation.y) * e; santa.head.rotation.x += (Math.sin(t * 1.6) * 0.03 - santa.head.rotation.x) * e; santa.head.rotation.z *= 0.95
      desk.mouse.position.y = 0
    }
    elfH.rotation.y = 0.5 + Math.sin(t * 2) * 0.12
    const hp = santa.head.getWorldPosition(new THREE.Vector3())
    puffs.forEach((p) => { p.p = (p.p + dt * 0.8) % 1; const d = calm ? 0 : 1, a = santa.root.rotation.y; p.m.position.set(hp.x + Math.cos(a) * p.side * (0.75 + p.p * 0.8), hp.y + 0.65 + p.p * 0.55, hp.z - Math.sin(a) * p.side * (0.75 + p.p * 0.8)); p.m.scale.setScalar(d * (0.35 + p.p * 1.2)); p.m.material.opacity = 0.75 * (1 - p.p) })
  })
  santa.angry(1)
  setMusic(0)
  await wait(0.15)
  sound.whoosh()
  stage.officeLoud = true
  const P = stage.portrait
  gsap.to(v, { x: P ? 0.95 : 0.95, y: P ? 0.95 : 1.3, z: 0.2, yaw: P ? -0.3 : -0.36, pitch: 0.13, w: P ? 4.6 : 8.6, h: P ? 7.4 : 6.9, px: 1.6, duration: 2.6, ease: 'power2.inOut' })
  await wait(2)
  ctx.ink('#fff3e2')
  document.querySelector('#copy').classList.remove('gone')
  say('You were on Santa’s computer', 'You were his mouse pointer. He was the one rage clicking.')
  await wait(3.4)
  calm = true; stage.officeLoud = false
  santa.angry(-0.35)
  setMusic(0.16)
  say('Merry Christmas from Santa', 'He says sorry for all the clicking. Here is your receipt.')
  sound.print()
  if (!P) gsap.to(v, { x: 2.35, duration: 1.4, ease: 'power2.inOut' })
  await wait(0.7)
}
}
