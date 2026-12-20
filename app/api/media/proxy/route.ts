import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { getActiveFamilyContext } from '@/lib/family/context'
import { createPresignedReadUrl } from '@/lib/storage/r2'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Authenticated same-origin proxy for reading an existing family photo (Canvas Photo Studio
 * & Video Recap generator) or family soundtrack (Video Recap audio muxing).
 * Avoids Chrome's cross-origin 304 cache conflict with direct R2 signed URLs.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const mediaId = searchParams.get('mediaId') ?? ''
  const trackId = searchParams.get('trackId') ?? ''

  const hasMedia = UUID_REGEX.test(mediaId)
  const hasTrack = UUID_REGEX.test(trackId)
  if (!hasMedia && !hasTrack) {
    return NextResponse.json({ error: 'Invalid mediaId or trackId' }, { status: 400 })
  }

  const db = getDb()
  const ctx = await getActiveFamilyContext()
  if (!db || !ctx.configured || !ctx.family || !ctx.profile) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let storageKey: string | null = null
  let fallbackMime = 'image/webp'

  if (hasMedia) {
    const [media] = await db
      .select({ storageKey: schema.memoryMedia.storageKey })
      .from(schema.memoryMedia)
      .where(
        and(
          eq(schema.memoryMedia.id, mediaId),
          eq(schema.memoryMedia.familyId, ctx.family.id),
          eq(schema.memoryMedia.kind, 'photo'),
        ),
      )
      .limit(1)
    storageKey = media?.storageKey ?? null
  } else if (hasTrack) {
    const [track] = await db
      .select({ storageKey: schema.familyTracks.storageKey })
      .from(schema.familyTracks)
      .where(
        and(
          eq(schema.familyTracks.id, trackId),
          eq(schema.familyTracks.familyId, ctx.family.id),
        ),
      )
      .limit(1)
    storageKey = track?.storageKey ?? null
    fallbackMime = 'audio/mpeg'
  }

  if (!storageKey) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const signedUrl = await createPresignedReadUrl({
    key: storageKey,
    expiresInSeconds: 180,
  })
  if (!signedUrl) {
    return NextResponse.json({ error: 'Storage unavailable' }, { status: 503 })
  }

  const upstream = await fetch(signedUrl)
  if (!upstream.ok) {
    return NextResponse.json({ error: 'Failed to load media' }, { status: 502 })
  }

  const contentType = upstream.headers.get('content-type') || fallbackMime
  const buffer = await upstream.arrayBuffer()

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=300',
    },
  })
}
