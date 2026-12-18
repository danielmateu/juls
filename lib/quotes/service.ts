import { desc, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { createPresignedReadUrl } from '@/lib/storage/r2'

export interface HydratedQuoteItem {
  id: string
  quoteText: string
  context: string
  saidAt: string
  speakerProfileId: string
  speakerName: string
  speakerEmoji: string
  speakerRelation: string
  authorProfileId: string
  audioUrl: string | null
  audioDurationSeconds: number | null
  createdAt: string
}

export async function listFamilyQuotes(familyId: string): Promise<HydratedQuoteItem[]> {
  const db = getDb()
  if (!db) return []

  const [rows, profiles] = await Promise.all([
    db
      .select()
      .from(schema.quotes)
      .where(eq(schema.quotes.familyId, familyId))
      .orderBy(desc(schema.quotes.saidAt), desc(schema.quotes.createdAt)),
    db.select().from(schema.familyProfiles).where(eq(schema.familyProfiles.familyId, familyId)),
  ])

  const profileMap = new Map(profiles.map((p) => [p.id, p]))

  return Promise.all(
    rows.map(async (row): Promise<HydratedQuoteItem> => {
      const speaker = profileMap.get(row.speakerProfileId)
      const audioUrl = row.audioKey ? await createPresignedReadUrl({ key: row.audioKey }) : null

      return {
        id: row.id,
        quoteText: row.quoteText,
        context: row.context,
        saidAt: row.saidAt,
        speakerProfileId: row.speakerProfileId,
        speakerName: speaker?.displayName ?? 'Familia',
        speakerEmoji: speaker?.avatarEmoji ?? '💬',
        speakerRelation: speaker?.relationshipLabel ?? '',
        authorProfileId: row.authorProfileId,
        audioUrl,
        audioDurationSeconds: row.audioDurationSeconds,
        createdAt: row.createdAt.toISOString(),
      }
    }),
  )
}
