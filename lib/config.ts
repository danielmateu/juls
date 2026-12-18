export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (raw && (raw.startsWith('http://') || raw.startsWith('https://'))) {
    return raw.replace(/\/+$/, '')
  }
  return 'http://localhost:3000'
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
