import { stats, words } from './ui.js'
const W = 1080, HH = 1920
const line = (x, a, b, y) => {
  x.textAlign = 'left'; x.fillText(a, 170, y); x.textAlign = 'right'; x.fillText(b, W - 170, y)
  const l = x.measureText(a).width, r = x.measureText(b).width; x.textAlign = 'left'
  let p = 170 + l + 14, end = W - 170 - r - 14; const d = x.measureText('.').width
  x.globalAlpha = 0.35; while (p + d < end) { x.fillText('.', p, y); p += d } x.globalAlpha = 1
}
const verdict = (c) => (c < 60 ? 'Suspiciously calm' : c < 110 ? 'Mildly festive' : c < 170 ? 'Visibly upset' : c < 260 ? 'Needs a mince pie' : 'Coal, but earned')
export async function drawReceipt(name) {
  await Promise.all(['400 60px Caprasimo', '700 40px "Courier Prime"', '400 40px "Courier Prime"'].map((f) => document.fonts.load(f)))
  const c = document.createElement('canvas'); c.width = W; c.height = HH
  const x = c.getContext('2d')
  x.fillStyle = '#a30f1d'; x.fillRect(0, 0, W, HH)
  // Torn paper
  x.fillStyle = '#fdf8ee'; x.beginPath(); x.moveTo(90, 130)
  for (let i = 0; i <= 30; i++) x.lineTo(90 + i * 30, 130 + (i % 2 ? 0 : 18))
  for (let i = 30; i >= 0; i--) x.lineTo(90 + i * 30, 1770 + (i % 2 ? 18 : 0))
  x.fill()
  x.fillStyle = '#1d1512'; x.textBaseline = 'middle'; x.textAlign = 'center'
  x.font = '400 104px Caprasimo'; x.fillText('Rage Receipt', W / 2, 262)
  x.font = '400 34px "Courier Prime"'
  x.fillText('Merry_Christmas_v99 final Final_html', W / 2, 356)
  x.fillText(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + (name ? `, served to ${name}` : ''), W / 2, 404)
  const sec = Math.round((stats.end - stats.start) / 1000)
  x.font = '400 38px "Courier Prime"'
  const rows = [['Rooms passed', '0 of 8'], [words('Rage clicks'), stats.clicks], ['Time you will not get back', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`], ['Cookies rejected', stats.bites + ' bites'], ['Pop-ups closed', stats.popups], ['Times you were tricked', stats.tricked], ['Christmases missed', stats.missed], ['Volume', '99%'], ['Cards opened', '1']]
  rows.forEach(([a, b], i) => line(x, a, String(b), 510 + i * 63))
  x.fillStyle = '#a30f1d'; x.textAlign = 'center'; x.font = '400 240px Caprasimo'; x.fillText(String(stats.clicks), W / 2, 1210)
  x.fillStyle = '#1d1512'; x.font = '400 54px Caprasimo'; x.fillText(words('clicks to open one card'), W / 2, 1362)
  x.font = '700 42px "Courier Prime"'; x.fillText('Verdict: ' + verdict(stats.clicks), W / 2, 1462)
  let p = 230, k = stats.clicks * 7919 + sec * 31 + 17
  while (p < W - 230) { k = (k * 1103515245 + 12345) & 0x7fffffff; const w = 3 + (k >> 8) % 9; x.fillRect(p, 1540, w, 118); p += w + 4 + (k >> 14) % 9 }
  x.font = '400 32px "Courier Prime"'; x.fillText('No refunds. Merry Christmas.', W / 2, 1708)
  return c
}
