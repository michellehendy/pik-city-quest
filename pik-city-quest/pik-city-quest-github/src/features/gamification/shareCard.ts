/** Share cards are drawn locally on a canvas: display name and achievement only, no e-mail or account id. Nothing is posted anywhere. */
const BRAND = { deep: '#04738D', teal: '#05A2AA', aqua: '#4CC3CA', gold: '#FCBD1E', sand: '#F2DC97' }
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Roboto, Arial, sans-serif'

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 3) {
  const words = text.split(/\s+/); let line = ''; let n = 0
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y + n * lh); line = w; n++; if (n >= maxLines) return }
    else line = test
  }
  if (line) ctx.fillText(line, x, y + n * lh)
}
function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.45 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) }
  ctx.closePath()
}

export async function renderShareCard(o: { title: string; desc: string; name: string; kicker: string; footer: string; brand: string; image?: string | null }): Promise<Blob> {
  const S = 1080; const c = document.createElement('canvas'); c.width = S; c.height = S
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, S, S); g.addColorStop(0, BRAND.deep); g.addColorStop(1, BRAND.teal)
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S)
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.arc(900, 140, 320, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(120, 1000, 260, 0, 7); ctx.fill()
  ctx.textAlign = 'center'
  ctx.fillStyle = BRAND.sand; ctx.font = `700 34px ${FONT}`; ctx.fillText(o.brand.toUpperCase(), S / 2, 110)
  if (o.image) {
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = o.image! })
      ctx.save(); ctx.beginPath(); ctx.roundRect(190, 160, 700, 360, 36); ctx.clip()
      const k = Math.max(700 / img.width, 360 / img.height); ctx.drawImage(img, 190 + (700 - img.width * k) / 2, 160 + (360 - img.height * k) / 2, img.width * k, img.height * k); ctx.restore()
    } catch { /* falls back to the medal below */ }
  }
  if (!o.image) {
    ctx.fillStyle = BRAND.gold; ctx.beginPath(); ctx.arc(S / 2, 340, 190, 0, 7); ctx.fill()
    ctx.lineWidth = 14; ctx.strokeStyle = '#fff'; ctx.stroke()
    ctx.fillStyle = '#fff'; star(ctx, S / 2, 340, 110); ctx.fill()
  }
  ctx.fillStyle = BRAND.sand; ctx.font = `700 32px ${FONT}`; ctx.fillText(o.kicker.toUpperCase(), S / 2, 610)
  ctx.fillStyle = '#fff'; ctx.font = `800 70px ${FONT}`; wrap(ctx, o.title, S / 2, 695, 900, 80, 2)
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = `500 36px ${FONT}`; wrap(ctx, o.desc, S / 2, 860, 860, 48, 2)
  ctx.fillStyle = BRAND.gold; ctx.font = `700 40px ${FONT}`; ctx.fillText(o.name, S / 2, 975)
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `500 26px ${FONT}`; ctx.fillText(o.footer, S / 2, 1030)
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'))
}

/** Uses the device share sheet when it can share files; otherwise downloads the PNG. Returns which one happened. */
export async function shareOrDownload(blob: Blob, filename: string, text?: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: blob.type || 'image/png' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share(text ? { files: [file], text } : { files: [file] }); return 'shared' } catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled' }
  }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'downloaded'
}
