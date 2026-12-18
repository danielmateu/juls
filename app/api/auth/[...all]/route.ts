import { NextResponse } from 'next/server'
import { toNextJsHandler } from 'better-auth/next-js'
import { getAuth } from '@/lib/auth'

export async function GET(request: Request) {
  const auth = getAuth()
  if (!auth) {
    return NextResponse.json(
      { error: 'DATABASE_URL is not configured yet.' },
      { status: 503 },
    )
  }
  const handler = toNextJsHandler(auth)
  return handler.GET(request)
}

export async function POST(request: Request) {
  const auth = getAuth()
  if (!auth) {
    return NextResponse.json(
      { error: 'DATABASE_URL is not configured yet.' },
      { status: 503 },
    )
  }
  const handler = toNextJsHandler(auth)
  return handler.POST(request)
}
