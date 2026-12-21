import crypto from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { verifyStripeWebhookSignature } from '@/lib/billing/stripe'

describe('stripe webhook signature verification', () => {
  const secret = 'whsec_test_juls_secret_12345'
  const payload = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' })

  function sign(raw: string, ts: number, sec = secret) {
    const sig = crypto.createHmac('sha256', sec).update(`${ts}.${raw}`, 'utf8').digest('hex')
    return `t=${ts},v1=${sig}`
  }

  it('accepts valid signatures within tolerance window', () => {
    const now = 1_760_000_000
    const header = sign(payload, now - 30)
    expect(verifyStripeWebhookSignature(payload, header, secret, 300, now)).toBe(true)
  })

  it('rejects tampered payloads, wrong secrets, and expired timestamps', () => {
    const now = 1_760_000_000
    const validHeader = sign(payload, now)
    expect(verifyStripeWebhookSignature(`${payload} `, validHeader, secret, 300, now)).toBe(false)
    expect(verifyStripeWebhookSignature(payload, validHeader, 'whsec_wrong', 300, now)).toBe(false)
    expect(verifyStripeWebhookSignature(payload, sign(payload, now - 600), secret, 300, now)).toBe(
      false,
    )
    expect(verifyStripeWebhookSignature(payload, null, secret, 300, now)).toBe(false)
  })
})
