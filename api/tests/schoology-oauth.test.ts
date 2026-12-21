import { describe, it, expect } from 'vitest';
import {
  authorizationHeader,
  authorizeUrl,
  callbackUrl,
  courseList,
  courseMaterialText,
  htmlToText,
  MATERIAL_LIMIT,
  normalizeSchoologyHost,
  oauthSignature,
  parseTokenResponse,
  percentEncode,
  returnTarget,
  schoologyKeys,
} from '../_lib/schoology.js';

/**
 * The pieces of the Schoology OAuth 1.0a exchange (issue #244). The old
 * browser version signed with an unawaited Promise and base64url, so nothing
 * it sent could ever verify; the published example below pins the signature
 * to the spec.
 */

describe('oauthSignature', () => {
  it('matches the published HMAC-SHA1 example', () => {
    // Twitter's "Creating a signature" walkthrough, a widely used OAuth 1.0a vector.
    const signature = oauthSignature(
      'POST',
      'https://api.twitter.com/1.1/statuses/update.json?include_entities=true',
      {
        status: 'Hello Ladies + Gentlemen, a signed OAuth request!',
        oauth_consumer_key: 'xvz1evFS4wEEPTGEFPHBog',
        oauth_nonce: 'kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg',
        oauth_signature_method: 'HMAC-SHA1',
        oauth_timestamp: '1318622958',
        oauth_token: '370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb',
        oauth_version: '1.0',
      },
      'kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw',
      'LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE'
    );
    expect(signature).toBe('hCtSmYh+iHYCEqBWrE7C7hYmtUk=');
  });

  it('percent-encodes the characters encodeURIComponent leaves alone', () => {
    expect(percentEncode("Ladies + Gentlemen!*'()")).toBe('Ladies%20%2B%20Gentlemen%21%2A%27%28%29');
  });
});

describe('authorizationHeader', () => {
  const keys = { consumerKey: 'ck', consumerSecret: 'cs' };
  const clock = { now: 1_700_000_000_000, nonce: 'n0nce' };

  it('signs with the token when there is one and the signature checks out', () => {
    const url = 'https://api.schoology.com/v1/users/me';
    const header = authorizationHeader('GET', url, keys, { token: 'tok', secret: 'sec' }, {}, clock);
    expect(header.startsWith('OAuth realm="Schoology API", ')).toBe(true);
    const fields = Object.fromEntries(
      [...header.matchAll(/(\w+)="([^"]*)"/g)].map(([, k, v]) => [k, decodeURIComponent(v)])
    );
    expect(fields).toMatchObject({
      oauth_consumer_key: 'ck',
      oauth_token: 'tok',
      oauth_nonce: 'n0nce',
      oauth_timestamp: '1700000000',
      oauth_signature_method: 'HMAC-SHA1',
    });
    const { realm: _realm, oauth_signature, ...signed } = fields;
    expect(oauth_signature).toBe(oauthSignature('GET', url, signed, 'cs', 'sec'));
  });

  it('leaves oauth_token out before there is one', () => {
    const header = authorizationHeader('GET', 'https://api.schoology.com/v1/oauth/request_token', keys, undefined, {}, clock);
    expect(header).not.toContain('oauth_token=');
  });
});

describe('schoologyKeys', () => {
  it('is null until both keys are set', () => {
    expect(schoologyKeys({})).toBeNull();
    expect(schoologyKeys({ SCHOOLOGY_CONSUMER_KEY: 'k' })).toBeNull();
    expect(schoologyKeys({ SCHOOLOGY_CONSUMER_KEY: 'k', SCHOOLOGY_CONSUMER_SECRET: ' s ' })).toEqual({
      consumerKey: 'k',
      consumerSecret: 's',
    });
  });
});

describe('normalizeSchoologyHost', () => {
  it('defaults to app.schoology.com and accepts school addresses', () => {
    expect(normalizeSchoologyHost(undefined)).toBe('app.schoology.com');
    expect(normalizeSchoologyHost('')).toBe('app.schoology.com');
    expect(normalizeSchoologyHost('lausd.schoology.com')).toBe('lausd.schoology.com');
    expect(normalizeSchoologyHost(' https://LAUSD.schoology.com/ ')).toBe('lausd.schoology.com');
  });

  it('refuses anything that is not a schoology.com host', () => {
    for (const bad of ['evil.com', 'schoology.com.evil.com', 'a.schoology.com@evil.com', 'evil.com/x.schoology.com', 42]) {
      expect(normalizeSchoologyHost(bad)).toBeNull();
    }
  });
});

describe('the redirect round trip', () => {
  it('sends the user to the school address with the callback attached', () => {
    const url = new URL(authorizeUrl('lausd.schoology.com', 'req-tok', callbackUrl('https://bonamind.app', 'app')));
    expect(url.origin).toBe('https://lausd.schoology.com');
    expect(url.pathname).toBe('/oauth/authorize');
    expect(url.searchParams.get('oauth_token')).toBe('req-tok');
    expect(url.searchParams.get('oauth_callback')).toBe(
      'https://bonamind.app/api/integrations/schoology/callback?to=app'
    );
  });

  it('forwards the token to the website or the installed app', () => {
    expect(returnTarget('https://bonamind.app', 'web', { oauth_token: 'abc', oauth_verifier: 'v1' })).toBe(
      'https://bonamind.app/dashboard/schoology?oauth_token=abc&oauth_verifier=v1'
    );
    expect(returnTarget('https://bonamind.app', 'app', { oauth_token: 'abc' })).toBe(
      'bonamind://app/dashboard/schoology?oauth_token=abc'
    );
  });

  it('passes on nothing it does not recognise', () => {
    expect(returnTarget('https://bonamind.app', 'https://evil.example', { oauth_token: '<script>' })).toBe(
      'https://bonamind.app/dashboard/schoology?schoology_error=denied'
    );
  });

  it('reads token responses', () => {
    expect(parseTokenResponse('oauth_token=a&oauth_token_secret=b\n')).toEqual({ token: 'a', secret: 'b' });
    expect(parseTokenResponse('error=nope')).toBeNull();
  });
});

describe('course material', () => {
  it('lists courses with readable titles', () => {
    expect(
      courseList({
        section: [
          { id: 101, course_title: 'Biology', section_title: 'Period 2' },
          { id: '102', course_title: 'Chemistry', section_title: 'Chemistry' },
          { id: 'x', course_title: 'Broken' },
        ],
      })
    ).toEqual([
      { id: '101', title: 'Biology — Period 2' },
      { id: '102', title: 'Chemistry' },
    ]);
    expect(courseList(null)).toEqual([]);
  });

  it('turns Schoology HTML into plain text', () => {
    expect(htmlToText('<p>Hi&nbsp;<b>there</b></p><br>Next &amp;lt; more')).toBe('Hi there\n\nNext &lt; more');
    expect(htmlToText(undefined)).toBe('');
  });

  it('builds study text from assignments, pages and files', () => {
    const text = courseMaterialText({
      title: 'Biology — Period 2',
      assignments: [{ title: 'Cell lab', description: '<p>Label the <b>mitochondria</b>.</p>' }, { title: '' }],
      pages: [{ title: 'Unit 1 notes', body: '<p>Cells are the basic unit of life.</p>' }],
      documents: [{ title: 'Syllabus.pdf' }],
    });
    expect(text).toBe(
      'Biology — Period 2\n\n' +
        'Assignments\n- Cell lab: Label the mitochondria.\n\n' +
        'Pages\n## Unit 1 notes\nCells are the basic unit of life.\n\n' +
        'Course files\n- Syllabus.pdf'
    );
  });

  it('is empty when a course has nothing to study from, and capped otherwise', () => {
    expect(courseMaterialText({ title: 'Empty', assignments: [], pages: [], documents: [] })).toBe('');
    const long = courseMaterialText({
      title: 'Long',
      assignments: [],
      pages: [{ title: 'Big', body: 'x'.repeat(MATERIAL_LIMIT * 2) }],
      documents: [],
    });
    expect(long.length).toBe(MATERIAL_LIMIT);
  });
});
