import { GoogleGenAI } from '@google/genai'
import { isGeminiConfigured } from '@/lib/config'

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
      model: 'gemini-2.5-flash',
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
