import { NextResponse } from 'next/server'
import { asc, desc, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import { richTextToPlainText } from '@/lib/rich-text'
import { createPresignedReadUrl } from '@/lib/storage/r2'

export async function GET() {
  const db = getDb()
  const ctx = await getActiveFamilyContext()

  if (!db || !ctx.configured || !ctx.family || !ctx.profile) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (ctx.profile.role !== 'admin') {
    return NextResponse.json(
      { error: 'Only family admins can export the full archive.' },
      { status: 403 },
    )
  }

  const familyId = ctx.family.id

  const [profiles, memoriesRows, mediaRows, peopleRows, notesRows, quotesRows, capsulesRows] =
    await Promise.all([
      db
        .select()
        .from(schema.familyProfiles)
        .where(eq(schema.familyProfiles.familyId, familyId))
        .orderBy(asc(schema.familyProfiles.createdAt)),
      db
        .select()
        .from(schema.memories)
        .where(eq(schema.memories.familyId, familyId))
        .orderBy(desc(schema.memories.happenedAt)),
      db
        .select()
        .from(schema.memoryMedia)
        .where(eq(schema.memoryMedia.familyId, familyId))
        .orderBy(asc(schema.memoryMedia.sortOrder)),
      db.select().from(schema.memoryPeople),
      db
        .select()
        .from(schema.memoryNotes)
        .where(eq(schema.memoryNotes.familyId, familyId))
        .orderBy(asc(schema.memoryNotes.createdAt)),
      db
        .select()
        .from(schema.quotes)
        .where(eq(schema.quotes.familyId, familyId))
        .orderBy(desc(schema.quotes.saidAt)),
      db
        .select()
        .from(schema.timeCapsules)
        .where(eq(schema.timeCapsules.familyId, familyId))
        .orderBy(asc(schema.timeCapsules.unlockAt)),
    ])

  const profileNameMap = new Map(profiles.map((p) => [p.id, p.displayName]))
  const memoryIdSet = new Set(memoriesRows.map((m) => m.id))

  // Sign media read URLs (valid for 1 hour) so exported JSON includes direct download links
  const mediaWithUrls = await Promise.all(
    mediaRows.map(async (m) => ({
      id: m.id,
      memoryId: m.memoryId,
      kind: m.kind,
      caption: m.caption,
      transcript: m.transcript,
      filterApplied: m.filterApplied,
      durationSeconds: m.durationSeconds,
      sortOrder: m.sortOrder,
      downloadUrl: await createPresignedReadUrl({ key: m.storageKey, expiresInSeconds: 3600 }),
    })),
  )

  const mediaByMemory = new Map<string, typeof mediaWithUrls>()
  for (const item of mediaWithUrls) {
    const list = mediaByMemory.get(item.memoryId) ?? []
    list.push(item)
    mediaByMemory.set(item.memoryId, list)
  }

  const peopleByMemory = new Map<string, string[]>()
  for (const link of peopleRows) {
    if (!memoryIdSet.has(link.memoryId)) continue
    const list = peopleByMemory.get(link.memoryId) ?? []
    list.push(profileNameMap.get(link.profileId) ?? link.profileId)
    peopleByMemory.set(link.memoryId, list)
  }

  const notesByMemory = new Map<
    string,
    { author: string; content: string; createdAt: string }[]
  >()
  for (const note of notesRows) {
    const list = notesByMemory.get(note.memoryId) ?? []
    list.push({
      author: profileNameMap.get(note.authorProfileId) ?? 'Familiar',
      content: note.content,
      createdAt: note.createdAt.toISOString(),
    })
    notesByMemory.set(note.memoryId, list)
  }

  const now = new Date()

  const payload = {
    exportedAt: now.toISOString(),
    app: 'Juls',
    note: 'Media downloadUrl links are temporary signed URLs valid for 1 hour from exportedAt.',
    family: {
      name: ctx.family.name,
      subtitle: ctx.family.subtitle,
      themePreset: ctx.family.theme_preset,
      createdAt: ctx.family.created_at,
    },
    members: profiles.map((p) => ({
      displayName: p.displayName,
      relationshipLabel: p.relationshipLabel,
      birthDate: p.birthDate,
      role: p.role,
      status: p.status,
      isMemorial: p.isMemorial,
    })),
    memories: memoriesRows.map((m) => ({
      id: m.id,
      title: m.title,
      storyText: richTextToPlainText(m.story),
      storyHtml: m.story,
      happenedAt: m.happenedAt,
      happenedPrecision: m.happenedPrecision,
      locationName: m.locationName,
      mood: m.mood,
      visibility: m.visibility,
      isPinned: m.isPinned,
      author: profileNameMap.get(m.authorProfileId) ?? 'Familiar',
      people: peopleByMemory.get(m.id) ?? [],
      media: mediaByMemory.get(m.id) ?? [],
      notes: notesByMemory.get(m.id) ?? [],
      createdAt: m.createdAt.toISOString(),
    })),
    quotes: quotesRows.map((q) => ({
      quoteText: q.quoteText,
      context: q.context,
      saidAt: q.saidAt,
      speaker: profileNameMap.get(q.speakerProfileId) ?? 'Familiar',
      recordedBy: profileNameMap.get(q.authorProfileId) ?? 'Familiar',
    })),
    timeCapsules: capsulesRows.map((c) => {
      const isUnlocked = Boolean(c.openedAt) || c.unlockAt <= now
      return {
        title: c.title,
        sealLabel: c.sealLabel,
        unlockAt: c.unlockAt.toISOString(),
        isUnlocked,
        author: profileNameMap.get(c.authorProfileId) ?? 'Familiar',
        message: isUnlocked ? c.message : '[Sealed until unlockAt]',
      }
    }),
  }

  const slug = ctx.family.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
  const dateTag = now.toISOString().slice(0, 10)
  const filename = `juls-backup-${slug || 'familia'}-${dateTag}.json`

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
