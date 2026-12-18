import { neon } from '@neondatabase/serverless'
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http'
import * as schema from '@/db/schema'
import { isDatabaseConfigured } from '@/lib/config'

let cachedDb: NeonHttpDatabase<typeof schema> | null = null

export function getDb(): NeonHttpDatabase<typeof schema> | null {
  if (!isDatabaseConfigured()) return null
  if (cachedDb) return cachedDb

  const sql = neon(process.env.DATABASE_URL!.trim())
  cachedDb = drizzle(sql, { schema })
  return cachedDb
}

export { schema }
