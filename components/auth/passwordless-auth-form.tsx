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
  googleEnabled?: boolean
  onAuthenticated?: () => void
}

function GoogleMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  )
}

export function PasswordlessAuthForm({
  nextPath = '/album',
  databaseConfigured,
  googleEnabled = false,
  onAuthenticated,
}: PasswordlessAuthFormProps) {
  const { t } = useJuls()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [isGooglePending, setIsGooglePending] = useState(false)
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

  const handleGoogleSignIn = async () => {
    setIsGooglePending(true)
    try {
      const res = await authClient.signIn.social({
        provider: 'google',
        callbackURL: nextPath,
      })
      if (res?.error) {
        toast.error(res.error.message || t('auth.googleError'))
        setIsGooglePending(false)
      }
    } catch {
      toast.error(t('auth.googleError'))
      setIsGooglePending(false)
    }
  }

  if (!codeSent) {
    return (
      <div className="space-y-4">
        {googleEnabled && (
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              disabled={isPending || isGooglePending}
              onClick={handleGoogleSignIn}
            >
              <GoogleMark className="h-4 w-4 shrink-0" />
              {isGooglePending ? t('auth.redirectingGoogle') : t('auth.continueWithGoogle')}
            </Button>

            <div className="relative flex items-center py-1">
              <div className="h-px flex-1 bg-[var(--border-soft)]" />
              <span className="px-3 text-xs font-medium text-[var(--ink-muted)]">
                {t('auth.orContinueWithEmail')}
              </span>
              <div className="h-px flex-1 bg-[var(--border-soft)]" />
            </div>
          </>
        )}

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
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={isPending || isGooglePending}
          >
            {isPending ? t('auth.sending') : t('auth.sendCode')}
          </Button>
        </form>
      </div>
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
