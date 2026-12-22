/**
 * Schoology lives on the server (issue #244).
 *
 * The first version ran OAuth 1.0 in the browser and could never work: the
 * signature was sent as a Promise, the digest was base64url instead of
 * base64, and the consumer secret was expected in the browser bundle, where
 * Vite publishes it to every visitor. Now api/_lib/schoology.ts does the
 * whole exchange. These checks keep any of it from drifting back into the
 * app: no signing, no secrets, no Schoology tokens, and no direct calls to
 * Schoology's API.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '..');

/** Every .ts/.tsx under src/, excluding test files. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

const schoologyFiles = sourceFiles(SRC).filter((f) => /schoology/i.test(readFileSync(f, 'utf8')));

describe('schoology stays on the server', () => {
  it('the app never signs requests or holds Schoology secrets', () => {
    for (const file of schoologyFiles) {
      const source = readFileSync(file, 'utf8');
      const name = path.relative(SRC, file);
      expect(source, name).not.toMatch(/oauth_signature|oauth_consumer_key|HMAC-SHA1|crypto\.subtle/);
      expect(source, name).not.toMatch(/SCHOOLOGY_CONSUMER|consumerSecret|access_token_secret/);
      expect(source, name).not.toMatch(/api\.schoology\.com/);
    }
  });

  it('the app only talks to Schoology through the BonaMind server', () => {
    const client = readFileSync(path.join(SRC, 'services/integrations/schoology.ts'), 'utf8');
    expect(client).toContain('/api/integrations/schoology/');
  });

  it('the broken client-side OAuth files stay gone', () => {
    expect(existsSync(path.join(SRC, 'services/integrations/schoologyService.ts'))).toBe(false);
    expect(existsSync(path.join(SRC, 'pages/auth/SchoologyCallbackPage.tsx'))).toBe(false);
  });

  it('the privacy policy says what Schoology import reads and keeps', () => {
    const privacy = readFileSync(path.join(SRC, 'pages/legal/PrivacyPolicyPage.tsx'), 'utf8');
    expect(privacy).toMatch(/Schoology \(only if you connect it\)/);
  });
});
