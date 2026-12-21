function normalizeOrigin(raw: string | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed.replace(/\/+$/, '')
  }
  return `https://${trimmed.replace(/\/+$/, '')}`
}

export function getSiteUrl(): string {
  return (
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ??
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
    normalizeOrigin(process.env.VERCEL_URL) ??
    'http://localhost:3000'
  )
}

export function getTrustedOrigins(): string[] {
  const candidates = [
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL),
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL),
    normalizeOrigin(process.env.VERCEL_URL),
    'http://localhost:3000',
  ].filter((origin): origin is string => Boolean(origin))

  return Array.from(new Set(candidates))
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim()
  return Boolean(url && (url.startsWith('postgres://') || url.startsWith('postgresql://')))
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET_NAME?.trim(),
  )
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim())
}

export function isGoogleAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  )
}

export function getStripeSecretKey(): string | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  return key ? key : null
}

export function getStripeWebhookSecret(): string | null {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
  return secret ? secret : null
}

export function getStripePriceIdMonthly(): string | null {
  const id = process.env.STRIPE_PRICE_ID_MONTHLY?.trim()
  return id ? id : null
}

export function getStripePriceIdYearly(): string | null {
  const id = process.env.STRIPE_PRICE_ID_YEARLY?.trim()
  return id ? id : null
}

export function isStripeConfigured(): boolean {
  return Boolean(
    getStripeSecretKey() && (getStripePriceIdMonthly() || getStripePriceIdYearly()),
  )
}

export function isFreePlusFamily(familyId: string): boolean {
  const raw = process.env.FREE_PLUS_FAMILY_IDS?.trim()
  if (!raw) return false
  return raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .includes(familyId)
}
