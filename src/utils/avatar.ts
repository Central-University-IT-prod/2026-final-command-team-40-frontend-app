/**
 * Deterministic geometric identicon as data:uri SVG.
 * Muted pastel palette, rounded dots on a soft background. No external API.
 */

function hashCode(str: string): number {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

// Muted bg → slightly darker fg (same hue)
const PALETTES: [string, string][] = [
  ['#EEF0F4', '#C2C8D4'], // gray
  ['#EDE9FE', '#C4B5ED'], // lavender
  ['#E8F4F0', '#A8CFBF'], // sage
  ['#FEF3E2', '#E0C9A0'], // sand
  ['#EBF5FF', '#A8C8E8'], // sky
  ['#F5EEF8', '#C9B3D9'], // mauve
  ['#FFF0F0', '#D9B5B5'], // rose
  ['#EEFBF5', '#A3D4BE'], // mint
  ['#FFF8EB', '#D9C89A'], // cream
  ['#F0F4F8', '#B0BEC5'], // slate
]

export function getAvatarUrl(seed: string | null | undefined, size = 80): string {
  const h = hashCode(seed || 'default')
  const [bg, fg] = PALETTES[h % PALETTES.length]

  // 5x5 symmetric grid
  const bits: boolean[][] = []
  for (let r = 0; r < 5; r++) {
    bits[r] = []
    for (let c = 0; c < 3; c++) {
      bits[r][c] = ((h >> (r * 3 + c + 1)) & 1) === 1
    }
    bits[r][3] = bits[r][1]
    bits[r][4] = bits[r][0]
  }

  const count = bits.flat().filter(Boolean).length
  if (count < 8) {
    bits[0][2] = true; bits[1][1] = true; bits[1][3] = true
    bits[2][0] = true; bits[2][4] = true; bits[3][1] = true
    bits[3][3] = true; bits[4][2] = true
  }

  const cell = size / 7
  const pad = cell
  const r = cell * 0.45 // nearly circular dots

  let dots = ''
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      if (bits[row][col]) {
        const cx = pad + col * cell + cell / 2
        const cy = pad + row * cell + cell / 2
        dots += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fg}"/>`
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${size * 0.5}" fill="${bg}"/>${dots}</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
