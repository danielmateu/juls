import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { isR2Configured } from '@/lib/config'

const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/

let cachedClient: S3Client | null = null

export function resolveR2Endpoint(rawAccountIdOrUrl: string): string {
  const cleaned = rawAccountIdOrUrl.trim().replace(/\/+$/, '')
  if (cleaned.startsWith('https://') || cleaned.startsWith('http://')) {
    return cleaned
  }
  return `https://${cleaned}.r2.cloudflarestorage.com`
}

function getR2Client(): { client: S3Client; bucket: string } | null {
  if (!isR2Configured()) return null
  const accountId = process.env.R2_ACCOUNT_ID!.trim()
  const accessKeyId = process.env.R2_ACCESS_KEY_ID!.trim()
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY!.trim()
  const bucket = process.env.R2_BUCKET_NAME!.trim()

  if (!cachedClient) {
    cachedClient = new S3Client({
      region: 'auto',
      endpoint: resolveR2Endpoint(accountId),
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: { accessKeyId, secretAccessKey },
    })
  }

  return { client: cachedClient, bucket }
}

/**
 * Builds a strictly scoped R2 object key: `{familyId}/{memoryId}/{filename}`.
 * Prevents path traversal and ensures every media file belongs to one family prefix.
 */
export function buildMediaObjectKey(familyId: string, memoryId: string, filename: string): string {
  const cleanFile = filename.trim().replace(/[^a-zA-Z0-9._-]/g, '_')
  if (!SAFE_SEGMENT.test(familyId) || !SAFE_SEGMENT.test(memoryId) || !cleanFile || cleanFile.startsWith('.')) {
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
  const r2 = getR2Client()
  if (!r2) return null

  const command = new PutObjectCommand({
    Bucket: r2.bucket,
    Key: params.key,
    ContentType: params.contentType,
  })

  return getSignedUrl(r2.client, command, { expiresIn: params.expiresInSeconds ?? 600 })
}

export async function createPresignedReadUrl(params: {
  key: string
  expiresInSeconds?: number
}): Promise<string | null> {
  const r2 = getR2Client()
  if (!r2) return null

  const command = new GetObjectCommand({
    Bucket: r2.bucket,
    Key: params.key,
  })

  return getSignedUrl(r2.client, command, { expiresIn: params.expiresInSeconds ?? 3600 })
}

export async function deleteMediaObject(key: string): Promise<boolean> {
  const r2 = getR2Client()
  if (!r2) return false

  await r2.client.send(
    new DeleteObjectCommand({
      Bucket: r2.bucket,
      Key: key,
    }),
  )
  return true
}
