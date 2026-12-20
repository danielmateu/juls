import { GoogleGenAI } from '@google/genai'
import { isGeminiConfigured } from '@/lib/config'

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL
}

let cachedClient: GoogleGenAI | null = null

function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() })
  }
  return cachedClient
}

export async function transcribeAudioBuffer(params: {
  buffer: Buffer
  mimeType: string
  localeHint?: string
}): Promise<{ ok: true; transcript: string } | { ok: false; configured: boolean; error: string }> {
  const ai = getGeminiClient()
  if (!ai) {
    return {
      ok: false,
      configured: false,
      error: 'GEMINI_API_KEY no está configurada todavía.',
    }
  }

  const baseMime = params.mimeType.split(';')[0]?.trim().toLowerCase() || 'audio/webm'

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: baseMime,
                data: params.buffer.toString('base64'),
              },
            },
            {
              text:
                'Transcribe verbatim this short family voice recording in the exact language spoken ' +
                `(likely ${params.localeHint || 'Spanish, Catalan, or English'}). ` +
                'Use natural punctuation. Output ONLY the transcription text with no quotes, labels, or commentary. ' +
                'If no clear speech is audible, return an empty string.',
            },
          ],
        },
      ],
    })

    const transcript = (response.text ?? '').trim()
    return { ok: true, transcript }
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Error al transcribir el audio con Gemini.',
    }
  }
}

export async function generateYearbookPrologue(params: {
  familyName: string
  year: number
  memoryHighlights: string[]
  quoteSamples: string[]
  locale: string
}): Promise<{ ok: true; prologue: string } | { ok: false; configured: boolean; error: string }> {
  const ai = getGeminiClient()
  if (!ai) {
    return {
      ok: false,
      configured: false,
      error: 'GEMINI_API_KEY no está configurada todavía.',
    }
  }

  const langName =
    params.locale === 'ca' ? 'Catalan' : params.locale === 'en' ? 'English' : 'Spanish'

  const prompt = [
    `Write a warm, heartfelt, cozy 2-paragraph editorial prologue (approx 110-160 words) in ${langName}`,
    `for the ${params.year} family yearbook of "${params.familyName}".`,
    'Tone: intimate, nostalgic, genuine, never cheesy or corporate.',
    'Weave in concrete moments from the notes below without listing them mechanically.',
    'Output ONLY the 2 paragraphs with no title or quotes.',
    '',
    'Selected family memories:',
    ...params.memoryHighlights.slice(0, 24).map((m) => `- ${m}`),
    '',
    'Family quotes from that year:',
    ...params.quoteSamples.slice(0, 12).map((q) => `- ${q}`),
  ].join('\n')

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
    })
    const prologue = (response.text ?? '').trim()
    return { ok: true, prologue }
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : 'No se pudo redactar el prólogo con Gemini.',
    }
  }
}

export type GeminiImageEditMode = 'background' | 'erase' | 'enhance' | 'custom'

const DEFAULT_IMAGE_EDIT_MODELS = [
  'gemini-3.1-flash-image-preview',
  'gemini-2.5-flash-image',
] as const

function getImageEditModels(): string[] {
  const custom = process.env.GEMINI_IMAGE_MODEL?.trim()
  return Array.from(new Set([custom, ...DEFAULT_IMAGE_EDIT_MODELS].filter(Boolean) as string[]))
}

export async function editImageWithGemini(params: {
  imageBase64: string
  imageMimeType: string
  maskBase64?: string | null
  mode: GeminiImageEditMode
  prompt: string
}): Promise<
  | { ok: true; imageBase64: string; mimeType: string; model: string }
  | { ok: false; configured: boolean; error: string }
> {
  const ai = getGeminiClient()
  if (!ai) {
    return {
      ok: false,
      configured: false,
      error: 'GEMINI_API_KEY no está configurada todavía.',
    }
  }

  const userPrompt = params.prompt.trim()
  let instruction = ''
  if (params.mode === 'erase') {
    instruction = params.maskBase64
      ? 'Edit the first photo: cleanly remove the object, person, or detail highlighted in bright red in the second reference image. Reconstruct the background naturally to match the surrounding textures and lighting. Keep all other people, faces, and details completely unchanged. ' +
        (userPrompt ? `Additional guidance: ${userPrompt}` : '')
      : `Edit this family photo by cleanly removing: ${userPrompt || 'unwanted distracting objects in the background'}. Reconstruct the background naturally while keeping every family member, face, expression, and lighting unchanged.`
  } else if (params.mode === 'background') {
    instruction =
      `Edit this family photo: keep the main people/subjects, their faces, hair, clothing, and natural lighting intact, and seamlessly replace ONLY the background with: ${userPrompt || 'a warm, soft sunlit autumn park bokeh'}. Make the edges and color temperature blend realistically.`
  } else if (params.mode === 'enhance') {
    instruction =
      `Subtly and tastefully enhance this family photo: ${userPrompt || 'warm golden hour sunlight, clean exposure, gentle skin-friendly clarity, remove harsh glare'}. Preserve every person's exact facial features and natural look — never over-process.`
  } else {
    instruction =
      `Edit this family photo carefully following this instruction while keeping people's faces and identities natural and faithful: ${userPrompt}`
  }

  const parts: Array<
    | { inlineData: { mimeType: string; data: string } }
    | { text: string }
  > = [
    {
      inlineData: {
        mimeType: params.imageMimeType,
        data: params.imageBase64,
      },
    },
  ]

  if (params.maskBase64) {
    parts.push({
      inlineData: {
        mimeType: 'image/png',
        data: params.maskBase64,
      },
    })
  }

  parts.push({ text: instruction })

  const models = getImageEditModels()
  let lastError = 'No se pudo editar la imagen con Gemini.'

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts }],
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
        },
      })

      const candidateParts = response.candidates?.[0]?.content?.parts ?? []
      const imagePart = candidateParts.find(
        (p) => p.inlineData?.data && p.inlineData?.mimeType?.startsWith('image/'),
      )

      if (imagePart?.inlineData?.data && imagePart.inlineData.mimeType) {
        return {
          ok: true,
          imageBase64: imagePart.inlineData.data,
          mimeType: imagePart.inlineData.mimeType,
          model,
        }
      }

      lastError = 'Gemini respondió sin imagen editada. Prueba describiendo el cambio más concreto.'
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      lastError = msg
      // If this model isn't found for the account, try the next fallback model
      if (/404|NOT_FOUND|no longer available/i.test(msg)) {
        continue
      }
      break
    }
  }

  return {
    ok: false,
    configured: true,
    error: lastError,
  }
}
