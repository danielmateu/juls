'use client'

import { useEffect, useState, useTransition } from 'react'
import QRCode from 'qrcode'
import { MorphIcon } from 'morphicons/react'
import { Check as CheckIcon, Copy as CopyIcon } from 'lucide'
import {
  Check,
  MessageCircle,
  QrCode,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  addUnlinkedProfileAction,
  createFamilyInviteAction,
  decidePendingMemberAction,
  revokeInviteAction,
} from '@/app/actions/family'
import { useJuls } from '@/components/providers/juls-providers'
import {
  buildInviteUrl,
  buildWhatsAppShareUrl,
  getInviteStatus,
  type InviteExpiryPreset,
} from '@/lib/family/invite-utils'
import type { FamilyInviteRow, FamilyProfileRow } from '@/lib/family/context'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

const PROFILE_EMOJIS = ['🌱', '🧸', '👵', '👴', '🐶', '🐱', '🌻', '🕊️']

interface FamilyCircleClientProps {
  familyName: string
  siteUrl: string
  isAdmin: boolean
  supabaseConfigured: boolean
  profiles: FamilyProfileRow[]
  invites: FamilyInviteRow[]
}

export function FamilyCircleClient({
  familyName,
  siteUrl,
  isAdmin,
  supabaseConfigured,
  profiles,
  invites,
}: FamilyCircleClientProps) {
  const { t } = useJuls()
  const [isPending, startTransition] = useTransition()

  // Non-account profile form
  const [profileName, setProfileName] = useState('')
  const [profileRelation, setProfileRelation] = useState('')
  const [profileEmoji, setProfileEmoji] = useState('🌱')
  const [profileBirthDate, setProfileBirthDate] = useState('')
  const [profileMemorial, setProfileMemorial] = useState(false)

  // Invite form
  const [inviteLabel, setInviteLabel] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [targetProfileId, setTargetProfileId] = useState('')
  const [maxUses, setMaxUses] = useState(5)
  const [expiryPreset, setExpiryPreset] = useState<InviteExpiryPreset>('7d')

  // QR Modal & Copy morph state
  const [qrInvite, setQrInvite] = useState<{ code: string; url: string } | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    if (!qrInvite) return
    let active = true
    QRCode.toDataURL(qrInvite.url, {
      width: 280,
      margin: 2,
      color: { dark: '#2D2620', light: '#FFFDF9' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {
        if (active) setQrDataUrl('')
      })
    return () => {
      active = false
    }
  }, [qrInvite])

  const closeQrModal = () => {
    setQrInvite(null)
    setQrDataUrl('')
  }

  const activeMembers = profiles.filter((p) => p.status === 'active')
  const pendingMembers = profiles.filter((p) => p.status === 'pending_approval')
  const unlinkedProfiles = activeMembers.filter((p) => !p.user_id && !p.is_memorial)
  const activeInvites = invites.filter((inv) => getInviteStatus(inv) === 'active')

  const handleAddProfile = (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }
    startTransition(async () => {
      const res = await addUnlinkedProfileAction({
        displayName: profileName,
        relationshipLabel: profileRelation,
        avatarEmoji: profileEmoji,
        birthDate: profileBirthDate || null,
        isMemorial: profileMemorial,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setProfileName('')
      setProfileRelation('')
      setProfileBirthDate('')
      setProfileMemorial(false)
      toast.success(t('settings.savedToast'))
    })
  }

  const handleCreateInvite = (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabaseConfigured) {
      const demoCode = 'SOL-4821'
      setQrInvite({ code: demoCode, url: buildInviteUrl(siteUrl, demoCode) })
      return
    }
    startTransition(async () => {
      const res = await createFamilyInviteAction({
        label: inviteLabel,
        inviteeEmail: inviteEmail,
        targetProfileId,
        maxUses,
        expiryPreset,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setInviteLabel('')
      setInviteEmail('')
      setTargetProfileId('')
      setQrInvite({ code: res.invite.code, url: res.inviteUrl })
      toast.success(
        res.emailSent
          ? `${res.invite.code} · Email enviado`
          : `${res.invite.code} · Invitación lista`,
      )
    })
  }

  const handleCopy = async (text: string, keyId: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(keyId)
      setTimeout(() => {
        setCopiedKey((prev) => (prev === keyId ? null : prev))
      }, 1800)
      toast.success(t('common.copied'))
    } catch {
      toast.error('No se pudo copiar al portapapeles')
    }
  }

  const handleRevoke = (inviteId: string) => {
    startTransition(async () => {
      const res = await revokeInviteAction(inviteId)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success('Invitación revocada')
    })
  }

  const handlePendingDecision = (profileId: string, approve: boolean) => {
    startTransition(async () => {
      const res = await decidePendingMemberAction(profileId, approve)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(approve ? 'Familiar aprobado' : 'Solicitud rechazada')
    })
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-editorial text-3xl font-semibold text-[var(--ink-primary)]">
          {t('family.title')}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--ink-secondary)]">{t('family.subtitle')}</p>
      </div>

      {/* Pending approvals queue */}
      {isAdmin && pendingMembers.length > 0 && (
        <Card className="border-[var(--accent)]/40 bg-[var(--bg-warm-tint)]/50">
          <CardHeader>
            <CardTitle>{t('family.pendingTitle')}</CardTitle>
          </CardHeader>
          <div className="space-y-3">
            {pendingMembers.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3.5"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-surface-muted)] text-xl">
                    {member.avatar_emoji || '🌼'}
                  </span>
                  <div>
                    <p className="font-medium text-[var(--ink-primary)]">{member.display_name}</p>
                    {member.relationship_label && (
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {member.relationship_label}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={isPending}
                    onClick={() => handlePendingDecision(member.id, true)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t('family.approve')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handlePendingDecision(member.id, false)}
                  >
                    <X className="h-3.5 w-3.5" />
                    {t('family.reject')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Members + Add non-account profile */}
        <div className="space-y-6 lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[var(--accent)]" />
                {t('family.membersTitle')}
              </CardTitle>
            </CardHeader>

            <div className="space-y-2.5">
              {activeMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-xl shadow-xs">
                      {member.avatar_emoji || '🌿'}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {member.display_name}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {member.relationship_label || '—'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {member.is_memorial && <Badge tone="warm">{t('family.memorialBadge')}</Badge>}
                    {!member.user_id && <Badge tone="muted">{t('family.unlinkedBadge')}</Badge>}
                    {member.user_id && member.role === 'admin' && (
                      <Badge tone="accent">
                        <Shield className="h-3 w-3" />
                        {t('family.adminBadge')}
                      </Badge>
                    )}
                    {member.user_id && member.role !== 'admin' && (
                      <Badge tone="sage">{t('family.memberBadge')}</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-[var(--accent)]" />
                {t('family.addProfileTitle')}
              </CardTitle>
              <CardDescription>{t('family.addProfileSubtitle')}</CardDescription>
            </CardHeader>

            <form onSubmit={handleAddProfile} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-name">{t('family.profileNameLabel')}</Label>
                  <Input
                    id="prof-name"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder={t('family.profileNamePlaceholder')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-rel">{t('family.profileRelationLabel')}</Label>
                  <Input
                    id="prof-rel"
                    value={profileRelation}
                    onChange={(e) => setProfileRelation(e.target.value)}
                    placeholder={t('family.profileRelationPlaceholder')}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-birth">
                    {t('family.profileBirthDateLabel')} ({t('common.optional')})
                  </Label>
                  <Input
                    id="prof-birth"
                    type="date"
                    value={profileBirthDate}
                    onChange={(e) => setProfileBirthDate(e.target.value)}
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={profileMemorial}
                      onChange={(e) => setProfileMemorial(e.target.checked)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    {t('family.profileMemorialLabel')}
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {PROFILE_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setProfileEmoji(em)}
                    className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border text-lg ${
                      profileEmoji === em
                        ? 'border-[var(--accent)] bg-[var(--accent)]/15'
                        : 'border-[var(--border-soft)] bg-[var(--bg-surface)]'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>

              <Button type="submit" variant="secondary" disabled={isPending}>
                {t('family.addProfileButton')}
              </Button>
            </form>
          </Card>
        </div>

        {/* Right column: Easy-Peasy Invite Studio */}
        <div className="space-y-6 lg:col-span-6">
          {isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-[var(--accent)]" />
                  {t('family.inviteTitle')}
                </CardTitle>
                <CardDescription>{t('family.inviteSubtitle')}</CardDescription>
              </CardHeader>

              <form onSubmit={handleCreateInvite} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-label">{t('family.inviteLabel')}</Label>
                  <Input
                    id="inv-label"
                    value={inviteLabel}
                    onChange={(e) => setInviteLabel(e.target.value)}
                    placeholder={t('family.inviteLabelPlaceholder')}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="inv-email">{t('family.inviteEmailLabel')}</Label>
                  <Input
                    id="inv-email"
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder={t('family.inviteEmailPlaceholder')}
                  />
                </div>

                {unlinkedProfiles.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-target">{t('family.inviteTargetProfileLabel')}</Label>
                    <select
                      id="inv-target"
                      value={targetProfileId}
                      onChange={(e) => setTargetProfileId(e.target.value)}
                      className="flex h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
                    >
                      <option value="">{t('family.inviteTargetNone')}</option>
                      {unlinkedProfiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.avatar_emoji} {p.display_name} ({p.relationship_label || 'Sin cuenta'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-max">{t('family.inviteMaxUsesLabel')}</Label>
                    <Input
                      id="inv-max"
                      type="number"
                      min={1}
                      max={50}
                      disabled={Boolean(targetProfileId)}
                      value={targetProfileId ? 1 : maxUses}
                      onChange={(e) => setMaxUses(Number(e.target.value) || 1)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-exp">{t('family.inviteExpiresLabel')}</Label>
                    <select
                      id="inv-exp"
                      value={expiryPreset}
                      onChange={(e) => setExpiryPreset(e.target.value as InviteExpiryPreset)}
                      className="flex h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
                    >
                      <option value="24h">{t('family.expires24h')}</option>
                      <option value="7d">{t('family.expires7d')}</option>
                      <option value="30d">{t('family.expires30d')}</option>
                    </select>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={isPending}>
                  <QrCode className="h-4 w-4" />
                  {t('family.createInviteButton')}
                </Button>
              </form>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>{t('family.activeInvitesTitle')}</CardTitle>
            </CardHeader>

            {activeInvites.length === 0 ? (
              <p className="text-sm text-[var(--ink-secondary)]">{t('family.noActiveInvites')}</p>
            ) : (
              <div className="space-y-3">
                {activeInvites.map((inv) => {
                  const url = buildInviteUrl(siteUrl, inv.code)
                  const waText = t('family.whatsappMessage', { family: familyName, url })
                  return (
                    <div
                      key={inv.id}
                      className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-base font-bold tracking-widest text-[var(--ink-primary)]">
                            {inv.code}
                          </span>
                          {inv.label && (
                            <p className="text-xs text-[var(--ink-secondary)]">{inv.label}</p>
                          )}
                        </div>
                        <Badge tone="warm">
                          {t('family.usesCount', { used: inv.uses_count, max: inv.max_uses })}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => handleCopy(url, inv.id)}>
                          <MorphIcon
                            icon={copiedKey === inv.id ? CheckIcon : CopyIcon}
                            size={14}
                            spring="snappy"
                            reducedMotion="user"
                          />
                          {copiedKey === inv.id ? t('common.copied') : t('family.copyLink')}
                        </Button>
                        <a
                          href={buildWhatsAppShareUrl(waText)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Button size="sm" variant="secondary" type="button">
                            <MessageCircle className="h-3.5 w-3.5" />
                            {t('family.shareWhatsapp')}
                          </Button>
                        </a>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setQrInvite({ code: inv.code, url })}
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          {t('family.showQr')}
                        </Button>
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isPending}
                            onClick={() => handleRevoke(inv.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {t('family.revoke')}
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* QR Code Modal for in-person family dinners */}
      {qrInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={closeQrModal}
        >
          <Card
            className="w-full max-w-sm space-y-4 p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-editorial text-xl font-semibold">{t('family.qrModalTitle')}</h3>
            {qrDataUrl && (
              <div className="mx-auto inline-block rounded-2xl border border-[var(--border-soft)] bg-[#FFFDF9] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrDataUrl} alt={`QR ${qrInvite.code}`} className="h-56 w-56" />
              </div>
            )}
            <div>
              <p className="text-xs text-[var(--ink-secondary)]">{t('family.qrModalSubtitle')}</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-[0.2em] text-[var(--accent)]">
                {qrInvite.code}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                variant="secondary"
                onClick={() => handleCopy(qrInvite.url, 'qr-modal')}
              >
                <MorphIcon
                  icon={copiedKey === 'qr-modal' ? CheckIcon : CopyIcon}
                  size={16}
                  spring="snappy"
                  reducedMotion="user"
                />
                {copiedKey === 'qr-modal' ? t('common.copied') : t('family.copyLink')}
              </Button>
              <Button variant="outline" onClick={closeQrModal}>
                {t('common.close')}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
