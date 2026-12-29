/**
 * What the App Store needs from the iPhone project: the privacy file and the
 * Sign in with Apple permission inside the app target, a signed build that
 * only runs by hand, and store text within Apple's limits.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../../..');
const read = (...parts: string[]) => readFileSync(path.join(root, ...parts), 'utf8').replace(/\r\n/g, '\n');
const app = (...parts: string[]) => read('bonamind-web/ios/App/App', ...parts);
const project = read('bonamind-web/ios/App/App.xcodeproj/project.pbxproj');

/** The build phase section that lists what goes into the app itself. */
const phase = (id: string) => project.slice(project.indexOf(`${id} = {`)).split('};')[0];
const RESOURCES = '504EC3021FED79650016851F /* Resources */';
const SOURCES = '504EC3001FED79650016851F /* Sources */';

describe('privacy file', () => {
  const manifest = app('PrivacyInfo.xcprivacy');

  it('ships inside the app', () => {
    expect(phase(RESOURCES)).toContain('PrivacyInfo.xcprivacy in Resources');
  });

  it('gives a reason for each restricted API the plugins use', () => {
    // Preferences reads UserDefaults; Filesystem reads file dates.
    expect(manifest).toMatch(/CategoryUserDefaults<\/string>[\s\S]*?<string>CA92\.1<\/string>/);
    expect(manifest).toMatch(/CategoryFileTimestamp<\/string>[\s\S]*?<string>C617\.1<\/string>/);
  });

  it('declares no tracking', () => {
    expect(manifest).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(manifest).not.toMatch(/DataTypeTracking<\/key>\s*<true\/>/);
  });
});

describe('Sign in with Apple', () => {
  it('is compiled in and registered', () => {
    expect(phase(SOURCES)).toContain('BonaAppleSignInPlugin.swift in Sources');
    expect(app('MainViewController.swift')).toMatch(/registerPluginInstance\(\s*BonaAppleSignInPlugin\(\)\s*\)/);
  });

  it('has its permission in both app configurations, and not in the widget', () => {
    expect(app('App.entitlements')).toContain('com.apple.developer.applesignin');
    expect(project.match(/CODE_SIGN_ENTITLEMENTS = App\/App\.entitlements;/g)).toHaveLength(2);
  });

  it("sends Apple the nonce's hash and returns the nonce itself", () => {
    const swift = app('BonaAppleSignInPlugin.swift');
    expect(swift).toMatch(/request\.nonce = Self\.sha256\(nonce\)/);
    expect(swift).toMatch(/"nonce": nonce/);
  });
});

describe('signed build', () => {
  const yml = read('.github/workflows/ios-testflight.yml');
  const triggers = yml.slice(yml.indexOf('\non:'), yml.indexOf('\njobs:'));

  it('only runs by hand, from main', () => {
    expect(triggers).toContain('workflow_dispatch:');
    expect(triggers).not.toMatch(/\n {2}(push|pull_request|schedule):/);
    expect(yml).toContain("if: github.ref == 'refs/heads/main'");
  });

  it('is the only build that turns Sign in with Apple on', () => {
    expect(yml).toContain('VITE_APPLE_SIGN_IN=true');
    expect(read('.github/workflows/mobile-ios.yml')).not.toContain('VITE_APPLE_SIGN_IN');
  });

  it('deletes the signing key even when the build fails', () => {
    expect(yml).toMatch(/if: always\(\)\s*\n\s*run: rm -f "\$RUNNER_TEMP\/asc-key\.p8"/);
  });
});

describe('App Store text', () => {
  const text = (name: string) => read('store/ios/listings/en-US', name).trim();

  it.each([
    ['name.txt', 30],
    ['subtitle.txt', 30],
    ['promotional_text.txt', 170],
    ['description.txt', 4000],
  ])('%s fits in %i characters', (name, max) => {
    expect(text(name).length).toBeGreaterThan(1);
    expect(text(name).length).toBeLessThanOrEqual(max);
  });

  it('keywords fit in 100 bytes', () => {
    expect(Buffer.byteLength(text('keywords.txt'))).toBeLessThanOrEqual(100);
    for (const word of text('keywords.txt').split(',')) expect(word.length, word).toBeGreaterThan(2);
  });

  it("doesn't mention other app stores", () => {
    for (const name of ['name.txt', 'subtitle.txt', 'promotional_text.txt', 'description.txt', 'keywords.txt']) {
      expect(text(name)).not.toMatch(/android|google play|windows/i);
    }
  });
});
