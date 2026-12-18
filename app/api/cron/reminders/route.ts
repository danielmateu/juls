import { NextResponse } from 'next/server'
import { and, eq, gte, isNull, lte } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { isOnThisDay } from '@/lib/memories/date-utils'
import { isWebPushConfigured, sendWebPushNotification } from '@/lib/push/web-push'

/**
 * Daily gentle reminder job (compatible with Vercel Cron).
 * Protects execution with `CRON_SECRET` Bearer header.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim()
  if (cronSecret) {
    const authHeader = request.headers.get('authorization')
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  } else if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'CRON_SECRET not configured' }, { status: 503 })
  }

  const db = getDb()
  if (!db || !isWebPushConfigured()) {
    return NextResponse.json({ ok: true, sent: 0, reason: 'Database or VAPID not configured' })
  }

  const subs = await db.select().from(schema.pushSubscriptions)
  if (subs.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 })
  }

  const now = new Date()
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)

  let sent = 0
  let removed = 0

  for (const sub of subs) {
    const profiles = await db
      .select({ familyId: schema.familyProfiles.familyId })
      .from(schema.familyProfiles)
      .where(
        and(
          eq(schema.familyProfiles.userId, sub.userId),
          eq(schema.familyProfiles.status, 'active'),
        ),
      )

    const familyIds = Array.from(new Set(profiles.map((p) => p.familyId)))
    if (familyIds.length === 0) continue

    for (const familyId of familyIds) {
      // 1. On This Day gentle reminder
      if (sub.onThisDayEnabled) {
        const familyMemories = await db
          .select({
            id: schema.memories.id,
            title: schema.memories.title,
            happenedAt: schema.memories.happenedAt,
          })
          .from(schema.memories)
          .where(eq(schema.memories.familyId, familyId))

        const matches = familyMemories.filter((m) => isOnThisDay(m.happenedAt, now))
        if (matches.length > 0) {
          const first = matches[0]
          const yearsAgo = Math.max(1, now.getFullYear() - Number(first.happenedAt.slice(0, 4)))
          const res = await sendWebPushNotification(sub, {
            title: `Juls · Tal día como hoy hace ${yearsAgo} año(s)`,
            body: first.title || 'Tienes un recuerdo familiar esperándote en el álbum.',
            url: `/album/${first.id}`,
          })
          if (res.ok) {
            sent += 1
          } else if (res.gone) {
            await db.delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.id, sub.id))
            removed += 1
            break
          }
        }
      }

      // 2. Time capsule unlocked in the last 24h and still unopened
      if (sub.capsuleUnlockEnabled) {
        const unlockedToday = await db
          .select({ id: schema.timeCapsules.id, title: schema.timeCapsules.title })
          .from(schema.timeCapsules)
          .where(
            and(
              eq(schema.timeCapsules.familyId, familyId),
              isNull(schema.timeCapsules.openedAt),
              lte(schema.timeCapsules.unlockAt, now),
              gte(schema.timeCapsules.unlockAt, yesterday),
            ),
          )

        if (unlockedToday.length > 0) {
          const res = await sendWebPushNotification(sub, {
            title: 'Juls · ¡Una cápsula del tiempo ya se puede abrir!',
            body: `Rompe el lacre de «${unlockedToday[0].title}» en familia.`,
            url: '/capsules',
          })
          if (res.ok) {
            sent += 1
          } else if (res.gone) {
            await db.delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.id, sub.id))
            removed += 1
            break
          }
        }
      }
    }
  }

  return NextResponse.json({ ok: true, sent, removed })
}
