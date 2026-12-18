import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getActiveFamilyContext } from '@/lib/family/context'
import { isR2Configured } from '@/lib/config'
import { buildMediaObjectKey, createPresignedUploadUrl } from '@/lib/storage/r2'

const ALLOWED_MIME_TYPES = new Set([
  'image/webp',
  'image/jpeg',
  'image/png',
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/ogg',
])

const presignSchema = z.object({
  memoryId: z.string().uuid(),
  filename: z.string().trim().min(1).max(120),
  contentType: z.string().trim().min(3).max(80),
  sizeBytes: z.number().int().positive().max(12 * 1024 * 1024),
})

export async function POST(request: Request) {
  const ctx = await getActiveFamilyContext()
  if (!ctx.configured || !ctx.family || !ctx.profile) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      { error: 'Cloudflare R2 no está configurado en el servidor.' },
      { status: 503 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = presignSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Parámetros de archivo inválidos o tamaño > 12 MB.' }, { status: 400 })
  }

  const baseMime = parsed.data.contentType.split(';')[0]?.trim().toLowerCase() ?? ''
  if (!ALLOWED_MIME_TYPES.has(baseMime)) {
    return NextResponse.json({ error: `Tipo de archivo no permitido: ${baseMime}` }, { status: 400 })
  }

  const key = buildMediaObjectKey(ctx.family.id, parsed.data.memoryId, parsed.data.filename)
  const uploadUrl = await createPresignedUploadUrl({
    key,
    contentType: baseMime,
    expiresInSeconds: 600,
  })

  if (!uploadUrl) {
    return NextResponse.json({ error: 'No se pudo generar la URL de subida.' }, { status: 500 })
  }

  return NextResponse.json({ key, uploadUrl })
}
