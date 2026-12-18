import { AwsClient } from 'aws4fetch'
import { isR2Configured } from '@/lib/config'

const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/

interface R2Runtime {
  client: AwsClient
  endpoint: string
  bucket: string
}

let cachedRuntime: R2Runtime | null = null

export function resolveR2Endpoint(rawAccountIdOrUrl: string): string {
  const cleaned = rawAccountIdOrUrl.trim().replace(/\/+$/, '')
  if (cleaned.startsWith('https://') || cleaned.startsWith('http://')) {
    return cleaned
  }
  return `https://${cleaned}.r2.cloudflarestorage.com`
}

function getR2Runtime(): R2Runtime | null {
  if (!isR2Configured()) return null

  if (!cachedRuntime) {
    const accountId = process.env.R2_ACCOUNT_ID!.trim()
    const accessKeyId = process.env.R2_ACCESS_KEY_ID!.trim()
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY!.trim()
    const bucket = process.env.R2_BUCKET_NAME!.trim()

    cachedRuntime = {
      client: new AwsClient({
        accessKeyId,
        secretAccessKey,
        service: 's3',
        region: 'auto',
      }),
      endpoint: resolveR2Endpoint(accountId),
      bucket,
    }
  }

  return cachedRuntime
}

function buildObjectUrl(runtime: R2Runtime, key: string): URL {
  const encodedKey = key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  return new URL(`${runtime.endpoint}/${encodeURIComponent(runtime.bucket)}/${encodedKey}`)
}

/**
 * Builds a strictly scoped R2 object key: `{familyId}/{memoryId}/{filename}`.
 * Prevents path traversal and ensures every media file belongs to one family prefix.
 */
export function buildMediaObjectKey(familyId: string, memoryId: string, filename: string): string {
  const cleanFile = filename.trim().replace(/[^a-zA-Z0-9._-]/g, '_')
  if (
    !SAFE_SEGMENT.test(familyId) ||
    !SAFE_SEGMENT.test(memoryId) ||
    !cleanFile ||
    cleanFile.startsWith('.')
  ) {
    throw new Error('Invalid R2 media key segments')
  }
  return `${familyId}/${memoryId}/${cleanFile}`
}

export function isFamilyScopedKey(key: string, familyId: string): boolean {
  if (!key || !familyId || key.includes('..')) return false
  return key.startsWith(`${familyId}/`)
}

export async function createPresignedUploadUrl(params: {
  key: string
  contentType: string
  expiresInSeconds?: number
}): Promise<string | null> {
  const runtime = getR2Runtime()
  if (!runtime) return null

  const url = buildObjectUrl(runtime, params.key)
  url.searchParams.set('X-Amz-Expires', String(params.expiresInSeconds ?? 600))

  const signed = await runtime.client.sign(
    new Request(url, {
      method: 'PUT',
      headers: { 'Content-Type': params.contentType },
    }),
    { aws: { signQuery: true } },
  )

  return signed.url
}

export async function createPresignedReadUrl(params: {
  key: string
  expiresInSeconds?: number
}): Promise<string | null> {
  const runtime = getR2Runtime()
  if (!runtime) return null

  const url = buildObjectUrl(runtime, params.key)
  url.searchParams.set('X-Amz-Expires', String(params.expiresInSeconds ?? 3600))

  const signed = await runtime.client.sign(new Request(url, { method: 'GET' }), {
    aws: { signQuery: true },
  })

  return signed.url
}

export async function deleteMediaObject(key: string): Promise<boolean> {
  const runtime = getR2Runtime()
  if (!runtime) return false

  const url = buildObjectUrl(runtime, key)
  const res = await runtime.client.fetch(url, { method: 'DELETE' })
  return res.ok || res.status === 404
}
