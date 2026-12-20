import { desc, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { createPresignedReadUrl } from '@/lib/storage/r2'

export interface HydratedFamilyTrack {
  id: string
  title: string
  artist: string
  url: string | null
  durationSeconds: number | null
  uploadedByProfileId: string | null
  createdAt: string
}

export async function listFamilyTracks(familyId: string): Promise<HydratedFamilyTrack[]> {
  const db = getDb()
  if (!db) return []

  const rows = await db
    .select()
    .from(schema.familyTracks)
    .where(eq(schema.familyTracks.familyId, familyId))
    .orderBy(desc(schema.familyTracks.createdAt))

  return Promise.all(
    rows.map(async (row): Promise<HydratedFamilyTrack> => ({
      id: row.id,
      title: row.title,
      artist: row.artist,
      url: await createPresignedReadUrl({ key: row.storageKey, expiresInSeconds: 7200 }),
      durationSeconds: row.durationSeconds,
      uploadedByProfileId: row.uploadedByProfileId,
      createdAt: row.createdAt.toISOString(),
    })),
  )
}
