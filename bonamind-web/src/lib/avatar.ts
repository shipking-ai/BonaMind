/**
 * The account's profile picture, stored in the auth user's metadata.
 *
 * On every Google sign-in Supabase writes Google's photo over `avatar_url`.
 * A picture chosen in BonaMind is therefore kept in `custom_avatar_url` too,
 * which nothing else writes, and wins when both are there.
 */
type Metadata = Record<string, unknown> | null | undefined;

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

export function avatarFrom(metadata: Metadata): string | undefined {
  return text(metadata?.custom_avatar_url) ?? text(metadata?.avatar_url);
}

/** Metadata that saves a new picture, or removes it (null deletes a key). */
export function avatarUpdate(url: string | undefined) {
  return { avatar_url: url ?? null, custom_avatar_url: url ?? null };
}

/**
 * Metadata to save once for a picture uploaded before `custom_avatar_url`
 * existed, so that the next Google sign-in doesn't replace it. Null if there
 * is nothing to do.
 */
export function avatarBackfill(metadata: Metadata): { custom_avatar_url: string } | null {
  const current = text(metadata?.avatar_url);
  if (!current || text(metadata?.custom_avatar_url)) return null;
  return current.includes('/storage/v1/object/public/avatars/') ? { custom_avatar_url: current } : null;
}
