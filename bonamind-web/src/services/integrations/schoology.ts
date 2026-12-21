/**
 * Schoology import, from the app's side. Everything that needs Schoology's
 * keys or the user's Schoology tokens happens on the server
 * (api/_lib/schoology.ts); the app only starts and finishes the sign-in and
 * asks for course lists and course text.
 */
import { requireSupabase } from '../database/supabase';

export interface SchoologyStatus {
  /** False until the owner sets the Schoology keys on the server. */
  available: boolean;
  connected: boolean;
}

export interface SchoologyCourse {
  id: string;
  title: string;
}

export class SchoologyError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'SchoologyError';
  }
}

async function post<T>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  const { data: { session } } = await requireSupabase().auth.getSession();
  const token = session?.access_token;
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/api/integrations/schoology/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new SchoologyError(json.error || "Couldn't reach Schoology. Try again.", json.code);
  return json as T;
}

export function getSchoologyStatus(): Promise<SchoologyStatus> {
  return post<SchoologyStatus>('status');
}

/** Schoology's approval page. `returnTo: 'app'` brings the user back into the installed app. */
export async function startSchoology(host: string, returnTo: 'web' | 'app'): Promise<string> {
  const { url } = await post<{ url: string }>('start', { host: host.trim() || undefined, returnTo });
  return url;
}

export async function finishSchoology(oauthToken: string, oauthVerifier?: string): Promise<void> {
  await post('finish', { oauth_token: oauthToken, oauth_verifier: oauthVerifier });
}

export async function listSchoologyCourses(): Promise<SchoologyCourse[]> {
  const { courses } = await post<{ courses: SchoologyCourse[] }>('courses');
  return courses;
}

export function importSchoologyCourse(sectionId: string): Promise<{ title: string; text: string }> {
  return post('import', { sectionId });
}

export async function disconnectSchoology(): Promise<void> {
  await post('disconnect');
}
