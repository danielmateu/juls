import { renderJulsOgImage } from '@/app/opengraph-image'

export const alt = 'Juls — Álbum familiar cálido y privado'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

export default function TwitterImage() {
  return renderJulsOgImage()
}
