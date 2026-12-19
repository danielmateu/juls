export interface MemoryEditPermissionInput {
  authorProfileId: string
  taggedProfileIds: readonly string[]
  viewerProfileId: string | null | undefined
}

/**
 * A memory can be edited without limit by its creator or by anyone
 * currently tagged in the memory.
 */
export function canEditMemory({
  authorProfileId,
  taggedProfileIds,
  viewerProfileId,
}: MemoryEditPermissionInput): boolean {
  if (!viewerProfileId) return false
  if (authorProfileId === viewerProfileId) return true
  return taggedProfileIds.includes(viewerProfileId)
}
