import crypto from 'node:crypto'
import { getStripeSecretKey } from '@/lib/config'

const STRIPE_API_BASE = 'https://api.stripe.com/v1'

async function stripeRequest<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; params?: Record<string, string> } = {},
): Promise<T> {
  const secretKey = getStripeSecretKey()
  if (!secretKey) {
    throw new Error('Stripe is not configured')
  }

  const method = options.method ?? 'POST'
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey}`,
  }

  let body: string | undefined
  if (options.params && method === 'POST') {
    headers['Content-Type'] = 'application/x-www-form-urlencoded'
    body = new URLSearchParams(options.params).toString()
  }

  const res = await fetch(`${STRIPE_API_BASE}${path}`, {
    method,
    headers,
    body,
    cache: 'no-store',
  })

  const data = (await res.json()) as T & { error?: { message?: string } }
  if (!res.ok) {
    throw new Error(data.error?.message || `Stripe API error (${res.status})`)
  }
  return data
}

export async function createStripeCheckoutSession(input: {
  familyId: string
  familyName: string
  priceId: string
  customerId?: string | null
  customerEmail?: string | null
  successUrl: string
  cancelUrl: string
}): Promise<{ id: string; url: string }> {
  const params: Record<string, string> = {
    mode: 'subscription',
    'line_items[0][price]': input.priceId,
    'line_items[0][quantity]': '1',
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    client_reference_id: input.familyId,
    'metadata[familyId]': input.familyId,
    'metadata[familyName]': input.familyName,
    'subscription_data[metadata][familyId]': input.familyId,
    allow_promotion_codes: 'true',
  }

  if (input.customerId) {
    params.customer = input.customerId
  } else if (input.customerEmail) {
    params.customer_email = input.customerEmail
  }

  return stripeRequest<{ id: string; url: string }>('/checkout/sessions', {
    method: 'POST',
    params,
  })
}

export async function createStripeBillingPortalSession(input: {
  customerId: string
  returnUrl: string
}): Promise<{ url: string }> {
  return stripeRequest<{ url: string }>('/billing_portal/sessions', {
    method: 'POST',
    params: {
      customer: input.customerId,
      return_url: input.returnUrl,
    },
  })
}

export interface StripeSubscriptionObject {
  id: string
  customer: string
  status: string
  current_period_end?: number
  metadata?: Record<string, string>
}

export async function retrieveStripeSubscription(
  subscriptionId: string,
): Promise<StripeSubscriptionObject> {
  return stripeRequest<StripeSubscriptionObject>(
    `/subscriptions/${encodeURIComponent(subscriptionId)}`,
    { method: 'GET' },
  )
}

/**
 * Verifies a Stripe webhook `Stripe-Signature` header using HMAC-SHA256
 * with constant-time comparison and replay tolerance (default 5 minutes).
 */
export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  toleranceSeconds = 300,
  nowUnixSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!signatureHeader || !webhookSecret) return false

  const parts = signatureHeader.split(',')
  let timestamp: number | null = null
  const signatures: string[] = []

  for (const part of parts) {
    const [key, value] = part.trim().split('=', 2)
    if (!key || !value) continue
    if (key === 't') {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) timestamp = parsed
    } else if (key === 'v1') {
      signatures.push(value)
    }
  }

  if (!timestamp || signatures.length === 0) return false
  if (Math.abs(nowUnixSeconds - timestamp) > toleranceSeconds) return false

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestamp}.${rawBody}`, 'utf8')
    .digest('hex')

  const expectedBuf = Buffer.from(expected, 'hex')
  for (const sig of signatures) {
    if (!/^[a-f0-9]+$/i.test(sig) || sig.length !== expected.length) continue
    const sigBuf = Buffer.from(sig, 'hex')
    if (crypto.timingSafeEqual(expectedBuf, sigBuf)) {
      return true
    }
  }

  return false
}
