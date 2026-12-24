import * as THREE from 'three'
import gsap from 'gsap'
import { mat, shadowed, mesh, prop } from './assets.js'

export const H = 12, SLAB = 3.4, FRONT = 5.6, BACK = -4.2, HW = 24
export const wait = (s) => new Promise((r) => gsap.delayedCall(s, r))
export const done = (tl) => new Promise((r) => tl.eventCallback('onComplete', r))
export const rand = (a, b) => a + Math.random() * (b - a)
export const pickOne = (a) => a[Math.floor(Math.random() * a.length)]
export const clamp = THREE.MathUtils.clamp

// One floor of the building: a seamless studio backdrop standing on a slice of cake.
export function makeShell({ index, color, hole, cake = ['#fff6ea', '#7a3b1f', '#f7d9a8', '#7a3b1f', '#b3121f'], icing = '#ffffff', rough = 0.92 }) {
  const g = new THREE.Group()
  g.position.y = -index * H
  const m = mat(color, rough, { side: THREE.DoubleSide, sheen: 0 })
  const R = 2.6, cove = BACK + R
  const s = new THREE.Shape([new THREE.Vector2(-HW, -FRONT), new THREE.Vector2(HW, -FRONT), new THREE.Vector2(HW, -cove), new THREE.Vector2(-HW, -cove)])
  if (hole) s.holes.push(new THREE.Path().absarc(hole.x, -hole.z, hole.r, 0, Math.PI * 2, true))
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(s, 48).rotateX(-Math.PI / 2), m)
  floor.receiveShadow = true
  // Curved wall
  const prof = []
  for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI / 2; prof.push([cove - Math.sin(a) * R, R - Math.cos(a) * R, 0]) }
  prof.push([BACK, H - SLAB + 0.2])
  const pos = [], nor = [], ind = []
  prof.forEach(([z, y], i) => {
    const a = Math.min(1, i / 20) * Math.PI / 2
    for (const x of [-HW, HW]) { pos.push(x, y, z); nor.push(0, Math.cos(a), Math.sin(a)) }
    if (i) { const k = i * 2; ind.push(k - 2, k - 1, k, k - 1, k + 1, k) }
  })
  const wg = new THREE.BufferGeometry()
  wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  wg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  wg.setIndex(ind)
  const wall = new THREE.Mesh(wg, mat(color, rough, { side: THREE.FrontSide, sheen: 0 }))
  wall.receiveShadow = true
  g.add(floor, wall)
  // Cake edge
  let y = 0
  const th = [0.42, 0.95, 0.36, 0.95, SLAB - 2.68]
  cake.forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(HW * 2, th[i], 0.5), mat(c, 0.95))
    b.position.set(0, y - th[i] / 2 - 0.03, FRONT - 0.25 - i * 0.015)
    y -= th[i]
    g.add(b)
  })
  const d = new THREE.Shape()
  d.moveTo(-HW, 0.02)
  d.lineTo(HW, 0.02)
  let x = HW
  while (x > -HW) { const w = rand(0.34, 0.8), dep = rand(0.3, 0.95); d.bezierCurveTo(x, -dep * 1.3, x - w, -dep * 1.3, x - w, -0.24); x -= w + 0.05; d.lineTo(Math.max(-HW, x), -0.24) }
  const drip = new THREE.Mesh(new THREE.ExtrudeGeometry(d, { depth: 0.1, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 4, curveSegments: 8 }), mat(icing, 0.35, { clearcoat: 0.6 }))
  drip.position.set(0, -0.02, FRONT)
  g.add(drip)
  const under = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, FRONT - BACK).rotateX(Math.PI / 2), mat(cake[4], 0.95))
  under.position.set(0, -SLAB, (FRONT + BACK) / 2)
  g.add(under)
  let lid = null
  if (hole) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(hole.r, hole.r, SLAB, 48, 1, true), mat(new THREE.Color(color).multiplyScalar(0.55), 0.95, { side: THREE.BackSide }))
    shaft.position.set(hole.x, -SLAB / 2, hole.z)
    g.add(shaft)
    lid = new THREE.Group()
    const l = new THREE.Mesh(new THREE.CylinderGeometry(hole.r + 0.004, hole.r + 0.004, 0.1, 48), m)
    l.receiveShadow = true
    l.position.set(0, -0.0505, hole.r)
    lid.add(l)
    lid.position.set(hole.x, 0, hole.z - hole.r)
    g.add(lid)
  }
  return {
    group: g, hole, lid, wallMat: wall.material, floorMat: m, y: -index * H,
    openLid: () => gsap.to(lid.rotation, { x: 1.65, duration: 0.35, ease: 'back.out(1.6)' }),
    closeLid: () => gsap.to(lid.rotation, { x: 0, duration: 0.3 }),
  }
}

/* Snow that belongs to one room. */
export function makeSnow(n = 260, area = [14, 7, 7], size = 0.035, color = '#ffffff') {
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.9, emissive: color, emissiveIntensity: 0.25 }), n)
  const f = Array.from({ length: n }, () => ({ x: rand(-area[0] / 2, area[0] / 2), y: rand(0, area[1]), z: rand(-area[2] / 2, area[2] / 2), v: rand(0.35, 0.9), p: rand(0, 9), s: rand(0.5, 1.4) }))
  const m = new THREE.Matrix4()
  im.frustumCulled = false
  im.speed = 1
  im.update = (dt, t) => {
    f.forEach((q, i) => {
      q.y -= q.v * dt * im.speed
      if (q.y < 0) q.y = area[1]
      m.makeScale(q.s, q.s, q.s).setPosition(q.x + Math.sin(t * 0.7 + q.p) * 0.18, q.y, q.z)
      im.setMatrixAt(i, m)
    })
    im.instanceMatrix.needsUpdate = true
  }
  return im
}

/* A burst of anything: crumbs, snow, paper. */
export function burst(parent, at, { n = 22, colors = ['#ffffff'], size = 0.05, speed = 3, up = 2.5, life = 1.1, g = 9, floor = 0 } = {}) {
  const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(size, 0), new THREE.MeshStandardMaterial({ roughness: 0.85 }), n)
  const c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3()
  const f = Array.from({ length: n }, (_, i) => { im.setColorAt(i, c.set(pickOne(colors))); return { p: at.clone(), v: new THREE.Vector3(rand(-1, 1), rand(0.1, 1), rand(-0.6, 1)).normalize().multiplyScalar(rand(0.4, 1) * speed).add(new THREE.Vector3(0, up * Math.random(), 0)), r: rand(0, 6), k: rand(0.5, 1.5) } })
  im.castShadow = true
  im.frustumCulled = false
  parent.add(im)
  let t = 0
  const step = (_, dms) => {
    const dt = Math.min(0.05, dms / 1000)
    t += dt
    f.forEach((o, i) => {
      o.v.y -= g * dt
      o.p.addScaledVector(o.v, dt)
      if (o.p.y < floor + size) { o.p.y = floor + size; o.v.y *= -0.3; o.v.x *= 0.6; o.v.z *= 0.6 }
      const k = o.k * clamp((life - t) / 0.35, 0, 1)
      m.compose(o.p, q.setFromEuler(e.set(o.r + t * 6, o.r, t * 4)), s.setScalar(k))
      im.setMatrixAt(i, m)
    })
    im.instanceMatrix.needsUpdate = true
    if (t > life) { gsap.ticker.remove(step); parent.remove(im); im.dispose(); im.geometry.dispose(); im.material.dispose() }
  }
  gsap.ticker.add(step)
}

/* Small 3D push button used for in-world choices. */
export { mesh, prop, mat, shadowed }
