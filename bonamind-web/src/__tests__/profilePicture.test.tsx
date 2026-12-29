/**
 * The account's picture is the same everywhere, and stays the one you chose.
 *
 * Each Google sign-in makes Supabase write Google's photo over
 * user_metadata.avatar_url, so an uploaded picture also has a key of its own.
 */
import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { avatarBackfill, avatarFrom, avatarUpdate } from '../lib/avatar';
import IOSAccountPhoto from '../components/ios/IOSAccountPhoto';

const OWN = 'https://x.supabase.co/storage/v1/object/public/avatars/user-1/profile.webp';
const GOOGLE = 'https://lh3.googleusercontent.com/a/photo=s96-c';

afterEach(cleanup);

describe('which picture is shown', () => {
  it('keeps the uploaded one after a Google sign-in', () => {
    expect(avatarFrom({ ...avatarUpdate(OWN), avatar_url: GOOGLE })).toBe(OWN);
  });

  it('uses Google’s when nothing was uploaded, and none without either', () => {
    expect(avatarFrom({ avatar_url: GOOGLE })).toBe(GOOGLE);
    expect(avatarFrom({})).toBeUndefined();
    expect(avatarFrom(undefined)).toBeUndefined();
  });

  it('clears both when it is removed (null deletes a key, undefined is dropped)', () => {
    expect(avatarUpdate(undefined)).toEqual({ avatar_url: null, custom_avatar_url: null });
  });

  it('protects pictures uploaded before the second key existed, once', () => {
    expect(avatarBackfill({ avatar_url: OWN })).toEqual({ custom_avatar_url: OWN });
    expect(avatarBackfill({ avatar_url: OWN, custom_avatar_url: OWN })).toBeNull();
    expect(avatarBackfill({ avatar_url: GOOGLE })).toBeNull();
    expect(avatarBackfill({})).toBeNull();
  });

  it('is read through avatarFrom everywhere', () => {
    for (const file of ['src/App.tsx', 'src/services/user/userService.ts']) {
      const source = readFileSync(path.resolve(__dirname, '../..', file), 'utf8');
      expect(source).not.toMatch(/metadata\??\.avatar_url/);
      expect(source).toContain('avatarFrom(');
    }
  });
});

describe('on iPhone', () => {
  it('shows the picture, and the initials if it cannot load', () => {
    const { container } = render(<IOSAccountPhoto src={OWN}>MS</IOSAccountPhoto>);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toBe(OWN);
    expect(screen.queryByText('MS')).toBeNull();
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('MS')).toBeTruthy();
  });

  it('tries again when the picture changes', () => {
    const { container, rerender } = render(<IOSAccountPhoto src={GOOGLE}>MS</IOSAccountPhoto>);
    fireEvent.error(container.querySelector('img')!);
    rerender(<IOSAccountPhoto src={OWN}>MS</IOSAccountPhoto>);
    expect(container.querySelector('img')!.getAttribute('src')).toBe(OWN);
  });

  it('is on the Today screen and in Settings', () => {
    for (const file of ['IOSScreens.tsx', 'IOSSettingsScreen.tsx']) {
      expect(readFileSync(path.resolve(__dirname, '../components/ios', file), 'utf8')).toContain('<IOSAccountPhoto src={');
    }
  });
});
