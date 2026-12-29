import type { BrowserContext, Route } from '@playwright/test';

/**
 * A sample BonaMind account that exists only in the test browser: every
 * Supabase and /api call is answered here with made-up data, so signed-in
 * pages can be laid out without a database, a service key or a real account.
 * Names are deliberately long, because long text is what breaks narrow
 * layouts.
 *
 * `platform` makes the page render as one of the installed apps, which have
 * their own screens: the phone apps through Capacitor's custom-platform hook,
 * the Windows app through a stubbed Tauri runtime (as
 * scripts/capture-windows-screens.mjs does).
 */
export type MockPlatform = 'web' | 'android' | 'ios' | 'windows';

export interface MockWorkspaceOptions {
  signedIn?: boolean;
  subscription?: 'active' | 'none';
  role?: 'user' | 'owner';
  platform?: MockPlatform;
  /** `setup`: has not finished onboarding. `tours`: has, but not seen the tours. */
  firstRun?: 'setup' | 'tours';
  /** Put these words on every card, to test how a card shows them. */
  card?: { front: string; back: string };
}

const USER_ID = '00000000-0000-4000-8000-0000000000f1';
export const CLASS_ID = '00000000-0000-4000-8000-0000000000c1';
/** The first deck: its cards are due, so a study session opens on one. */
export const DECK_ID = '00000000-0000-4000-8000-0000000000d1';
export const CARD_ID = '00000000-0000-4000-8000-00000000d001';

const LONG_DECK = 'Advanced Pharmacology: Cardiovascular Drugs, Interactions and Contraindications (Semester 2)';
const LONG_WORD = 'Pneumonoultramicroscopicsilicovolcanoconiosis';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const iso = (offset: number) => new Date(Date.now() + offset).toISOString();

function buildRows(role: string, onboarded: boolean) {
  const user = {
    id: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'alexandria.montgomery-featherstone@university.example.com',
    email_confirmed_at: iso(-90 * DAY),
    app_metadata: { role, provider: 'email' },
    user_metadata: {
      full_name: 'Alexandria Montgomery-Featherstone',
      onboarding_completed: onboarded,
      onboarding_topic: 'Cell biology',
      streak: 128,
    },
    identities: [],
    created_at: iso(-90 * DAY),
  };

  const deckNames = [LONG_DECK, 'Spanish A2', LONG_WORD, 'World History 1865–1945', 'Organic Chemistry', 'SQL'];
  const decks = deckNames.map((name, i) => ({
    id: `00000000-0000-4000-8000-0000000000d${i + 1}`,
    user_id: USER_ID,
    name,
    description: 'Lecture notes, past papers and the reading list, turned into cards.',
    created_at: iso(-(40 - i) * DAY),
    is_sample: false,
    is_public: false,
    source_label: null,
  }));

  const cards = decks.flatMap((deck, d) =>
    Array.from({ length: 12 }, (_, i) => ({
      id: `00000000-0000-4000-8000-00000000d${d}${String(i + 1).padStart(2, '0')}`,
      user_id: USER_ID,
      deck_id: deck.id,
      front:
        i === 0
          ? `What is the mechanism of action of ACE inhibitors, and why does ${LONG_WORD} matter here?`
          : `Question ${i + 1}: what does the mitochondrion produce?`,
      back:
        i === 0
          ? 'They block conversion of angiotensin I to angiotensin II, which lowers vascular resistance and aldosterone release. Blood pressure falls, preload and afterload both drop, and bradykinin builds up, which explains the dry cough some patients report.'
          : "ATP, the cell's main energy currency.",
      image: null,
      next_review: iso(i < 6 ? -HOUR : 3 * DAY),
      interval: 14,
      ease_factor: 2.5,
      repetition: 3,
      lapses: i % 4,
      last_reviewed: iso(-33 * DAY),
      fsrs_state: JSON.stringify({
        stability: 10, difficulty: 5, elapsedDays: 33, scheduledDays: 10,
        repetitions: 3, lapses: 0, lastReview: Date.now() - 33 * DAY,
      }),
    })),
  );

  const classroom = {
    id: CLASS_ID,
    owner_id: USER_ID,
    title: 'Introduction to Cardiovascular Pharmacology — Thursday Evening Group',
    description: 'Weekly decks and quizzes for the second-year cohort. Bring questions on Mondays.',
    subject: 'Pharmacology and Therapeutics',
    color: 'violet',
    invite_code: 'PHARM-7Q2X',
    created_at: iso(-30 * DAY),
  };

  const assignments = [
    { kind: 'deck', title: 'Read and review: beta blockers, calcium channel blockers and diuretics', due_at: iso(3 * DAY) },
    { kind: 'quiz', title: 'Week 4 quiz', due_at: iso(-2 * DAY) },
  ].map((a, i) => ({
    id: `00000000-0000-4000-8000-0000000000a${i + 1}`,
    classroom_id: CLASS_ID,
    created_by: USER_ID,
    instructions: 'Finish every card before the seminar, then note the three you found hardest.',
    deck_id: decks[0].id,
    deck_title: decks[0].name,
    deck_card_count: 12,
    start_at: null,
    created_at: iso(-5 * DAY),
    ...a,
  }));

  const tables: Record<string, unknown[]> = {
    decks,
    cards,
    classrooms: [classroom],
    classroom_memberships: [
      { classroom_id: CLASS_ID, user_id: USER_ID, role: 'teacher', joined_at: iso(-30 * DAY), classrooms: classroom },
    ],
    assignments,
    assignment_progress: [],
    user_profiles: [{ user_id: USER_ID, id: USER_ID, role, name: user.user_metadata.full_name }],
  };

  const rpcs: Record<string, unknown> = {
    deck_card_counts: decks.map((d) => ({ deck_id: d.id, cards: 12 })),
    classroom_roster: [
      { user_id: USER_ID, display_name: user.user_metadata.full_name, email: user.email, role: 'teacher', joined_at: iso(-30 * DAY) },
      ...Array.from({ length: 6 }, (_, i) => ({
        user_id: `00000000-0000-4000-8000-0000000000e${i + 1}`,
        display_name: i === 0 ? 'Maximiliana Wolfeschlegelsteinhausen' : `Student ${i + 1}`,
        email: i === 0 ? 'maximiliana.wolfeschlegelsteinhausen@university.example.com' : `student${i + 1}@example.com`,
        role: 'student',
        joined_at: iso(-20 * DAY),
      })),
    ],
    list_public_decks: [],
    count_user_lapses: 4,
  };

  return { user, tables, rpcs };
}

function apiResponse(pathname: string, subscription: string): unknown {
  if (pathname === '/api/subscription') return { status: subscription };
  if (pathname === '/api/admin/list') {
    return {
      users: Array.from({ length: 12 }, (_, i) => ({
        id: `u${i}`,
        email: i === 0 ? 'maximiliana.wolfeschlegelsteinhausen@university.example.com' : `person${i}@example.com`,
        name: i === 0 ? 'Maximiliana Wolfeschlegelsteinhausen' : `Person ${i}`,
        role: ['owner', 'admin', 'tester', 'user'][i % 4],
        plan: i % 2 ? 'Pro' : 'Starter',
        subscriptionStatus: ['active', 'trialing', 'past_due', 'none'][i % 4],
        lastSignIn: iso(-i * HOUR),
        created: iso(-i * DAY),
      })),
    };
  }
  if (pathname === '/api/admin/test') {
    return {
      tests: ['Database', 'Row-level security', 'AI provider', 'Email'].map((name) => ({
        name, status: 'passed', message: 'Responding normally',
      })),
    };
  }
  if (pathname === '/api/admin/health/payments') {
    return { apiOk: true, configOk: true, webhookConfigured: true, prices: [1, 2] };
  }
  if (pathname === '/api/coupons/list') {
    return {
      coupons: [{
        id: 'WELCOMEBACKSTUDENTS2026', name: 'Welcome back students, autumn term', percent_off: 20,
        duration: 'repeating', duration_in_months: 3, valid: true, times_redeemed: 12,
      }],
    };
  }
  if (pathname === '/api/health') return { status: 'ok', ok: true };
  return {};
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
  'access-control-expose-headers': '*',
};

const json = (route: Route, body: unknown, status = 200, headers: Record<string, string> = {}) =>
  route.fulfill({
    status,
    headers: { ...CORS, ...headers },
    contentType: 'application/json',
    body: JSON.stringify(body),
  });

/** What Prof. Linnea answers: everything a reply can hold that might not fit. */
const CHAT_REPLY = `data: ${JSON.stringify({
  choices: [{ delta: { content: [
    `### ${LONG_WORD}`,
    'ACE inhibitors **block** the conversion of angiotensin I to angiotensin II.',
    '| Drug | Class | Half-life | Main interaction to look out for |\n|---|---|---|---|\n| Lisinopril | ACE inhibitor | 12 h | Potassium-sparing diuretics |',
    '```\nconst clearance = (urineConcentration * urineFlowRate) / plasmaConcentration; // millilitres per minute\n```',
    'https://example.com/a/very/long/address/that/has/no/spaces/anywhere/in/it/at/all/for/a/whole/line',
  ].join('\n\n') } }],
})}\n\ndata: [DONE]\n\n`;

/** Applies the `column=eq.value` filters; anything else returns every row. */
function filterRows(rows: unknown[], params: URLSearchParams): unknown[] {
  return (rows as Record<string, unknown>[]).filter((row) => {
    for (const [key, value] of params) {
      if (!value.startsWith('eq.') || !(key in row)) continue;
      if (String(row[key]) !== value.slice(3)) return false;
    }
    return true;
  });
}

export async function mockWorkspace(context: BrowserContext, options: MockWorkspaceOptions = {}) {
  const { signedIn = true, subscription = 'active', role = 'user', platform = 'web', firstRun } = options;
  const { user, tables, rpcs } = buildRows(role, firstRun !== 'setup');
  if (options.card) tables.cards = tables.cards.map((row) => ({ ...(row as object), ...options.card }));

  // Not a real token: it is only decoded in the browser, never sent anywhere
  // (every request that would carry it is answered below).
  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const lifetime = 7 * 24 * 3600;
  const exp = Math.floor(Date.now() / 1000) + lifetime;
  const session = {
    access_token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: USER_ID, role: 'authenticated', exp })}.sample`,
    refresh_token: 'sample',
    token_type: 'bearer',
    expires_in: lifetime,
    expires_at: exp,
    user,
  };

  // Registered first so the specific handlers below win. Nothing but the
  // local server and the web fonts (whose widths are part of what is being
  // measured) may be reached.
  await context.route(
    (url) => !['localhost', '127.0.0.1'].includes(url.hostname) && !/^fonts\./.test(url.hostname),
    (route) => route.abort(),
  );
  await context.route((url) => url.pathname.startsWith('/api/'), (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith('/chat/stream')) {
      return route.fulfill({ status: 200, contentType: 'text/event-stream', body: CHAT_REPLY });
    }
    return json(route, apiResponse(pathname, subscription));
  });
  await context.route((url) => url.pathname.startsWith('/auth/v1/'), (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith('/user')) return json(route, user);
    if (pathname.endsWith('/token')) return json(route, session);
    return json(route, {});
  });
  await context.route((url) => url.pathname.startsWith('/rest/v1/'), (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const url = new URL(request.url());
    const single = (request.headers()['accept'] ?? '').includes('pgrst.object');
    const rpc = url.pathname.match(/\/rpc\/(\w+)/)?.[1];
    if (rpc) return json(route, rpcs[rpc] ?? (single ? {} : []));
    const table = url.pathname.split('/').pop() ?? '';
    const rows = filterRows(tables[table] ?? [], url.searchParams);
    if (single) {
      return rows.length
        ? json(route, rows[0])
        : json(route, { code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows', hint: null }, 406);
    }
    return json(route, rows, 200, { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` });
  });

  await context.addInitScript(
    ({ session, signedIn, platform, firstRun }) => {
      // The auth client's storage key depends on the Supabase URL the build
      // was given; answering for every such key keeps this independent of it.
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key: string) {
        if (signedIn && this === window.localStorage && /^sb-.*-auth-token$/.test(key)) return JSON.stringify(session);
        return read.call(this, key);
      };
      try {
        window.localStorage.setItem('bonamind_consentChoice', JSON.stringify('declined'));
        window.localStorage.setItem('bonamind_usageAnalytics', 'false');
        if (!firstRun) {
          window.localStorage.setItem('bonamind:completedTutorials', JSON.stringify(['onboarding']));
          window.localStorage.setItem('bonamind.aurachat.tourComplete.v1', '1');
        }
      } catch { /* storage blocked */ }

      const w = window as unknown as Record<string, unknown>;
      if (platform === 'windows') {
        w.__TAURI_INTERNALS__ = {
          invoke: () => Promise.resolve(null),
          transformCallback: () => 0,
          metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
        };
      } else if (platform !== 'web') {
        w.CapacitorCustomPlatform = { name: platform, plugins: {} };
        // public/platform-detect.js reads this before the app loads.
        w.Capacitor = { getPlatform: () => platform };
      }
    },
    { session, signedIn, platform, firstRun },
  );
}
