'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { KeyRound, Mail, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { authClient } from '@/lib/auth/client'
import { useJuls } from '@/components/providers/juls-providers'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'

interface PasswordlessAuthFormProps {
  nextPath?: string
  databaseConfigured: boolean
  onAuthenticated?: () => void
}

export function PasswordlessAuthForm({
  nextPath = '/album',
  databaseConfigured,
  onAuthenticated,
}: PasswordlessAuthFormProps) {
  const { t } = useJuls()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [isPending, startTransition] = useTransition()

  if (!databaseConfigured) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-warm-tint)]/70 p-5 text-sm">
        <div className="mb-1.5 flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          {t('auth.supabaseMissingTitle')}
        </div>
        <p className="leading-relaxed text-[var(--ink-secondary)]">
          {t('auth.supabaseMissingDesc')}
        </p>
      </div>
    )
  }

  const handleSendCode = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const cleanEmail = email.trim()
      const [otpRes] = await Promise.all([
        authClient.emailOtp.sendVerificationOtp({
          email: cleanEmail,
          type: 'sign-in',
        }),
        authClient.signIn.magicLink({
          email: cleanEmail,
          callbackURL: nextPath,
        }),
      ])

      if (otpRes.error) {
        toast.error(otpRes.error.message || 'No pudimos enviar el código.')
        return
      }
      setCodeSent(true)
      toast.success(t('auth.codeSentTitle'))
    })
  }

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault()
    startTransition(async () => {
      const res = await authClient.signIn.emailOtp({
        email: email.trim(),
        otp: otp.trim(),
      })

      if (res.error) {
        toast.error(res.error.message || 'Código incorrecto o caducado.')
        return
      }

      if (onAuthenticated) {
        onAuthenticated()
      } else {
        router.push(nextPath)
      }
      router.refresh()
    })
  }

  if (!codeSent) {
    return (
      <form onSubmit={handleSendCode} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="juls-email">{t('auth.emailLabel')}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <Input
              id="juls-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              className="pl-10"
            />
          </div>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? t('auth.sending') : t('auth.sendCode')}
        </Button>
      </form>
    )
  }

  return (
    <form onSubmit={handleVerifyOtp} className="space-y-4">
      <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-warm-tint)]/60 p-4 text-sm text-[var(--ink-secondary)]">
        <p className="font-semibold text-[var(--ink-primary)]">{t('auth.codeSentTitle')}</p>
        <p className="mt-1">{t('auth.codeSentDescription', { email })}</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="juls-otp">{t('auth.otpLabel')}</Label>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <Input
            id="juls-otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            placeholder={t('auth.otpPlaceholder')}
            className="pl-10 text-center text-lg font-semibold tracking-[0.35em]"
          />
        </div>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={isPending || otp.length < 6}>
        {isPending ? t('auth.verifying') : t('auth.verifyCode')}
      </Button>

      <button
        type="button"
        onClick={() => {
          setCodeSent(false)
          setOtp('')
        }}
        className="w-full cursor-pointer text-center text-xs font-medium text-[var(--ink-secondary)] underline-offset-4 hover:underline"
      >
        {t('auth.changeEmail')}
      </button>
    </form>
  )
}
