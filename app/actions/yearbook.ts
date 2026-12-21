'use server'

import { z } from 'zod'
import { getActiveFamilyContext } from '@/lib/family/context'
import { canAccessSection } from '@/lib/family/permissions'
import { listFamilyMemories } from '@/lib/memories/service'
import { listFamilyQuotes } from '@/lib/quotes/service'
import { generateYearbookPrologue } from '@/lib/ai/gemini'
import { consumeFamilyAiQuota } from '@/lib/billing/ai-quota'
import { richTextToPlainText } from '@/lib/rich-text'

const prologueSchema = z.object({
  year: z.number().int().min(1900).max(2100),
  locale: z.enum(['es', 'ca', 'en']).default('es'),
})

export async function generateYearbookPrologueAction(input: z.infer<typeof prologueSchema>) {
  const parsed = prologueSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, configured: true, error: 'Año inválido.' }
  }

  const ctx = await getActiveFamilyContext()
  if (!ctx.family || !ctx.profile || !canAccessSection(ctx.profile, 'yearbook')) {
    return { ok: false as const, configured: true, error: 'No autorizado.' }
  }

  const quota = await consumeFamilyAiQuota(ctx.family.id)
  if (!quota.ok) {
    return { ok: false as const, configured: true, error: quota.error }
  }

  const [{ memories }, allQuotes] = await Promise.all([
    listFamilyMemories(ctx.family.id, {
      year: parsed.data.year,
      viewer: { profileId: ctx.profile.id, role: ctx.profile.role },
    }),
    canAccessSection(ctx.profile, 'quotes') ? listFamilyQuotes(ctx.family.id) : Promise.resolve([]),
  ])

  const yearQuotes = allQuotes.filter((q) => q.saidAt.startsWith(String(parsed.data.year)))

  const memoryHighlights = memories.map((m) =>
    [m.happenedAt, m.title, m.locationName, richTextToPlainText(m.story).slice(0, 180)]
      .filter(Boolean)
      .join(' · '),
  )
  const quoteSamples = yearQuotes.map((q) => `${q.speakerName}: "${q.quoteText}"`)

  return generateYearbookPrologue({
    familyName: ctx.family.name,
    year: parsed.data.year,
    memoryHighlights,
    quoteSamples,
    locale: parsed.data.locale,
  })
}
