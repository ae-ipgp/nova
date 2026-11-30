import { t } from '@/i18n'
/**
 * Poster maker: draws a 4:5 text poster for an announcement on a canvas (three colour styles) and shares it.
 * Colours are read from the active theme's CSS variables, so a poster always matches the NoVA identity.
 * Nothing leaves the device: the image is built in the browser and either downloaded or handed to the share sheet.
 */
export type PosterStyle = 'biru' | 'gelap' | 'terang'
export const POSTER_STYLES: { value: PosterStyle; label: string }[] = [
  { value: 'biru', label: 'Biru' },
  { value: 'gelap', label: 'Gelap' },
  { value: 'terang', label: 'Terang' },
]

const W = 1080
const H = 1350

const cssVar = (name: string, fallback: string): string => (typeof document === 'undefined' ? fallback : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback)

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line)
        line = word
      } else line = next
    }
    lines.push(line)
  }
  return lines
}

export interface PosterInput {
  title: string
  body: string
  category: string
  date: string
  organisation: string
  style: PosterStyle
}

export async function drawPoster(input: PosterInput): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('Canvas unavailable'))
  try {
    await document.fonts?.load('600 64px "Fraunces Variable"')
    await document.fonts?.load('500 30px "Nunito Variable"')
  } catch {
    /* fall back to system fonts */
  }
  const navy = cssVar('--color-navy', '#102d4f')
  const navyDeep = cssVar('--color-navy-900', '#0b2140')
  const blue = cssVar('--color-blue', '#1769aa')
  const electric = cssVar('--color-electric', '#2c86d9')
  const paper = cssVar('--color-paper', '#ffffff')
  const heading = cssVar('--color-heading', '#102d4f')
  const slate = cssVar('--color-slate', '#58697d')
  const sky = cssVar('--color-sky', '#dcebfa')
  const light = input.style === 'terang'
  const bg = ctx.createLinearGradient(0, 0, W, H)
  const [from, to] = input.style === 'biru' ? [blue, navy] : input.style === 'gelap' ? [navy, navyDeep] : [paper, sky]
  bg.addColorStop(0, from)
  bg.addColorStop(1, to)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  // Rings
  ctx.strokeStyle = light ? blue : sky
  ctx.globalAlpha = 0.14
  ctx.lineWidth = 2
  for (let r = 160; r < 900; r += 70) {
    ctx.beginPath()
    ctx.arc(W - 60, 120, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  const ink = light ? heading : paper
  const soft = light ? slate : sky
  ctx.fillStyle = electric
  ctx.fillRect(90, 150, 90, 8)
  ctx.fillStyle = soft
  ctx.font = '700 30px "Nunito Variable", system-ui, sans-serif'
  ctx.fillText(input.category.toUpperCase(), 90, 120)
  ctx.fillStyle = ink
  ctx.font = '600 76px "Fraunces Variable", Georgia, serif'
  const titleLines = wrap(ctx, input.title, W - 180).slice(0, 5)
  titleLines.forEach((l, i) => ctx.fillText(l, 90, 280 + i * 92))
  const bodyTop = 280 + titleLines.length * 92 + 50
  ctx.fillStyle = soft
  ctx.font = '500 36px "Nunito Variable", system-ui, sans-serif'
  const room = Math.floor((H - 260 - bodyTop) / 54)
  const bodyLines = wrap(ctx, input.body.replace(/\s+\n/g, '\n'), W - 180)
  const shown = bodyLines.slice(0, Math.max(0, room))
  if (bodyLines.length > shown.length && shown.length) shown[shown.length - 1] = `${shown[shown.length - 1]!.replace(/\s*\S*$/, '')} …`
  shown.forEach((l, i) => ctx.fillText(l, 90, bodyTop + i * 54))
  ctx.fillStyle = ink
  ctx.font = '800 34px "Nunito Variable", system-ui, sans-serif'
  ctx.fillText(input.organisation, 90, H - 110)
  ctx.fillStyle = soft
  ctx.font = '600 28px "Nunito Variable", system-ui, sans-serif'
  ctx.fillText(input.date, 90, H - 66)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(t('Canvas export failed')))), 'image/png'))
}

/** Hands the poster to the device share sheet when it can take files, otherwise downloads it and opens WhatsApp with the text. */
export async function sharePoster(blob: Blob, name: string, text: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], `${name}.png`, { type: 'image/png' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text })
      return 'shared'
    } catch {
      /* cancelled: fall through to download */
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  return 'downloaded'
}
