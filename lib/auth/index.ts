import { headers } from 'next/headers'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import { emailOTP, magicLink } from 'better-auth/plugins'
import { getDb, schema } from '@/db'
import { getSiteUrl, getTrustedOrigins } from '@/lib/config'
import { sendAuthOtpEmail, sendMagicLinkEmail } from '@/lib/mail'

function createAuthInstance() {
  const db = getDb()
  if (!db) return null

  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

  return betterAuth({
    appName: 'Juls',
    baseURL: getSiteUrl(),
    trustedOrigins: getTrustedOrigins(),
    secret:
      process.env.BETTER_AUTH_SECRET?.trim() ||
      'juls-dev-fallback-secret-please-set-in-env-local',
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema,
    }),
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ['google'],
      },
    },
    ...(googleClientId && googleClientSecret
      ? {
          socialProviders: {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
              prompt: 'select_account',
            },
          },
        }
      : {}),
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        async sendVerificationOTP({ email, otp }) {
          await sendAuthOtpEmail({ to: email, otp })
        },
      }),
      magicLink({
        expiresIn: 600,
        async sendMagicLink({ email, url }) {
          await sendMagicLinkEmail({ to: email, url })
        },
      }),
      nextCookies(),
    ],
  })
}

type JulsAuth = NonNullable<ReturnType<typeof createAuthInstance>>
let cachedAuth: JulsAuth | null = null

export function getAuth(): JulsAuth | null {
  if (cachedAuth) return cachedAuth
  cachedAuth = createAuthInstance()
  return cachedAuth
}

export async function getServerSession() {
  const auth = getAuth()
  if (!auth) return null
  return auth.api.getSession({
    headers: await headers(),
  })
}
