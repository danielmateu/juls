import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getActiveFamilyContext } from '@/lib/family/context'
import { editImageWithGemini } from '@/lib/ai/gemini'
import { consumeFamilyAiQuota } from '@/lib/billing/ai-quota'

const editImageSchema = z.object({
  imageBase64: z.string().min(64).max(12_000_000),
  imageMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  maskBase64: z.string().min(64).max(8_000_000).nullable().optional(),
  mode: z.enum(['background', 'erase', 'enhance', 'custom']).default('custom'),
  prompt: z.string().trim().max(500).optional().default(''),
})

/**
 * Admin-only Gemini Image Editing endpoint for the Juls Photo Studio.
 */
export async function POST(request: Request) {
  const ctx = await getActiveFamilyContext()
  if (!ctx.configured || !ctx.family || !ctx.profile) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }
  if (ctx.profile.role !== 'admin') {
    return NextResponse.json(
      { error: 'El Estudio IA está reservado actualmente para administradores.' },
      { status: 403 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 })
  }

  const parsed = editImageSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parámetros de edición de imagen no válidos.' },
      { status: 400 },
    )
  }

  if (parsed.data.mode !== 'erase' && !parsed.data.prompt) {
    return NextResponse.json(
      { error: 'Describe el cambio que quieres aplicar a la foto.' },
      { status: 400 },
    )
  }

  const quota = await consumeFamilyAiQuota(ctx.family.id)
  if (!quota.ok) {
    return NextResponse.json(
      { error: quota.error, configured: true, quotaExceeded: true },
      { status: 402 },
    )
  }

  const result = await editImageWithGemini({
    imageBase64: parsed.data.imageBase64,
    imageMimeType: parsed.data.imageMimeType,
    maskBase64: parsed.data.maskBase64 ?? null,
    mode: parsed.data.mode,
    prompt: parsed.data.prompt,
  })

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, configured: result.configured },
      { status: result.configured ? 422 : 503 },
    )
  }

  return NextResponse.json({
    ok: true,
    imageDataUrl: `data:${result.mimeType};base64,${result.imageBase64}`,
    model: result.model,
  })
}
