import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { createPresignedReadUrl } from '@/lib/storage/r2'
import { canViewMemory, type FamilyRole, type MemoryVisibility } from '@/lib/family/permissions'
import { richTextToPlainText } from '@/lib/rich-text'
import type {
  MemoryDatePrecision,
  MemoryMood,
  MemoryReactionKind,
} from '@/lib/memories/date-utils'

export interface HydratedMediaItem {
  id: string
  kind: 'photo' | 'audio' | 'video'
  url: string | null
  thumbUrl: string | null
  caption: string
  width: number | null
  height: number | null
  durationSeconds: number | null
  filterApplied: string
  transcript: string
  sortOrder: number
}

export interface TaggedPersonSummary {
  id: string
  displayName: string
  relationshipLabel: string
  avatarEmoji: string
  avatarUrl?: string | null
}

export interface ReactionSummary {
  reaction: MemoryReactionKind
  count: number
  reactedByMe: boolean
  profileNames: string[]
}

export interface MemoryNoteItem {
  id: string
  content: string
  createdAt: string
  authorProfileId: string
  authorName: string
  authorEmoji: string
  authorAvatarUrl?: string | null
  authorRelation: string
}

export interface MemoryCardItem {
  id: string
  title: string
  story: string
  happenedAt: string
  happenedPrecision: MemoryDatePrecision
  locationName: string
  mood: MemoryMood
  visibility: MemoryVisibility
  isPinned: boolean
  transcriptAggregate: string
  createdAt: string
  authorProfileId: string
  authorName: string
  authorEmoji: string
  authorAvatarUrl?: string | null
  coverPhoto: HydratedMediaItem | null
  coverVideo: HydratedMediaItem | null
  photoCount: number
  videoCount: number
  voiceNotes: HydratedMediaItem[]
  people: TaggedPersonSummary[]
  notesCount: number
  reactionsCount: number
}

export interface MemoryDetailItem
  extends Omit<
    MemoryCardItem,
    'coverPhoto' | 'coverVideo' | 'photoCount' | 'videoCount' | 'voiceNotes' | 'notesCount' | 'reactionsCount'
  > {
  photos: HydratedMediaItem[]
  videos: HydratedMediaItem[]
  visualMedia: HydratedMediaItem[]
  voiceNotes: HydratedMediaItem[]
  notes: MemoryNoteItem[]
  reactions: ReactionSummary[]
}

export interface MemoryListFilters {
  query?: string
  profileId?: string
  year?: number
  mediaKind?: 'all' | 'photo' | 'video' | 'audio'
  viewer?: {
    profileId: string
    role: FamilyRole
  }
}

export async function listFamilyMemories(
  familyId: string,
  filters: MemoryListFilters = {},
): Promise<{ memories: MemoryCardItem[]; availableYears: number[] }> {
  const db = getDb()
  if (!db) return { memories: [], availableYears: [] }

  const [allMemories, profiles] = await Promise.all([
    db
      .select()
      .from(schema.memories)
      .where(eq(schema.memories.familyId, familyId))
      .orderBy(desc(schema.memories.happenedAt), desc(schema.memories.createdAt)),
    db.select().from(schema.familyProfiles).where(eq(schema.familyProfiles.familyId, familyId)),
  ])

  const availableYears = Array.from(
    new Set(allMemories.map((m) => Number(m.happenedAt.slice(0, 4))).filter(Boolean)),
  ).sort((a, b) => b - a)

  if (allMemories.length === 0) {
    return { memories: [], availableYears }
  }

  const profileMap = new Map(profiles.map((p) => [p.id, p]))
  const avatarUrlMap = new Map<string, string | null>(
    await Promise.all(
      profiles.map(async (p): Promise<[string, string | null]> => [
        p.id,
        p.avatarPath ? await createPresignedReadUrl({ key: p.avatarPath }) : null,
      ]),
    ),
  )
  const memoryIds = allMemories.map((m) => m.id)

  const [mediaRows, peopleRows, noteRows, reactionRows] = await Promise.all([
    db
      .select()
      .from(schema.memoryMedia)
      .where(
        and(eq(schema.memoryMedia.familyId, familyId), inArray(schema.memoryMedia.memoryId, memoryIds)),
      )
      .orderBy(asc(schema.memoryMedia.sortOrder)),
    db
      .select()
      .from(schema.memoryPeople)
      .where(
        and(eq(schema.memoryPeople.familyId, familyId), inArray(schema.memoryPeople.memoryId, memoryIds)),
      ),
    db
      .select({ memoryId: schema.memoryNotes.memoryId })
      .from(schema.memoryNotes)
      .where(
        and(eq(schema.memoryNotes.familyId, familyId), inArray(schema.memoryNotes.memoryId, memoryIds)),
      ),
    db
      .select({ memoryId: schema.memoryReactions.memoryId })
      .from(schema.memoryReactions)
      .where(
        and(
          eq(schema.memoryReactions.familyId, familyId),
          inArray(schema.memoryReactions.memoryId, memoryIds),
        ),
      ),
  ])

  const mediaByMem = new Map<string, (typeof mediaRows)[number][]>()
  for (const row of mediaRows) {
    const list = mediaByMem.get(row.memoryId) ?? []
    list.push(row)
    mediaByMem.set(row.memoryId, list)
  }

  const peopleByMem = new Map<string, TaggedPersonSummary[]>()
  for (const row of peopleRows) {
    const p = profileMap.get(row.profileId)
    if (!p) continue
    const list = peopleByMem.get(row.memoryId) ?? []
    list.push({
      id: p.id,
      displayName: p.displayName,
      relationshipLabel: p.relationshipLabel,
      avatarEmoji: p.avatarEmoji,
      avatarUrl: avatarUrlMap.get(p.id) ?? null,
    })
    peopleByMem.set(row.memoryId, list)
  }

  const notesCountByMem = new Map<string, number>()
  for (const row of noteRows) {
    notesCountByMem.set(row.memoryId, (notesCountByMem.get(row.memoryId) ?? 0) + 1)
  }

  const reactionsCountByMem = new Map<string, number>()
  for (const row of reactionRows) {
    reactionsCountByMem.set(row.memoryId, (reactionsCountByMem.get(row.memoryId) ?? 0) + 1)
  }

  const q = filters.query?.trim().toLowerCase() ?? ''

  const filtered = allMemories.filter((mem) => {
    const tagged = peopleByMem.get(mem.id) ?? []
    if (
      filters.viewer &&
      !canViewMemory({
        visibility: mem.visibility,
        authorProfileId: mem.authorProfileId,
        taggedProfileIds: tagged.map((p) => p.id),
        viewerProfileId: filters.viewer.profileId,
        viewerRole: filters.viewer.role,
      })
    ) {
      return false
    }
    if (filters.year && Number(mem.happenedAt.slice(0, 4)) !== filters.year) {
      return false
    }
    if (filters.profileId) {
      const isAuthorOrTagged =
        mem.authorProfileId === filters.profileId || tagged.some((p) => p.id === filters.profileId)
      if (!isAuthorOrTagged) return false
    }
    const items = mediaByMem.get(mem.id) ?? []
    if (filters.mediaKind === 'photo' && !items.some((i) => i.kind === 'photo')) return false
    if (filters.mediaKind === 'video' && !items.some((i) => i.kind === 'video')) return false
    if (filters.mediaKind === 'audio' && !items.some((i) => i.kind === 'audio')) return false
    if (q) {
      const haystack = `${mem.title} ${richTextToPlainText(mem.story)} ${mem.locationName} ${mem.transcriptAggregate}`.toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })

  // Hydrate lightweight signed URLs (cover photo thumb, video poster thumb, inline audio)
  const hydrated = await Promise.all(
    filtered.map(async (mem): Promise<MemoryCardItem> => {
      const items = mediaByMem.get(mem.id) ?? []
      const photos = items.filter((i) => i.kind === 'photo')
      const videos = items.filter((i) => i.kind === 'video')
      const audios = items.filter((i) => i.kind === 'audio')
      const firstPhoto = photos[0] ?? null
      const firstVideo = videos[0] ?? null

      const [coverThumbUrl, coverFullUrl, videoThumbUrl, videoStreamUrl, hydratedVoices] =
        await Promise.all([
          firstPhoto?.thumbKey
            ? createPresignedReadUrl({ key: firstPhoto.thumbKey })
            : Promise.resolve(null),
          firstPhoto
            ? createPresignedReadUrl({ key: firstPhoto.storageKey })
            : Promise.resolve(null),
          firstVideo?.thumbKey
            ? createPresignedReadUrl({ key: firstVideo.thumbKey })
            : Promise.resolve(null),
          firstVideo
            ? createPresignedReadUrl({ key: firstVideo.storageKey })
            : Promise.resolve(null),
          Promise.all(
            audios.map(
              async (a): Promise<HydratedMediaItem> => ({
                id: a.id,
                kind: 'audio',
                url: await createPresignedReadUrl({ key: a.storageKey }),
                thumbUrl: null,
                caption: a.caption,
                width: null,
                height: null,
                durationSeconds: a.durationSeconds,
                filterApplied: a.filterApplied,
                transcript: a.transcript,
                sortOrder: a.sortOrder,
              }),
            ),
          ),
        ])

      const author = profileMap.get(mem.authorProfileId)

      return {
        id: mem.id,
        title: mem.title,
        story: mem.story,
        happenedAt: mem.happenedAt,
        happenedPrecision: mem.happenedPrecision,
        locationName: mem.locationName,
        mood: mem.mood,
        visibility: mem.visibility,
        isPinned: mem.isPinned,
        transcriptAggregate: mem.transcriptAggregate,
        createdAt: mem.createdAt.toISOString(),
        authorProfileId: mem.authorProfileId,
        authorName: author?.displayName ?? 'Familia',
        authorEmoji: author?.avatarEmoji ?? '🌿',
        authorAvatarUrl: avatarUrlMap.get(mem.authorProfileId) ?? null,
        coverPhoto: firstPhoto
          ? {
              id: firstPhoto.id,
              kind: 'photo',
              url: coverFullUrl,
              thumbUrl: coverThumbUrl ?? coverFullUrl,
              caption: firstPhoto.caption,
              width: firstPhoto.width,
              height: firstPhoto.height,
              durationSeconds: null,
              filterApplied: firstPhoto.filterApplied,
              transcript: '',
              sortOrder: firstPhoto.sortOrder,
            }
          : null,
        coverVideo: firstVideo
          ? {
              id: firstVideo.id,
              kind: 'video',
              url: videoStreamUrl,
              thumbUrl: videoThumbUrl,
              caption: firstVideo.caption,
              width: firstVideo.width,
              height: firstVideo.height,
              durationSeconds: firstVideo.durationSeconds,
              filterApplied: 'original',
              transcript: '',
              sortOrder: firstVideo.sortOrder,
            }
          : null,
        photoCount: photos.length,
        videoCount: videos.length,
        voiceNotes: hydratedVoices,
        people: peopleByMem.get(mem.id) ?? [],
        notesCount: notesCountByMem.get(mem.id) ?? 0,
        reactionsCount: reactionsCountByMem.get(mem.id) ?? 0,
      }
    }),
  )

  return { memories: hydrated, availableYears }
}

export async function getMemoryDetail(
  familyId: string,
  memoryId: string,
  viewerProfileId: string,
  viewerRole: FamilyRole = 'member',
): Promise<MemoryDetailItem | null> {
  const db = getDb()
  if (!db) return null

  const [mem] = await db
    .select()
    .from(schema.memories)
    .where(and(eq(schema.memories.id, memoryId), eq(schema.memories.familyId, familyId)))
    .limit(1)

  if (!mem) return null

  const [profiles, mediaRows, peopleRows, noteRows, reactionRows] = await Promise.all([
    db.select().from(schema.familyProfiles).where(eq(schema.familyProfiles.familyId, familyId)),
    db
      .select()
      .from(schema.memoryMedia)
      .where(
        and(eq(schema.memoryMedia.memoryId, memoryId), eq(schema.memoryMedia.familyId, familyId)),
      )
      .orderBy(asc(schema.memoryMedia.sortOrder)),
    db
      .select()
      .from(schema.memoryPeople)
      .where(
        and(eq(schema.memoryPeople.memoryId, memoryId), eq(schema.memoryPeople.familyId, familyId)),
      ),
    db
      .select()
      .from(schema.memoryNotes)
      .where(
        and(eq(schema.memoryNotes.memoryId, memoryId), eq(schema.memoryNotes.familyId, familyId)),
      )
      .orderBy(asc(schema.memoryNotes.createdAt)),
    db
      .select()
      .from(schema.memoryReactions)
      .where(
        and(
          eq(schema.memoryReactions.memoryId, memoryId),
          eq(schema.memoryReactions.familyId, familyId),
        ),
      ),
  ])

  const profileMap = new Map(profiles.map((p) => [p.id, p]))
  const avatarUrlMap = new Map<string, string | null>(
    await Promise.all(
      profiles.map(async (p): Promise<[string, string | null]> => [
        p.id,
        p.avatarPath ? await createPresignedReadUrl({ key: p.avatarPath }) : null,
      ]),
    ),
  )
  const author = profileMap.get(mem.authorProfileId)

  const hydratedMedia = await Promise.all(
    mediaRows.map(
      async (row): Promise<HydratedMediaItem> => ({
        id: row.id,
        kind: row.kind,
        url: await createPresignedReadUrl({ key: row.storageKey }),
        thumbUrl: row.thumbKey ? await createPresignedReadUrl({ key: row.thumbKey }) : null,
        caption: row.caption,
        width: row.width,
        height: row.height,
        durationSeconds: row.durationSeconds,
        filterApplied: row.filterApplied,
        transcript: row.transcript,
        sortOrder: row.sortOrder,
      }),
    ),
  )

  const people: TaggedPersonSummary[] = peopleRows
    .map((r) => profileMap.get(r.profileId))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      id: p.id,
      displayName: p.displayName,
      relationshipLabel: p.relationshipLabel,
      avatarEmoji: p.avatarEmoji,
      avatarUrl: avatarUrlMap.get(p.id) ?? null,
    }))

  if (
    !canViewMemory({
      visibility: mem.visibility,
      authorProfileId: mem.authorProfileId,
      taggedProfileIds: people.map((p) => p.id),
      viewerProfileId,
      viewerRole,
    })
  ) {
    return null
  }

  const notes: MemoryNoteItem[] = noteRows.map((n) => {
    const noteAuthor = profileMap.get(n.authorProfileId)
    return {
      id: n.id,
      content: n.content,
      createdAt: n.createdAt.toISOString(),
      authorProfileId: n.authorProfileId,
      authorName: noteAuthor?.displayName ?? 'Familia',
      authorEmoji: noteAuthor?.avatarEmoji ?? '🌼',
      authorAvatarUrl: avatarUrlMap.get(n.authorProfileId) ?? null,
      authorRelation: noteAuthor?.relationshipLabel ?? '',
    }
  })

  const groupedReactions = new Map<MemoryReactionKind, { names: string[]; reactedByMe: boolean }>()
  for (const r of reactionRows) {
    const entry = groupedReactions.get(r.reaction) ?? { names: [], reactedByMe: false }
    const p = profileMap.get(r.profileId)
    if (p) entry.names.push(p.displayName)
    if (r.profileId === viewerProfileId) entry.reactedByMe = true
    groupedReactions.set(r.reaction, entry)
  }

  const reactions: ReactionSummary[] = Array.from(groupedReactions.entries()).map(
    ([reaction, info]) => ({
      reaction,
      count: info.names.length,
      reactedByMe: info.reactedByMe,
      profileNames: info.names,
    }),
  )

  return {
    id: mem.id,
    title: mem.title,
    story: mem.story,
    happenedAt: mem.happenedAt,
    happenedPrecision: mem.happenedPrecision,
    locationName: mem.locationName,
    mood: mem.mood,
    visibility: mem.visibility,
    isPinned: mem.isPinned,
    transcriptAggregate: mem.transcriptAggregate,
    createdAt: mem.createdAt.toISOString(),
    authorProfileId: mem.authorProfileId,
    authorName: author?.displayName ?? 'Familia',
    authorEmoji: author?.avatarEmoji ?? '🌿',
    authorAvatarUrl: avatarUrlMap.get(mem.authorProfileId) ?? null,
    photos: hydratedMedia.filter((m) => m.kind === 'photo'),
    videos: hydratedMedia.filter((m) => m.kind === 'video'),
    visualMedia: hydratedMedia.filter((m) => m.kind === 'photo' || m.kind === 'video'),
    voiceNotes: hydratedMedia.filter((m) => m.kind === 'audio'),
    people,
    notes,
    reactions,
  }
}
