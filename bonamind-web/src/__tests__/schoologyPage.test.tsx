import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The Schoology page: connect, finish the sign-in Schoology sends back, and
 * turn a course into cards in the generator.
 */

const api = vi.hoisted(() => ({
  getSchoologyStatus: vi.fn(),
  startSchoology: vi.fn(),
  finishSchoology: vi.fn(),
  listSchoologyCourses: vi.fn(),
  importSchoologyCourse: vi.fn(),
  disconnectSchoology: vi.fn(),
}));
const shell = vi.hoisted(() => ({ platform: 'web' as 'web' | 'android' | 'ios', desktop: false }));
const handoff = vi.hoisted(() => ({ offerGeneratorFile: vi.fn(), stageShare: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../services/integrations/schoology', async () => {
  class SchoologyError extends Error {
    constructor(message: string, readonly code?: string) {
      super(message);
    }
  }
  return { ...api, SchoologyError };
});
vi.mock('../lib/platform', () => ({
  appPlatform: () => shell.platform,
  isNativeApp: () => shell.platform !== 'web',
  isDesktopApp: () => shell.desktop,
}));
vi.mock('../lib/pendingGeneratorFile', () => ({ offerGeneratorFile: handoff.offerGeneratorFile }));
vi.mock('../lib/shareTarget', () => ({ stageShare: handoff.stageShare }));
vi.mock('sonner', () => ({ toast }));

import SchoologyPage from '../pages/integrations/SchoologyPage';

function Where() {
  const location = useLocation();
  return <div data-testid="where">{location.pathname + location.search}</div>;
}

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/dashboard/schoology" element={<><SchoologyPage /><Where /></>} />
        <Route path="/dashboard/generator" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  for (const fn of [...Object.values(api), ...Object.values(handoff), ...Object.values(toast)]) fn.mockReset();
  shell.platform = 'web';
  shell.desktop = false;
  api.getSchoologyStatus.mockResolvedValue({ available: true, connected: false });
  api.listSchoologyCourses.mockResolvedValue([{ id: '11', title: 'Biology — P2' }]);
});

describe('SchoologyPage', () => {
  it('says so when Schoology is not set up', async () => {
    api.getSchoologyStatus.mockResolvedValue({ available: false, connected: false });
    renderAt('/dashboard/schoology');
    expect(await screen.findByText(/isn't available yet/)).toBeInTheDocument();
  });

  it('starts the sign-in for the website with the school address', async () => {
    api.startSchoology.mockResolvedValue('https://lausd.schoology.com/oauth/authorize?oauth_token=t');
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    renderAt('/dashboard/schoology');
    fireEvent.change(await screen.findByPlaceholderText('app.schoology.com'), { target: { value: 'lausd.schoology.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connect Schoology' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://lausd.schoology.com/oauth/authorize?oauth_token=t'));
    expect(api.startSchoology).toHaveBeenCalledWith('lausd.schoology.com', 'web');
    vi.unstubAllGlobals();
  });

  it('asks Schoology to come back to the installed app', async () => {
    shell.desktop = true;
    api.startSchoology.mockResolvedValue('https://app.schoology.com/oauth/authorize?oauth_token=t');
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderAt('/dashboard/schoology');
    fireEvent.click(await screen.findByRole('button', { name: 'Connect Schoology' }));
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(api.startSchoology).toHaveBeenCalledWith('', 'app');
    open.mockRestore();
  });

  it('finishes the sign-in Schoology sends back, once, and clears the address', async () => {
    api.finishSchoology.mockResolvedValue(undefined);
    api.getSchoologyStatus.mockResolvedValue({ available: true, connected: true });
    renderAt('/dashboard/schoology?oauth_token=req-tok&oauth_verifier=v1');
    expect(await screen.findByText('Biology — P2')).toBeInTheDocument();
    expect(api.finishSchoology).toHaveBeenCalledTimes(1);
    expect(api.finishSchoology).toHaveBeenCalledWith('req-tok', 'v1');
    expect(screen.getByTestId('where').textContent).toBe('/dashboard/schoology');
    expect(toast.success).toHaveBeenCalledWith('Schoology connected');
  });

  it('turns a course into a text file for the generator', async () => {
    api.getSchoologyStatus.mockResolvedValue({ available: true, connected: true });
    api.importSchoologyCourse.mockResolvedValue({ title: 'Biology: P2', text: 'Assignments\n- Cell lab' });
    renderAt('/dashboard/schoology');
    fireEvent.click(await screen.findByRole('button', { name: 'Make cards from Biology — P2' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/dashboard/generator'));
    const file = handoff.offerGeneratorFile.mock.calls[0][0] as File;
    expect(file.name).toBe('Biology P2.txt');
    expect(await file.text()).toBe('Assignments\n- Cell lab');
    expect(handoff.stageShare).not.toHaveBeenCalled();
  });

  it('hands the course to the Android generator as shared text', async () => {
    shell.platform = 'android';
    api.getSchoologyStatus.mockResolvedValue({ available: true, connected: true });
    api.importSchoologyCourse.mockResolvedValue({ title: 'Biology', text: 'Pages\n## Cells' });
    renderAt('/dashboard/schoology');
    fireEvent.click(await screen.findByRole('button', { name: 'Make cards from Biology — P2' }));
    await waitFor(() => expect(handoff.stageShare).toHaveBeenCalledWith({ type: 'text/plain', text: 'Pages\n## Cells', title: 'Biology' }));
    expect(handoff.offerGeneratorFile).not.toHaveBeenCalled();
  });
});
