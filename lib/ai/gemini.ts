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
