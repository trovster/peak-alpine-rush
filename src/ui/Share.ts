/** The cream backing for the badge, whose cream is keyed out of logo.webp. Same 500 × 455 box as the badge. */
export const badgeBack =
  'M36 202A214 219 0 0 1 462 220Q478 235 461 249L461 264Q518 293 447 312A214 219 0 0 1 75 366Q-11 398 42 297L36 268Q-25 249 36 202'

const base = import.meta.env.BASE_URL
const site = document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content ?? location.href
const teal = '#03474e',
  cream = '#fff5e0'

async function image(src: string) {
  const img = new Image()
  img.src = base + src
  await img.decode()
  return img
}

/** A 1200 × 630 card: the badge and a ticket with the score, over the loading artwork. */
async function card(label: string, score: number, detail: string) {
  const [scene, logo] = await Promise.all([
    image('assets/img/loading-landscape.webp'),
    image('assets/ui/logo.webp'),
    ...['400 1em Anton', '700 1em Barlow', '900 1em Barlow'].map((font) => document.fonts.load(font)), // canvas text doesn't load them
  ])
  const c = document.createElement('canvas')
  c.width = 1200
  c.height = 630
  const g = c.getContext('2d')!
  g.drawImage(scene, 0, 47, 1440, 756, 0, 0, 1200, 630)

  g.save()
  g.translate(135, 22)
  g.scale(0.66, 0.66)
  const back = new Path2D(badgeBack)
  g.fillStyle = g.strokeStyle = cream
  g.lineWidth = 13
  g.lineJoin = 'round'
  g.fill(back)
  g.stroke(back)
  g.drawImage(logo, 0, 0, 500, 455)
  g.restore()

  // The ticket, as in #over: stripes, a teal border and a hard shadow.
  const x = 110, y = 350, w = 380, h = 248
  g.fillStyle = teal
  g.beginPath()
  g.roundRect(x - 2, y + 5, w + 4, h + 4, 27)
  g.fill()
  g.beginPath()
  g.roundRect(x, y, w, h, 25)
  g.save()
  g.clip()
  g.fillStyle = cream
  g.fillRect(x, y, w, h)
  ;['#fdbf04', '#f86909', '#ee371b'].forEach((colour, i) => {
    g.fillStyle = colour
    g.fillRect(x, y + i * 5, w, 5)
  })
  g.restore()
  g.lineWidth = 4
  g.strokeStyle = teal
  g.stroke()

  g.textAlign = 'center'
  g.fillStyle = teal
  g.letterSpacing = '2px'
  g.font = '900 22px Barlow'
  g.fillText(label.toUpperCase(), 300, y + 64)
  g.font = '900 19px Barlow'
  g.fillText(detail.toUpperCase(), 300, y + 204)
  g.letterSpacing = '0px'
  g.font = '700 17px Barlow'
  g.fillText(site.replace(/^https?:\/\/|\/$/g, ''), 300, y + 233)

  const text = score.toLocaleString()
  g.font = '400 100px Anton'
  g.font = `400 ${Math.min(100, (100 * 320) / g.measureText(text).width)}px Anton`
  g.fillStyle = '#ee371b'
  g.setTransform(1, 0, -0.14, 1, 300, y + 166) // the game's skew(-8deg)
  g.fillText(text, 0, 0)

  return new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('No image'))), 'image/jpeg', 0.9))
}

/** Opens the share sheet with the card, or downloads it where files cannot be shared. */
export async function shareScore(label: string, score: number, detail: string) {
  const blob = await card(label, score, detail)
  const file = new File([blob], 'peak-alpine-rush-score.jpg', { type: blob.type })
  const data = {
    files: [file],
    title: 'Peak Alpine Rush',
    text: `${label}: ${score.toLocaleString()} on Peak Alpine Rush. Can you beat it?`,
    url: site,
  }
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  if (!navigator.canShare?.(data)) return download()
  await navigator.share(data).catch((e: Error) => e.name !== 'AbortError' && download())
}
