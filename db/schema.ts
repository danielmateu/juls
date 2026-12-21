import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

// ============================================================================
// 1. Better Auth Core Tables (Neon PostgreSQL)
// ============================================================================

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('idx_session_user').on(table.userId)],
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_account_user').on(table.userId)],
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_verification_identifier').on(table.identifier)],
)

// ============================================================================
// 2. Juls Domain Enums
// ============================================================================

export const familyThemePresetEnum = pgEnum('family_theme_preset', [
  'polaroid-paper',
  'japanese-linen',
  'cozy-wood',
])

export const seasonModeEnum = pgEnum('season_mode', [
  'none',
  'auto',
  'winter',
  'spring',
  'summer',
  'autumn',
  'christmas',
  'halloween',
  'easter',
])

export const familyMemberRoleEnum = pgEnum('family_member_role', ['admin', 'member', 'viewer'])
export const familyMemberStatusEnum = pgEnum('family_member_status', [
  'active',
  'pending_approval',
  'suspended',
])
export const memoryDatePrecisionEnum = pgEnum('memory_date_precision', ['day', 'month', 'year'])
export const memoryMoodEnum = pgEnum('memory_mood', [
  'warm',
  'funny',
  'proud',
  'nostalgic',
  'everyday',
  'celebration',
])
export const memoryMediaKindEnum = pgEnum('memory_media_kind', ['photo', 'audio', 'video'])
export const memoryReactionKindEnum = pgEnum('memory_reaction_kind', [
  'heart',
  'tears',
  'laugh',
  'sparkle',
  'hug',
])
export const memoryVisibilityEnum = pgEnum('memory_visibility', ['family', 'tagged_only'])

// ============================================================================
// 3. Juls Family & Memory Tables (Fases 1 -> 5)
// ============================================================================

export const families = pgTable('families', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  logoEmoji: text('logo_emoji').notNull().default('🏡'),
  logoKey: text('logo_key'),
  themePreset: familyThemePresetEnum('theme_preset').notNull().default('polaroid-paper'),
  accentColor: text('accent_color').notNull().default('#C46D4E'),
  seasonMode: seasonModeEnum('season_mode').notNull().default('none'),
  requireInviteApproval: boolean('require_invite_approval').notNull().default(false),
  memberMaxPhotosPerMemory: integer('member_max_photos_per_memory').notNull().default(6),
  planTier: text('plan_tier').notNull().default('free'),
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id'),
  planCurrentPeriodEnd: timestamp('plan_current_period_end', { withTimezone: true }),
  aiUsageCount: integer('ai_usage_count').notNull().default(0),
  aiUsagePeriodStart: timestamp('ai_usage_period_start', { withTimezone: true })
    .notNull()
    .defaultNow(),
  createdBy: text('created_by')
    .notNull()
    .references(() => user.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const familyProfiles = pgTable(
  'family_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    // Nullable so babies, kids, grandparents without smartphones, or pets can exist and be claimed later
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    displayName: text('display_name').notNull(),
    relationshipLabel: text('relationship_label').notNull().default(''),
    avatarEmoji: text('avatar_emoji').notNull().default('🌿'),
    avatarPath: text('avatar_path'),
    birthDate: date('birth_date'),
    role: familyMemberRoleEnum('role').notNull().default('member'),
    status: familyMemberStatusEnum('status').notNull().default('active'),
    maxPhotosPerMemory: integer('max_photos_per_memory'),
    allowedSections: jsonb('allowed_sections').$type<string[] | null>(),
    isMemorial: boolean('is_memorial').notNull().default(false),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_family_profiles_family').on(table.familyId),
    index('idx_family_profiles_user').on(table.userId),
    uniqueIndex('uq_family_profiles_family_user').on(table.familyId, table.userId),
  ],
)

export const familyInvites = pgTable(
  'family_invites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    code: text('code').notNull().unique(),
    label: text('label').notNull().default(''),
    inviteeEmail: text('invitee_email'),
    targetProfileId: uuid('target_profile_id').references(() => familyProfiles.id, {
      onDelete: 'set null',
    }),
    role: familyMemberRoleEnum('role').notNull().default('member'),
    maxUses: integer('max_uses').notNull().default(5),
    usesCount: integer('uses_count').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_family_invites_family').on(table.familyId),
    index('idx_family_invites_code').on(table.code),
  ],
)

export const memories = pgTable(
  'memories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    authorProfileId: uuid('author_profile_id')
      .notNull()
      .references(() => familyProfiles.id, { onDelete: 'restrict' }),
    title: text('title').notNull().default(''),
    story: text('story').notNull().default(''),
    happenedAt: date('happened_at').notNull(),
    happenedPrecision: memoryDatePrecisionEnum('happened_precision').notNull().default('day'),
    locationName: text('location_name').notNull().default(''),
    mood: memoryMoodEnum('mood').notNull().default('warm'),
    visibility: memoryVisibilityEnum('visibility').notNull().default('family'),
    isPinned: boolean('is_pinned').notNull().default(false),
    transcriptAggregate: text('transcript_aggregate').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_memories_family_happened').on(table.familyId, table.happenedAt)],
)

export const memoryMedia = pgTable(
  'memory_media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memoryId: uuid('memory_id')
      .notNull()
      .references(() => memories.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    kind: memoryMediaKindEnum('kind').notNull(),
    // R2 private object key: {familyId}/{memoryId}/{fileId}.webp|webm|m4a
    storageKey: text('storage_key').notNull(),
    thumbKey: text('thumb_key'),
    caption: text('caption').notNull().default(''),
    width: integer('width'),
    height: integer('height'),
    durationSeconds: integer('duration_seconds'),
    filterApplied: text('filter_applied').notNull().default('original'),
    transcript: text('transcript').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_memory_media_memory').on(table.memoryId, table.sortOrder)],
)

export const memoryPeople = pgTable(
  'memory_people',
  {
    memoryId: uuid('memory_id')
      .notNull()
      .references(() => memories.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => familyProfiles.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.memoryId, table.profileId] })],
)

export const memoryNotes = pgTable(
  'memory_notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memoryId: uuid('memory_id')
      .notNull()
      .references(() => memories.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    authorProfileId: uuid('author_profile_id')
      .notNull()
      .references(() => familyProfiles.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_memory_notes_memory').on(table.memoryId, table.createdAt)],
)

export const memoryReactions = pgTable(
  'memory_reactions',
  {
    memoryId: uuid('memory_id')
      .notNull()
      .references(() => memories.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => familyProfiles.id, { onDelete: 'cascade' }),
    reaction: memoryReactionKindEnum('reaction').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.memoryId, table.profileId, table.reaction] })],
)

export const timeCapsules = pgTable(
  'time_capsules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    authorProfileId: uuid('author_profile_id')
      .notNull()
      .references(() => familyProfiles.id, { onDelete: 'restrict' }),
    title: text('title').notNull(),
    sealLabel: text('seal_label').notNull().default(''),
    sealColor: text('seal_color').notNull().default('#B84A39'),
    unlockAt: timestamp('unlock_at', { withTimezone: true }).notNull(),
    openedAt: timestamp('opened_at', { withTimezone: true }),
    openedByProfileId: uuid('opened_by_profile_id').references(() => familyProfiles.id, {
      onDelete: 'set null',
    }),
    message: text('message').notNull().default(''),
    recipientProfileIds: jsonb('recipient_profile_ids').$type<string[]>().notNull().default([]),
    mediaKeys: jsonb('media_keys').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_time_capsules_family_unlock').on(table.familyId, table.unlockAt)],
)

export const quotes = pgTable(
  'quotes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    speakerProfileId: uuid('speaker_profile_id')
      .notNull()
      .references(() => familyProfiles.id, { onDelete: 'restrict' }),
    authorProfileId: uuid('author_profile_id')
      .notNull()
      .references(() => familyProfiles.id, { onDelete: 'restrict' }),
    quoteText: text('quote_text').notNull(),
    context: text('context').notNull().default(''),
    saidAt: date('said_at').notNull(),
    audioKey: text('audio_key'),
    audioDurationSeconds: integer('audio_duration_seconds'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_quotes_family_said').on(table.familyId, table.saidAt)],
)

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  onThisDayEnabled: boolean('on_this_day_enabled').notNull().default(true),
  capsuleUnlockEnabled: boolean('capsule_unlock_enabled').notNull().default(true),
  newMemoryEnabled: boolean('new_memory_enabled').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const familyTracks = pgTable(
  'family_tracks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    uploadedByProfileId: uuid('uploaded_by_profile_id').references(() => familyProfiles.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    artist: text('artist').notNull().default(''),
    storageKey: text('storage_key').notNull(),
    durationSeconds: integer('duration_seconds'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_family_tracks_family').on(table.familyId, table.createdAt)],
)

export const familyMessages = pgTable(
  'family_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    authorProfileId: uuid('author_profile_id')
      .notNull()
      .references(() => familyProfiles.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    sharedMemoryId: uuid('shared_memory_id').references(() => memories.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_family_messages_family_created').on(table.familyId, table.createdAt)],
)
