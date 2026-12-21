'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import QRCode from 'qrcode'
import { MorphIcon } from 'morphicons/react'
import {
  Check as CheckIcon,
  Copy as CopyIcon,
  SlidersHorizontal as SlidersHorizontalIcon,
  X as XIcon,
} from 'lucide'
import {
  Ban,
  Check,
  Eye,
  ImagePlus,
  Loader2,
  MessageCircle,
  QrCode,
  RotateCcw,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  addUnlinkedProfileAction,
  createFamilyInviteAction,
  decidePendingMemberAction,
  deleteFamilyProfileAction,
  revokeInviteAction,
  unlinkMemberAccountAction,
  updateFamilyMemberAccessAction,
  updateFamilyProfileDetailsAction,
} from '@/app/actions/family'
import { useJuls } from '@/components/providers/juls-providers'
import {
  buildInviteUrl,
  buildWhatsAppShareUrl,
  getInviteStatus,
  type InviteExpiryPreset,
} from '@/lib/family/invite-utils'
import {
  FAMILY_SECTIONS,
  canWriteFamilyContent,
  type FamilyRole,
  type FamilySectionKey,
} from '@/lib/family/permissions'
import type { FamilyInviteRow, FamilyProfileRow } from '@/lib/family/context'
import { DEFAULT_PHOTO_EDITS, renderEditedPhoto } from '@/lib/media/image-processor'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { Input, Label } from '@/components/ui/input'
import { AvatarPicker } from '@/components/ui/avatar-picker'
import { MemberAvatar } from '@/components/ui/member-avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'

const PHOTO_LIMIT_PRESETS = [1, 3, 6, 10, 15, 20, 30, 40] as const

interface FamilyCircleClientProps {
  familyName: string
  siteUrl: string
  currentProfileId?: string | null
  currentRole?: FamilyRole
  isAdmin: boolean
  familyDefaultMaxPhotos?: number
  supabaseConfigured: boolean
  profiles: FamilyProfileRow[]
  invites: FamilyInviteRow[]
}

export function FamilyCircleClient({
  familyName,
  siteUrl,
  currentProfileId = null,
  currentRole = 'admin',
  isAdmin,
  familyDefaultMaxPhotos = 6,
  supabaseConfigured,
  profiles,
  invites,
}: FamilyCircleClientProps) {
  const { t } = useJuls()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const canWrite = canWriteFamilyContent(currentRole)

  // Non-account profile form
  const [profileName, setProfileName] = useState('')
  const [profileRelation, setProfileRelation] = useState('')
  const [profileEmoji, setProfileEmoji] = useState('avatar:thumbs:miel')
  const [profileBirthDate, setProfileBirthDate] = useState('')
  const [profileMemorial, setProfileMemorial] = useState(false)

  // Invite form
  const [inviteLabel, setInviteLabel] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [targetProfileId, setTargetProfileId] = useState('')
  const [inviteRole, setInviteRole] = useState<'member' | 'viewer'>('member')
  const [maxUses, setMaxUses] = useState(5)
  const [expiryPreset, setExpiryPreset] = useState<InviteExpiryPreset>('7d')

  // Admin / self member management state
  const [managingId, setManagingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editRelation, setEditRelation] = useState('')
  const [editEmoji, setEditEmoji] = useState('🌿')
  const [editAvatarPath, setEditAvatarPath] = useState<string | null>(null)
  const [editAvatarPreviewUrl, setEditAvatarPreviewUrl] = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [editBirthDate, setEditBirthDate] = useState('')
  const [editMemorial, setEditMemorial] = useState(false)
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'delete' | 'unlink'
    member: FamilyProfileRow
  } | null>(null)

  const avatarFileInputRef = useRef<HTMLInputElement | null>(null)
  const avatarBlobUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      if (avatarBlobUrlRef.current) {
        URL.revokeObjectURL(avatarBlobUrlRef.current)
      }
    }
  }, [])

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
  const suspendedMembers = profiles.filter((p) => p.status === 'suspended')
  const listedMembers = [...activeMembers, ...suspendedMembers]
  const pendingMembers = profiles.filter((p) => p.status === 'pending_approval')
  const unlinkedProfiles = activeMembers.filter((p) => !p.user_id && !p.is_memorial)
  const activeInvites = invites.filter((inv) => getInviteStatus(inv) === 'active')

  const toggleManageMember = (member: FamilyProfileRow) => {
    if (managingId === member.id) {
      setManagingId(null)
      return
    }
    if (avatarBlobUrlRef.current) {
      URL.revokeObjectURL(avatarBlobUrlRef.current)
      avatarBlobUrlRef.current = null
    }
    setManagingId(member.id)
    setEditName(member.display_name)
    setEditRelation(member.relationship_label)
    setEditEmoji(member.avatar_emoji || '🌿')
    setEditAvatarPath(member.avatar_path ?? null)
    setEditAvatarPreviewUrl(member.avatar_url ?? null)
    setEditBirthDate(member.birth_date ?? '')
    setEditMemorial(member.is_memorial)
  }

  const handleSaveProfileDetails = (
    profileId: string,
    overrides?: { avatarPath?: string | null },
  ) => {
    if (!supabaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }
    const nextAvatarPath =
      overrides && 'avatarPath' in overrides ? overrides.avatarPath : editAvatarPath
    startTransition(async () => {
      const res = await updateFamilyProfileDetailsAction({
        profileId,
        displayName: editName.trim() || 'Familiar',
        relationshipLabel: editRelation,
        avatarEmoji: editEmoji,
        avatarPath: nextAvatarPath,
        birthDate: editBirthDate || null,
        isMemorial: editMemorial,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('family.memberUpdatedToast'))
      if (!overrides) {
        setManagingId(null)
      }
      router.refresh()
    })
  }

  const handleAvatarFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
    member: FamilyProfileRow,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Elige una imagen válida (JPG, PNG o WebP).')
      return
    }

    setUploadingAvatar(true)
    const sourceUrl = URL.createObjectURL(file)
    try {
      const processed = await renderEditedPhoto(sourceUrl, {
        ...DEFAULT_PHOTO_EDITS,
        aspect: '1:1',
      })
      URL.revokeObjectURL(processed.previewUrl)
      const avatarBlob = processed.thumbBlob
      const nextPreviewUrl = URL.createObjectURL(avatarBlob)

      if (!supabaseConfigured) {
        if (avatarBlobUrlRef.current) URL.revokeObjectURL(avatarBlobUrlRef.current)
        avatarBlobUrlRef.current = nextPreviewUrl
        setEditAvatarPreviewUrl(nextPreviewUrl)
        toast.success(t('family.memberUpdatedToast'))
        return
      }

      const presignRes = await fetch('/api/media/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memoryId: member.id,
          filename: `avatar.${processed.extension}`,
          contentType: processed.mimeType,
          sizeBytes: avatarBlob.size,
        }),
      })
      const presignData = (await presignRes.json()) as {
        key?: string
        uploadUrl?: string
        error?: string
      }
      if (!presignRes.ok || !presignData.key || !presignData.uploadUrl) {
        URL.revokeObjectURL(nextPreviewUrl)
        throw new Error(presignData.error || 'No se pudo preparar la subida del avatar.')
      }

      const uploadRes = await fetch(presignData.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': processed.mimeType },
        body: avatarBlob,
      })
      if (!uploadRes.ok) {
        URL.revokeObjectURL(nextPreviewUrl)
        throw new Error('Error al subir el avatar al almacenamiento privado.')
      }

      if (avatarBlobUrlRef.current) URL.revokeObjectURL(avatarBlobUrlRef.current)
      avatarBlobUrlRef.current = nextPreviewUrl
      setEditAvatarPreviewUrl(nextPreviewUrl)
      setEditAvatarPath(presignData.key)
      handleSaveProfileDetails(member.id, { avatarPath: presignData.key })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo subir el avatar.')
    } finally {
      URL.revokeObjectURL(sourceUrl)
      setUploadingAvatar(false)
    }
  }

  const handleRoleChange = (profileId: string, nextRole: FamilyRole) => {
    if (!supabaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }
    startTransition(async () => {
      const res = await updateFamilyMemberAccessAction({ profileId, role: nextRole })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('family.accessUpdatedToast'))
      router.refresh()
    })
  }

  const handlePhotoLimitChange = (profileId: string, nextLimit: number | null) => {
    if (!supabaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }
    startTransition(async () => {
      const res = await updateFamilyMemberAccessAction({
        profileId,
        maxPhotosPerMemory: nextLimit,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('family.accessUpdatedToast'))
      router.refresh()
    })
  }

  const handleToggleSection = (member: FamilyProfileRow, section: FamilySectionKey) => {
    if (!supabaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }
    const current: FamilySectionKey[] = member.allowed_sections
      ? (member.allowed_sections.filter((s): s is FamilySectionKey =>
          (FAMILY_SECTIONS as readonly string[]).includes(s),
        ) as FamilySectionKey[])
      : [...FAMILY_SECTIONS]

    const exists = current.includes(section)
    if (exists && current.length <= 1) {
      toast.info(t('family.minOneSectionError'))
      return
    }

    const next = exists ? current.filter((s) => s !== section) : [...current, section]
    startTransition(async () => {
      const res = await updateFamilyMemberAccessAction({
        profileId: member.id,
        allowedSections: next,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(t('family.accessUpdatedToast'))
      router.refresh()
    })
  }

  const handleToggleSuspend = (member: FamilyProfileRow) => {
    if (!supabaseConfigured) {
      toast.info(t('auth.supabaseMissingTitle'))
      return
    }
    const nextStatus = member.status === 'suspended' ? 'active' : 'suspended'
    startTransition(async () => {
      const res = await updateFamilyMemberAccessAction({
        profileId: member.id,
        status: nextStatus,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(
        nextStatus === 'suspended'
          ? t('family.memberSuspendedToast')
          : t('family.memberReactivatedToast'),
      )
      router.refresh()
    })
  }

  const handleConfirmMemberAction = () => {
    if (!confirmAction) return
    const { kind, member } = confirmAction
    startTransition(async () => {
      const res =
        kind === 'delete'
          ? await deleteFamilyProfileAction(member.id)
          : await unlinkMemberAccountAction(member.id)
      setConfirmAction(null)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setManagingId(null)
      toast.success(
        kind === 'delete' ? t('family.memberDeletedToast') : t('family.memberUnlinkedToast'),
      )
      router.refresh()
    })
  }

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
        role: inviteRole,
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
                  <MemberAvatar
                    avatarUrl={member.avatar_url}
                    emoji={member.avatar_emoji}
                    name={member.display_name}
                    size="md"
                  />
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
              {listedMembers.map((member, idx) => {
                const isSelf = currentProfileId === member.id
                const canEditThisMember = isAdmin || isSelf
                const isExpanded = canEditThisMember && managingId === member.id
                const isSuspended = member.status === 'suspended'

                return (
                  <motion.div
                    key={member.id}
                    layout="position"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      opacity: { duration: 0.22, delay: Math.min(idx * 0.04, 0.24) },
                      y: { duration: 0.24, delay: Math.min(idx * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] },
                      layout: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                    }}
                    className={`rounded-2xl border p-3 transition-colors duration-200 ${
                      isExpanded
                        ? 'border-[var(--accent)]/45 bg-[var(--bg-surface)] shadow-xs'
                        : 'border-[var(--border-soft)] bg-[var(--bg-surface-muted)]/45 hover:border-[var(--border-strong)]/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <MemberAvatar
                          avatarUrl={member.avatar_url}
                          emoji={member.avatar_emoji}
                          name={member.display_name}
                          size="md"
                          className={isSuspended ? 'opacity-50 grayscale' : undefined}
                        />
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-semibold ${
                              isSuspended
                                ? 'text-[var(--ink-muted)] line-through'
                                : 'text-[var(--ink-primary)]'
                            }`}
                          >
                            {member.display_name}
                          </p>
                          <p className="truncate text-xs text-[var(--ink-secondary)]">
                            {member.relationship_label || '—'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {isSuspended && (
                          <Badge tone="muted">
                            <Ban className="h-3 w-3" />
                            {t('family.suspendedBadge')}
                          </Badge>
                        )}
                        {member.is_memorial && (
                          <Badge tone="warm">{t('family.memorialBadge')}</Badge>
                        )}
                        {!member.user_id && <Badge tone="muted">{t('family.unlinkedBadge')}</Badge>}
                        {member.user_id && member.role === 'admin' && (
                          <Badge tone="accent">
                            <Shield className="h-3 w-3" />
                            {t('family.adminBadge')}
                          </Badge>
                        )}
                        {member.user_id && member.role === 'member' && (
                          <Badge tone="sage">{t('family.memberBadge')}</Badge>
                        )}
                        {member.user_id && member.role === 'viewer' && (
                          <Badge tone="muted">
                            <Eye className="h-3 w-3" />
                            {t('family.viewerBadge')}
                          </Badge>
                        )}
                        {member.user_id &&
                          member.role !== 'admin' &&
                          member.allowed_sections &&
                          member.allowed_sections.length < FAMILY_SECTIONS.length && (
                            <Badge tone="warm">
                              {t('family.restrictedSectionsBadge', {
                                count: member.allowed_sections.length,
                                total: FAMILY_SECTIONS.length,
                              })}
                            </Badge>
                          )}
                        {canEditThisMember && (
                          <Button
                            type="button"
                            size="sm"
                            variant={isExpanded ? 'secondary' : 'ghost'}
                            onClick={() => toggleManageMember(member)}
                            aria-expanded={isExpanded}
                            aria-label={t('family.manageMember')}
                            title={t('family.manageMember')}
                            className={isExpanded ? 'text-[var(--accent)]' : undefined}
                          >
                            <MorphIcon
                              icon={isExpanded ? XIcon : SlidersHorizontalIcon}
                              size={14}
                              spring="snappy"
                              reducedMotion="user"
                            />
                          </Button>
                        )}
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          key="member-panel"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 space-y-4 border-t border-[var(--border-soft)] pt-3.5">
                        {/* Avatar photo upload / emoji switcher */}
                        <div className="flex flex-wrap items-center gap-3">
                          <MemberAvatar
                            avatarUrl={editAvatarPreviewUrl}
                            emoji={editEmoji}
                            name={editName || member.display_name}
                            size="lg"
                          />
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap gap-2">
                              <input
                                ref={avatarFileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handleAvatarFileChange(e, member)}
                                className="hidden"
                                disabled={uploadingAvatar || isPending}
                              />
                              {canWrite && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  disabled={uploadingAvatar || isPending}
                                  onClick={() => avatarFileInputRef.current?.click()}
                                >
                                  {uploadingAvatar ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <ImagePlus className="h-3.5 w-3.5" />
                                  )}
                                  {t('family.uploadAvatar')}
                                </Button>
                              )}
                              {editAvatarPreviewUrl && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  disabled={uploadingAvatar || isPending}
                                  onClick={() => {
                                    if (avatarBlobUrlRef.current) {
                                      URL.revokeObjectURL(avatarBlobUrlRef.current)
                                      avatarBlobUrlRef.current = null
                                    }
                                    setEditAvatarPath(null)
                                    setEditAvatarPreviewUrl(null)
                                  }}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  {t('family.useEmojiAvatar')}
                                </Button>
                              )}
                            </div>
                            <p className="text-[11px] text-[var(--ink-muted)]">
                              {t('family.avatarHint')}
                            </p>
                          </div>
                        </div>

                        {/* Edit profile details */}
                        <div className="space-y-3">
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <div className="space-y-1">
                              <Label className="text-xs">{t('family.profileNameLabel')}</Label>
                              <Input
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="h-9 text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">{t('family.profileRelationLabel')}</Label>
                              <Input
                                value={editRelation}
                                onChange={(e) => setEditRelation(e.target.value)}
                                className="h-9 text-xs"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-xs">
                              {t('family.profileBirthDateLabel')} ({t('common.optional')})
                            </Label>
                            <DatePicker
                              value={editBirthDate}
                              onChange={setEditBirthDate}
                              clearable
                            />
                          </div>

                          <div className="space-y-2.5">
                            <AvatarPicker
                              compact
                              value={editEmoji}
                              fallbackName={editName || member.display_name}
                              onChange={(nextToken) => {
                                setEditEmoji(nextToken)
                                if (editAvatarPreviewUrl) {
                                  if (avatarBlobUrlRef.current) {
                                    URL.revokeObjectURL(avatarBlobUrlRef.current)
                                    avatarBlobUrlRef.current = null
                                  }
                                  setEditAvatarPath(null)
                                  setEditAvatarPreviewUrl(null)
                                }
                              }}
                            />
                            {isAdmin && (
                              <label className="inline-flex cursor-pointer items-start gap-2 text-xs text-[var(--ink-secondary)]">
                                <input
                                  type="checkbox"
                                  checked={editMemorial}
                                  onChange={(e) => setEditMemorial(e.target.checked)}
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                                />
                                <span>
                                  <span className="font-medium text-[var(--ink-primary)]">
                                    {t('family.profileMemorialLabel')}
                                  </span>
                                  <span className="block text-[11px] leading-snug text-[var(--ink-muted)]">
                                    {t('family.profileMemorialHint')}
                                  </span>
                                </span>
                              </label>
                            )}
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={isPending || uploadingAvatar || !editName.trim()}
                            onClick={() => handleSaveProfileDetails(member.id)}
                          >
                            {t('common.save')}
                          </Button>
                        </div>

                        {/* Access & role controls for other members (Admin only) */}
                        {isAdmin && !isSelf && (
                          <div className="space-y-3 border-t border-[var(--border-soft)] pt-3">
                            {member.user_id && (
                              <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <Label className="text-xs">{t('family.roleLabel')}</Label>
                                  <Select
                                    value={member.role}
                                    disabled={isPending}
                                    onValueChange={(val) =>
                                      handleRoleChange(member.id, val as FamilyRole)
                                    }
                                  >
                                    <SelectTrigger className="h-9 w-[180px] text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="admin">
                                        {t('family.adminBadge')}
                                      </SelectItem>
                                      <SelectItem value="member">
                                        {t('family.memberBadge')}
                                      </SelectItem>
                                      <SelectItem value="viewer">
                                        {t('family.viewerBadge')}
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>

                                {member.role === 'member' && (
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Label className="text-xs">
                                      {t('family.memberPhotoLimitLabel')}
                                    </Label>
                                    <Select
                                      value={
                                        member.max_photos_per_memory !== null
                                          ? String(member.max_photos_per_memory)
                                          : '__default__'
                                      }
                                      disabled={isPending}
                                      onValueChange={(val) =>
                                        handlePhotoLimitChange(
                                          member.id,
                                          val === '__default__' ? null : Number(val),
                                        )
                                      }
                                    >
                                      <SelectTrigger className="h-9 w-[180px] text-xs">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="__default__">
                                          {t('family.photoLimitDefault', {
                                            max: familyDefaultMaxPhotos,
                                          })}
                                        </SelectItem>
                                        {PHOTO_LIMIT_PRESETS.map((n) => (
                                          <SelectItem key={n} value={String(n)}>
                                            {t('family.photoLimitOption', { max: n })}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                )}

                                {member.role !== 'admin' && (
                                  <div className="space-y-1.5 pt-1">
                                    <Label className="text-xs">
                                      {t('family.visibleSectionsLabel')}
                                    </Label>
                                    <div className="flex flex-wrap gap-1.5">
                                      {FAMILY_SECTIONS.map((sec) => {
                                        const enabled =
                                          !member.allowed_sections ||
                                          member.allowed_sections.includes(sec)
                                        return (
                                          <button
                                            key={sec}
                                            type="button"
                                            disabled={isPending}
                                            onClick={() => handleToggleSection(member, sec)}
                                            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                              enabled
                                                ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                                                : 'border-[var(--border-soft)] bg-[var(--bg-surface)] text-[var(--ink-muted)] line-through opacity-70 hover:opacity-100'
                                            }`}
                                          >
                                            <span>{enabled ? '✓' : '✕'}</span>
                                            <span>{t(`nav.${sec}`)}</span>
                                          </button>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="flex flex-wrap gap-2">
                              {member.user_id && (
                                <>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={isPending}
                                    onClick={() => handleToggleSuspend(member)}
                                  >
                                    {isSuspended ? (
                                      <RotateCcw className="h-3.5 w-3.5 text-[var(--sage)]" />
                                    ) : (
                                      <Ban className="h-3.5 w-3.5 text-[#B84A39]" />
                                    )}
                                    {isSuspended
                                      ? t('family.reactivateAccess')
                                      : t('family.suspendAccess')}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={isPending}
                                    onClick={() =>
                                      setConfirmAction({ kind: 'unlink', member })
                                    }
                                  >
                                    <UserMinus className="h-3.5 w-3.5" />
                                    {t('family.unlinkAccount')}
                                  </Button>
                                </>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={isPending}
                                onClick={() => setConfirmAction({ kind: 'delete', member })}
                                className="text-[#B84A39] hover:text-[#B84A39]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {t('family.deleteProfile')}
                              </Button>
                            </div>
                          </div>
                        )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )
              })}
            </div>
          </Card>

          {canWrite && (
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
                  <DatePicker
                    id="prof-birth"
                    value={profileBirthDate}
                    onChange={setProfileBirthDate}
                    clearable
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-start gap-2 text-sm text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={profileMemorial}
                      onChange={(e) => setProfileMemorial(e.target.checked)}
                      className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]"
                    />
                    <span>
                      <span className="font-medium text-[var(--ink-primary)]">
                        {t('family.profileMemorialLabel')}
                      </span>
                      <span className="block text-xs leading-snug text-[var(--ink-muted)]">
                        {t('family.profileMemorialHint')}
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <MemberAvatar
                    emoji={profileEmoji}
                    name={profileName || 'Familiar'}
                    size="md"
                  />
                  <Label className="text-xs text-[var(--ink-secondary)]">
                    {t('avatars.pickerLabel')}
                  </Label>
                </div>
                <AvatarPicker
                  compact
                  value={profileEmoji}
                  fallbackName={profileName}
                  onChange={setProfileEmoji}
                />
              </div>

              <Button type="submit" variant="secondary" disabled={isPending}>
                {t('family.addProfileButton')}
              </Button>
            </form>
          </Card>
          )}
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
                    <Select
                      value={targetProfileId || '__none__'}
                      onValueChange={(val) => setTargetProfileId(val === '__none__' ? '' : val)}
                    >
                      <SelectTrigger id="inv-target">
                        <SelectValue placeholder={t('family.inviteTargetNone')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">{t('family.inviteTargetNone')}</SelectItem>
                        {unlinkedProfiles.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.display_name} ({p.relationship_label || 'Sin cuenta'})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-role">{t('family.roleLabel')}</Label>
                    <Select
                      value={inviteRole}
                      onValueChange={(val) => setInviteRole(val as 'member' | 'viewer')}
                    >
                      <SelectTrigger id="inv-role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="member">{t('family.memberBadge')}</SelectItem>
                        <SelectItem value="viewer">{t('family.viewerBadge')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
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
                    <Select
                      value={expiryPreset}
                      onValueChange={(val) => setExpiryPreset(val as InviteExpiryPreset)}
                    >
                      <SelectTrigger id="inv-exp">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="24h">{t('family.expires24h')}</SelectItem>
                        <SelectItem value="7d">{t('family.expires7d')}</SelectItem>
                        <SelectItem value="30d">{t('family.expires30d')}</SelectItem>
                      </SelectContent>
                    </Select>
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
                        <div className="flex items-center gap-1.5">
                          {inv.role === 'viewer' && (
                            <Badge tone="muted">
                              <Eye className="h-3 w-3" />
                              {t('family.viewerBadge')}
                            </Badge>
                          )}
                          <Badge tone="warm">
                            {t('family.usesCount', { used: inv.uses_count, max: inv.max_uses })}
                          </Badge>
                        </div>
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

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'delete'
            ? t('family.deleteProfile')
            : t('family.unlinkAccount')
        }
        description={
          confirmAction
            ? confirmAction.kind === 'delete'
              ? t('family.deleteProfileConfirm', { name: confirmAction.member.display_name })
              : t('family.unlinkAccountConfirm', { name: confirmAction.member.display_name })
            : ''
        }
        confirmLabel={
          confirmAction?.kind === 'delete'
            ? t('family.deleteProfile')
            : t('family.unlinkAccount')
        }
        cancelLabel={t('common.cancel')}
        tone="danger"
        loading={isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmMemberAction}
      />
    </div>
  )
}
