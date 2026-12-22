/**
 * Instagram-Story card (1080x1920). The two templates are PLACEHOLDER designs until the official PTB template is supplied.
 * Drawn locally on a canvas; the card shows display name, mission, place, XP and date only (no e-mail, no account id).
 */
export type StoryTemplate = 'ocean' | 'sunset'
export const STORY_TEMPLATES: StoryTemplate[] = ['ocean', 'sunset']
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Roboto, Arial, sans-serif'
const PAL = {
  ocean: { a: '#04738D', b: '#05A2AA', card: 'rgba(4,115,141,0.92)', ink: '#ffffff', sub: '#F2DC97', pill: '#FCBD1E', pillInk: '#10333a' },
  sunset: { a: '#FCBD1E', b: '#F2DC97', card: 'rgba(255,255,255,0.95)', ink: '#04738D', sub: '#10333a', pill: '#04738D', pillInk: '#ffffff' },
} as const

export interface StoryInput {
  template: StoryTemplate; photo?: Blob | null
  title: string; place: string; xp: number; date: string; name: string
  labels: { complete: string; brand: string; footer: string }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
  const words = text.split(/\s+/); let line = ''; let n = 0
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y + n * lh); line = w; n++; if (n >= maxLines) return n }
    else line = test
  }
  if (line) { ctx.fillText(line, x, y + n * lh); n++ }
  return n
}
function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.45 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) } ctx.closePath()
}

export async function renderStory(i: StoryInput): Promise<Blob> {
  const W = 1080; const H = 1920; const p = PAL[i.template]
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b)
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  if (i.photo) {
    const bmp = await createImageBitmap(i.photo)
    const k = Math.max(W / bmp.width, H / bmp.height)
    ctx.drawImage(bmp, (W - bmp.width * k) / 2, (H - bmp.height * k) / 2, bmp.width * k, bmp.height * k)
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.beginPath(); ctx.arc(880, 420, 420, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(120, 1250, 360, 0, 7); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; star(ctx, 540, 640, 260); ctx.fill()
  }
  // legibility gradients
  const top = ctx.createLinearGradient(0, 0, 0, 420); top.addColorStop(0, 'rgba(0,0,0,0.45)'); top.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = top; ctx.fillRect(0, 0, W, 420)
  const bot = ctx.createLinearGradient(0, 1100, 0, H); bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(1, 'rgba(0,0,0,0.5)'); ctx.fillStyle = bot; ctx.fillRect(0, 1100, W, 820)
  if (i.template === 'sunset') { ctx.lineWidth = 28; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 64); ctx.stroke() }

  // brand pill
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.roundRect(W / 2 - 230, 120, 460, 92, 46); ctx.fill()
  ctx.fillStyle = '#04738D'; ctx.font = `800 40px ${FONT}`; ctx.fillText(i.labels.brand.toUpperCase(), W / 2, 182)
  // seal
  ctx.save(); ctx.translate(900, 330); ctx.rotate(0.2)
  ctx.fillStyle = '#FCBD1E'; ctx.beginPath(); ctx.arc(0, 0, 112, 0, 7); ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = '#fff'; ctx.stroke()
  ctx.fillStyle = '#fff'; star(ctx, 0, -6, 62); ctx.fill(); ctx.restore()

  // bottom card
  const y0 = 1210; ctx.fillStyle = p.card; ctx.beginPath(); ctx.roundRect(70, y0, W - 140, 560, 64); ctx.fill()
  ctx.fillStyle = p.sub; ctx.font = `800 36px ${FONT}`; ctx.fillText(i.labels.complete.toUpperCase(), W / 2, y0 + 86)
  ctx.fillStyle = p.ink; ctx.font = `800 70px ${FONT}`; const n = wrap(ctx, i.title, W / 2, y0 + 176, W - 260, 80, 2)
  const yy = y0 + 176 + (n - 1) * 80
  ctx.fillStyle = p.ink; ctx.globalAlpha = 0.9; ctx.font = `600 38px ${FONT}`; wrap(ctx, i.place, W / 2, yy + 66, W - 260, 46, 1); ctx.globalAlpha = 1
  const pw = 300; ctx.fillStyle = p.pill; ctx.beginPath(); ctx.roundRect(W / 2 - pw / 2, yy + 112, pw, 84, 42); ctx.fill()
  ctx.fillStyle = p.pillInk; ctx.font = `800 46px ${FONT}`; ctx.fillText(`+${i.xp} XP`, W / 2, yy + 172)
  ctx.fillStyle = p.ink; ctx.globalAlpha = 0.85; ctx.font = `600 32px ${FONT}`; ctx.fillText(`${i.name} · ${i.date}`, W / 2, y0 + 520); ctx.globalAlpha = 1
  ctx.fillStyle = '#fff'; ctx.font = `700 32px ${FONT}`; ctx.fillText(i.labels.footer, W / 2, 1850)
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/jpeg', 0.88))
}
