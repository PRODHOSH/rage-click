// Every sound is synthesised here, so there is nothing to download.
let ctx, master, music, sfx
let muted = false
const noteHz = (n) => 440 * 2 ** ((n - 69) / 12)

export function startAudio() {
  if (ctx) { ctx.resume(); return }
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  ctx = new AC()
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.ratio.value = 12
  master = ctx.createGain()
  master.gain.value = muted ? 0 : 0.55
  master.connect(limiter).connect(ctx.destination)
  music = ctx.createGain()
  music.gain.value = 0.2
  sfx = ctx.createGain()
  sfx.gain.value = 0.8
  const room = ctx.createConvolver()
  room.buffer = impulse(1.8)
  const wet = ctx.createGain()
  wet.gain.value = 0.32
  music.connect(master)
  sfx.connect(master)
  music.connect(room)
  sfx.connect(room)
  room.connect(wet).connect(master)
  schedule()
}

function impulse(sec) {
  const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3
  }
  return b
}

export function setMuted(v) {
  muted = v
  if (ctx) master.gain.setTargetAtTime(v ? 0 : 0.55, ctx.currentTime, 0.05)
}
export const isMuted = () => muted

// The music volume prank lives here. Capped, so 99% annoys without hurting.
export function setMusic(v) { if (ctx) music.gain.setTargetAtTime(v, ctx.currentTime, 0.15) }

let rate = 1, detune = 0
export function setTempo(r, d = 0) { rate = r; detune = d }

// Jingle Bells and Deck the Halls (both public domain) on a music box: [midi, beats]
const A = [[76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],[77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[76,1],[74,1],[74,1],[76,1],[74,2],[79,2]]
const B = [[79,1.5],[77,.5],[76,1],[74,1],[72,1],[74,1],[76,1],[72,1],[74,.5],[76,.5],[77,.5],[74,.5],[76,1.5],[74,.5],[72,1],[71,1],[72,2],[0,2]]
const song = [...A, ...B]
let at = 0, i = 0
function schedule() {
  at = ctx.currentTime + 0.1
  setInterval(() => {
    if (ctx.state !== 'running') { at = ctx.currentTime + 0.1; return }
    while (at < ctx.currentTime + 0.3) {
      const [n, b] = song[i % song.length]
      const beat = 0.34 / rate
      if (n) {
        box(n + 12, at, 0.5)
        if (b >= 1) box(n - 12, at, 0.22)
      }
      at += b * beat
      i++
    }
  }, 90)
}
function box(n, t, v) {
  for (const [m, g, d] of [[1, 1, 1.3], [3.01, 0.22, 0.5], [6.2, 0.07, 0.18]]) {
    const o = ctx.createOscillator(), a = ctx.createGain()
    o.frequency.value = noteHz(n) * m
    o.detune.value = detune + (Math.random() - 0.5) * 6
    a.gain.setValueAtTime(0, t)
    a.gain.linearRampToValueAtTime(v * g, t + 0.004)
    a.gain.exponentialRampToValueAtTime(0.0008, t + d)
    o.connect(a).connect(music)
    o.start(t)
    o.stop(t + d + 0.05)
  }
}

function tone(type, from, to, dur, vol, delay = 0) {
  if (!ctx) return
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
  o.connect(g).connect(sfx)
  o.start(t)
  o.stop(t + dur + 0.02)
}
function noise(freq, q, dur, vol, type = 'bandpass', to = freq, delay = 0) {
  if (!ctx) return
  const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0)
  for (let k = 0; k < n; k++) d[k] = Math.random() * 2 - 1
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = b
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(freq, t)
  f.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
  s.connect(f).connect(g).connect(sfx)
  s.start(t)
}

const r = (a, b) => a + Math.random() * (b - a)
export const sound = {
  click: () => { noise(2600, 2, 0.03, 0.35); tone('square', 190, 90, 0.03, 0.08) },
  hop: () => tone('sine', r(280, 340), r(620, 760), 0.13, 0.3),
  land: () => { tone('sine', 170, 60, 0.12, 0.5); noise(500, 0.8, 0.07, 0.25) },
  thud: () => { tone('sine', 110, 34, 0.35, 0.9); noise(220, 0.6, 0.2, 0.5, 'lowpass') },
  whoosh: () => noise(400, 0.9, 0.6, 0.4, 'bandpass', 2400),
  fall: () => tone('sine', 900, 130, 1.0, 0.18),
  bite: () => { noise(1700, 0.8, 0.09, 0.7); noise(900, 0.8, 0.12, 0.5, 'bandpass', 500, 0.05); noise(2300, 1, 0.05, 0.4, 'bandpass', 1200, 0.11) },
  pop: () => { tone('sine', r(380, 460), r(900, 1100), 0.07, 0.35); noise(3000, 1, 0.02, 0.2) },
  error: () => { tone('square', 220, 220, 0.12, 0.12); tone('square', 165, 165, 0.2, 0.12, 0.13) },
  good: () => [79, 84, 88].forEach((n, k) => tone('triangle', noteHz(n), noteHz(n), 0.4, 0.2, k * 0.08)),
  twang: () => { tone('sawtooth', 240, 110, 0.25, 0.12); tone('sine', 120, 320, 0.3, 0.3) },
  zap: () => { for (let k = 0; k < 5; k++) noise(r(1800, 4200), 3, 0.04, 0.4, 'bandpass', 900, k * 0.05) },
  print: () => { for (let k = 0; k < 14; k++) noise(1500, 5, 0.05, 0.22, 'bandpass', 1300, k * 0.09) },
  smash: () => { noise(3200, 0.6, 0.09, 0.45); tone('square', 120, 50, 0.08, 0.2) },
  puff: () => noise(700, 0.5, 0.4, 0.5, 'lowpass', 160),
  train: () => { tone('sawtooth', 415, 410, 0.55, 0.07); tone('sawtooth', 523, 518, 0.55, 0.07); tone('sawtooth', 622, 616, 0.55, 0.06) },
  fanfare: () => [72, 76, 79, 84, 88, 91].forEach((n, k) => tone('triangle', noteHz(n), noteHz(n), 1.1, 0.17, k * 0.1)),
  meltdown: () => tone('triangle', 620, 70, 1.3, 0.3),
  tick: (p = 0) => tone('triangle', 300 + p * 900, 340 + p * 1000, 0.06, 0.22),
}
