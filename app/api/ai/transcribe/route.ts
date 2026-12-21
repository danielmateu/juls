import { NextResponse } from 'next/server'
import { getActiveFamilyContext } from '@/lib/family/context'
import { transcribeAudioBuffer } from '@/lib/ai/gemini'
import { consumeFamilyAiQuota } from '@/lib/billing/ai-quota'

const MAX_AUDIO_BYTES = 10 * 1024 * 1024

export async function POST(request: Request) {
  const ctx = await getActiveFamilyContext()
  if (!ctx.configured || !ctx.family || !ctx.profile) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid form data' }, { status: 400 })
  }

  const file = formData.get('audio')
  const localeHint = typeof formData.get('locale') === 'string' ? String(formData.get('locale')) : undefined

  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: 'Falta el archivo de audio.' }, { status: 400 })
  }

  if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { ok: false, error: 'El audio debe pesar menos de 10 MB.' },
      { status: 400 },
    )
  }

  const quota = await consumeFamilyAiQuota(ctx.family.id)
  if (!quota.ok) {
    return NextResponse.json(
      { ok: false, configured: true, quotaExceeded: true, error: quota.error },
      { status: 402 },
    )
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const result = await transcribeAudioBuffer({
    buffer,
    mimeType: file.type || 'audio/webm',
    localeHint,
  })

  if (!result.ok) {
    return NextResponse.json(result, { status: result.configured ? 500 : 503 })
  }

  return NextResponse.json({ ok: true, transcript: result.transcript })
}
