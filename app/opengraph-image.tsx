import { renderJulsOgImage } from '@/lib/og/juls-og-image'

export const alt = 'Juls — Álbum familiar cálido y privado'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return renderJulsOgImage()
}
