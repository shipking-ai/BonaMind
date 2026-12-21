/**
 * Schoology, done on the server (issue #244).
 *
 * Schoology uses OAuth 1.0a. Every request is signed with the app's consumer
 * secret, so the whole exchange has to happen here: the browser only ever
 * sees Schoology's approval page and, afterwards, a list of course titles.
 *
 * The flow:
 *   1. `start`     get a request token, park its secret in
 *                  schoology_oauth_requests, hand the app Schoology's
 *                  approval URL.
 *   2. Schoology sends the user's browser to `callback`, which only forwards
 *      the token to the app (the website, or the installed app through a
 *      bonamind:// link).
 *   3. `finish`    the signed-in app sends the token back. Only the account
 *                  that started the sign-in can finish it, so a link someone
 *                  else started can't attach their Schoology to your account
 *                  or yours to theirs. The access token goes in
 *                  schoology_connections, never in user_metadata (which the
 *                  user can read and edit).
 */
import { createHmac, randomBytes } from 'node:crypto';

export const SCHOOLOGY_API = 'https://api.schoology.com/v1';
export const DEFAULT_SCHOOLOGY_HOST = 'app.schoology.com';
/** How long a sign-in may sit on Schoology's approval page. */
export const REQUEST_TTL_MS = 15 * 60 * 1000;
/** The generator reads at most this much source text. */
export const MATERIAL_LIMIT = 30_000;

export interface SchoologyKeys {
  consumerKey: string;
  consumerSecret: string;
}

export interface OAuthToken {
  token: string;
  secret: string;
}

/** Schoology rejected the saved access token: the user has to connect again. */
export class SchoologyAuthError extends Error {
  constructor() {
    super('Schoology rejected the saved sign-in');
    this.name = 'SchoologyAuthError';
  }
}

/** The app's Schoology keys, or null while the owner hasn't set them. */
export function schoologyKeys(env: NodeJS.ProcessEnv = process.env): SchoologyKeys | null {
  const consumerKey = env.SCHOOLOGY_CONSUMER_KEY?.trim();
  const consumerSecret = env.SCHOOLOGY_CONSUMER_SECRET?.trim();
  return consumerKey && consumerSecret ? { consumerKey, consumerSecret } : null;
}

/** RFC 3986 percent-encoding, which OAuth 1.0a requires (stricter than encodeURIComponent). */
export function percentEncode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

/**
 * HMAC-SHA1 signature (RFC 5849 §3.4). `params` are the oauth_* values plus
 * any form-body parameters; query parameters are read from `url`.
 */
export function oauthSignature(
  method: string,
  url: string,
  params: Record<string, string>,
  consumerSecret: string,
  tokenSecret = ''
): string {
  const target = new URL(url);
  const pairs: Array<[string, string]> = [];
  target.searchParams.forEach((value, key) => pairs.push([percentEncode(key), percentEncode(value)]));
  for (const [key, value] of Object.entries(params)) pairs.push([percentEncode(key), percentEncode(value)]);
  pairs.sort(([ak, av], [bk, bv]) => (ak === bk ? (av < bv ? -1 : av > bv ? 1 : 0) : ak < bk ? -1 : 1));
  const paramString = pairs.map(([key, value]) => `${key}=${value}`).join('&');
  const baseUrl = `${target.protocol}//${target.host}${target.pathname}`;
  const base = [method.toUpperCase(), percentEncode(baseUrl), percentEncode(paramString)].join('&');
  const key = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  return createHmac('sha1', key).update(base).digest('base64');
}

/** The `Authorization: OAuth …` header for one request. */
export function authorizationHeader(
  method: string,
  url: string,
  keys: SchoologyKeys,
  token?: OAuthToken,
  extra: Record<string, string> = {},
  clock: { now: number; nonce: string } = { now: Date.now(), nonce: randomBytes(16).toString('hex') }
): string {
  const oauth: Record<string, string> = {
    oauth_consumer_key: keys.consumerKey,
    oauth_nonce: clock.nonce,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(Math.floor(clock.now / 1000)),
    oauth_version: '1.0',
    ...(token ? { oauth_token: token.token } : {}),
    ...extra,
  };
  const signature = oauthSignature(method, url, oauth, keys.consumerSecret, token?.secret ?? '');
  const fields = Object.entries({ ...oauth, oauth_signature: signature })
    .map(([key, value]) => `${percentEncode(key)}="${percentEncode(value)}"`)
    .join(', ');
  return `OAuth realm="Schoology API", ${fields}`;
}

/**
 * The school's Schoology address. Districts often have their own
 * (yourschool.schoology.com); anything that isn't a schoology.com host is
 * refused, so this can't be used to send users somewhere else.
 */
export function normalizeSchoologyHost(input: unknown): string | null {
  if (input === undefined || input === null || input === '') return DEFAULT_SCHOOLOGY_HOST;
  if (typeof input !== 'string' || input.length > 100) return null;
  const host = input.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (!host) return DEFAULT_SCHOOLOGY_HOST;
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*schoology\.com$/.test(host) ? host : null;
}

export type ReturnTo = 'web' | 'app';

/** Where Schoology sends the browser after the user approves. */
export function callbackUrl(origin: string, to: ReturnTo): string {
  return `${origin}/api/integrations/schoology/callback?to=${to}`;
}

export function authorizeUrl(host: string, requestToken: string, callback: string): string {
  const url = new URL(`https://${host}/oauth/authorize`);
  url.searchParams.set('oauth_token', requestToken);
  url.searchParams.set('oauth_callback', callback);
  return url.toString();
}

const TOKEN_CHARS = /^[A-Za-z0-9._~-]{1,200}$/;

export function isOAuthToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_CHARS.test(value);
}

/**
 * The page the callback forwards to: the website's Schoology page, or the
 * same page in the installed app. Only a well-formed token is passed on.
 */
export function returnTarget(
  origin: string,
  to: unknown,
  params: { oauth_token?: unknown; oauth_verifier?: unknown }
): string {
  const base = to === 'app' ? 'bonamind://app/dashboard/schoology' : `${origin}/dashboard/schoology`;
  const query = new URLSearchParams();
  if (isOAuthToken(params.oauth_token)) {
    query.set('oauth_token', params.oauth_token);
    if (isOAuthToken(params.oauth_verifier)) query.set('oauth_verifier', params.oauth_verifier);
  } else {
    query.set('schoology_error', 'denied');
  }
  return `${base}?${query.toString()}`;
}

export function parseTokenResponse(body: string): OAuthToken | null {
  const params = new URLSearchParams(body.trim());
  const token = params.get('oauth_token');
  const secret = params.get('oauth_token_secret');
  return token && secret ? { token, secret } : null;
}

/** A signed GET. Redirects are not followed: a followed request would carry a signature for the wrong URL. */
function signedGet(url: string, keys: SchoologyKeys, token?: OAuthToken, extra?: Record<string, string>) {
  return fetch(url, {
    method: 'GET',
    redirect: 'manual',
    headers: {
      Authorization: authorizationHeader('GET', url, keys, token, extra),
      Accept: 'application/json',
    },
  });
}

export async function requestToken(keys: SchoologyKeys): Promise<OAuthToken> {
  const res = await signedGet(`${SCHOOLOGY_API}/oauth/request_token`, keys);
  const token = res.ok ? parseTokenResponse(await res.text()) : null;
  if (!token) throw new Error(`Schoology request token failed (${res.status})`);
  return token;
}

export async function accessToken(
  keys: SchoologyKeys,
  request: OAuthToken,
  verifier?: string
): Promise<OAuthToken> {
  const res = await signedGet(
    `${SCHOOLOGY_API}/oauth/access_token`,
    keys,
    request,
    verifier ? { oauth_verifier: verifier } : {}
  );
  const token = res.ok ? parseTokenResponse(await res.text()) : null;
  if (!token) throw new Error(`Schoology access token failed (${res.status})`);
  return token;
}

/** The connected user's Schoology id. /users/me answers with a redirect to /users/{id}. */
export async function schoologyUserId(keys: SchoologyKeys, token: OAuthToken): Promise<string> {
  const res = await signedGet(`${SCHOOLOGY_API}/users/me`, keys, token);
  if (res.status === 401) throw new SchoologyAuthError();
  if (res.status >= 300 && res.status < 400) {
    const match = (res.headers.get('location') || '').match(/\/users\/(\d+)/);
    if (match) return match[1];
  }
  if (res.ok) {
    const body = (await res.json().catch(() => null)) as { uid?: unknown; id?: unknown } | null;
    const id = body?.uid ?? body?.id;
    if (typeof id === 'string' || typeof id === 'number') return String(id);
  }
  throw new Error(`Schoology user lookup failed (${res.status})`);
}

export async function schoologyJson(path: string, keys: SchoologyKeys, token: OAuthToken): Promise<any> {
  const res = await signedGet(`${SCHOOLOGY_API}${path}`, keys, token);
  if (res.status === 401) throw new SchoologyAuthError();
  if (!res.ok) throw new Error(`Schoology ${path.split('?')[0]} failed (${res.status})`);
  return res.json();
}

interface SchoologySection {
  id?: unknown;
  course_title?: unknown;
  section_title?: unknown;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function sectionTitle(section: SchoologySection): string {
  const course = text(section.course_title);
  const name = text(section.section_title);
  if (!course) return name || 'Schoology course';
  return name && name !== course ? `${course} — ${name}` : course;
}

export function courseList(data: { section?: SchoologySection[] } | null | undefined) {
  return (Array.isArray(data?.section) ? data!.section : [])
    .map((section) => ({ id: String(section.id ?? ''), title: sectionTitle(section) }))
    .filter((course) => /^\d+$/.test(course.id));
}

/** Assignment and page bodies are HTML; the generator wants plain text. */
export function htmlToText(html: unknown): string {
  if (typeof html !== 'string') return '';
  return html
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface CourseMaterial {
  title: string;
  assignments: Array<{ title?: unknown; description?: unknown }>;
  pages: Array<{ title?: unknown; body?: unknown }>;
  documents: Array<{ title?: unknown }>;
}

/** One course as study text, or '' when it has nothing to study from. */
export function courseMaterialText(material: CourseMaterial): string {
  const parts: string[] = [];

  const assignments = material.assignments
    .filter((a) => text(a.title))
    .map((a) => {
      const detail = htmlToText(a.description);
      return `- ${text(a.title)}${detail ? `: ${detail}` : ''}`;
    });
  if (assignments.length) parts.push(`Assignments\n${assignments.join('\n')}`);

  const pages = material.pages
    .map((p) => ({ title: text(p.title), body: htmlToText(p.body) }))
    .filter((p) => p.title || p.body)
    .map((p) => `## ${p.title || 'Page'}${p.body ? `\n${p.body}` : ''}`);
  if (pages.length) parts.push(`Pages\n${pages.join('\n\n')}`);

  const documents = material.documents.filter((d) => text(d.title)).map((d) => `- ${text(d.title)}`);
  if (documents.length) parts.push(`Course files\n${documents.join('\n')}`);

  if (!parts.length) return '';
  return `${material.title}\n\n${parts.join('\n\n')}`.slice(0, MATERIAL_LIMIT);
}

function listOf(data: any, key: string): any[] {
  return Array.isArray(data?.[key]) ? data[key] : [];
}

/** Everything a course offers to study from. A list Schoology won't give us is left empty. */
export async function loadCourseMaterial(
  sectionId: string,
  keys: SchoologyKeys,
  token: OAuthToken
): Promise<CourseMaterial> {
  const optional = (path: string) =>
    schoologyJson(path, keys, token).catch((err) => {
      if (err instanceof SchoologyAuthError) throw err;
      return null;
    });
  const [section, assignments, pages, documents] = await Promise.all([
    schoologyJson(`/sections/${sectionId}`, keys, token),
    optional(`/sections/${sectionId}/assignments?limit=100`),
    optional(`/sections/${sectionId}/pages?limit=100`),
    optional(`/sections/${sectionId}/documents?limit=100`),
  ]);
  return {
    title: sectionTitle(section ?? {}),
    assignments: listOf(assignments, 'assignment'),
    pages: listOf(pages, 'page'),
    documents: listOf(documents, 'document'),
  };
}
