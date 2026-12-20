import { describe, expect, it } from 'vitest'
import { filterMemoriesForRecap } from './video-recap'
import type { MemoryCardItem } from '@/lib/memories/service'

function makeMemory(overrides: Partial<MemoryCardItem>): MemoryCardItem {
  return {
    id: overrides.id ?? 'm1',
    title: overrides.title ?? 'Recuerdo',
    story: '',
    happenedAt: overrides.happenedAt ?? '2026-10-17',
    happenedPrecision: 'day',
    locationName: '',
    mood: overrides.mood ?? 'warm',
    visibility: 'family',
    isPinned: false,
    transcriptAggregate: '',
    createdAt: '2026-10-17T10:00:00.000Z',
    authorProfileId: overrides.authorProfileId ?? 'p1',
    authorName: 'Dani',
    authorEmoji: 'avatar:notionists:aurora',
    coverPhoto:
      overrides.coverPhoto !== undefined
        ? overrides.coverPhoto
        : {
            id: 'photo-1',
            kind: 'photo',
            url: 'https://example.test/p.webp',
            thumbUrl: 'https://example.test/t.webp',
            caption: '',
            width: 800,
            height: 1000,
            durationSeconds: null,
            filterApplied: 'original',
            transcript: '',
            sortOrder: 0,
          },
    coverVideo: null,
    photoCount: 1,
    videoCount: 0,
    voiceNotes: [],
    people: overrides.people ?? [],
    notesCount: 0,
    reactionsCount: 0,
  }
}

describe('filterMemoriesForRecap', () => {
  const sample = [
    makeMemory({ id: 'm-oct-17', happenedAt: '2026-10-17', mood: 'celebration' }),
    makeMemory({
      id: 'm-oct-12',
      happenedAt: '2026-10-12',
      mood: 'funny',
      people: [{ id: 'julia', displayName: 'Júlia', relationshipLabel: 'Hija', avatarEmoji: '' }],
    }),
    makeMemory({ id: 'm-sep-05', happenedAt: '2026-09-05', mood: 'celebration' }),
    makeMemory({ id: 'm-no-photo', happenedAt: '2026-10-16', coverPhoto: null }),
  ]

  it('filters monthly recaps chronologically and skips photo-less memories', () => {
    const res = filterMemoriesForRecap(sample, { scope: 'month', year: 2026, month: 10 })
    expect(res.map((m) => m.id)).toEqual(['m-oct-12', 'm-oct-17'])
  })

  it('filters weekly recaps around the 7-day window', () => {
    const res = filterMemoriesForRecap(sample, {
      scope: 'week',
      year: 2026,
      month: 10,
      weekEndIso: '2026-10-17',
    })
    expect(res.map((m) => m.id)).toEqual(['m-oct-12', 'm-oct-17'])
  })

  it('filters by mood or tagged person', () => {
    const byMood = filterMemoriesForRecap(sample, {
      scope: 'mood',
      year: 2026,
      month: 10,
      mood: 'celebration',
    })
    expect(byMood.map((m) => m.id)).toEqual(['m-sep-05', 'm-oct-17'])

    const byPerson = filterMemoriesForRecap(sample, {
      scope: 'person',
      year: 2026,
      month: 10,
      personId: 'julia',
    })
    expect(byPerson.map((m) => m.id)).toEqual(['m-oct-12'])
  })
})
