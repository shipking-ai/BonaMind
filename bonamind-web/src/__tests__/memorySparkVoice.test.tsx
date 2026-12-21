import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// The voice must say exactly what the spark shows, and go quiet with it.
const voice = vi.hoisted(() => ({
  speak: vi.fn(async (_text: string) => ({ interrupted: false })),
  stopSpeaking: vi.fn(),
}));
vi.mock('../services/voice/speechOutput', () => ({ ...voice, isSpeechOutputAvailable: () => true }));

const workspace = vi.hoisted(() => ({
  current: { cards: [] as Array<Record<string, unknown>>, updateCardOptimistically: vi.fn() },
}));
vi.mock('../contexts/DashboardWorkspaceContext', () => ({ useDashboardWorkspace: () => workspace.current }));
vi.mock('../hooks/useCurrentUserId', () => ({ useCurrentUserId: () => 'u1' }));
vi.mock('../services/analytics/analyticsService', () => ({ analyticsService: { track: vi.fn() } }));
vi.mock('../services/study/quickReview', () => ({ reviewCard: vi.fn(async () => ({})) }));
vi.mock('../services/study/rateCard', () => ({ rateCard: vi.fn(async () => ({})) }));
vi.mock('../services/memory/sparkScheduler', async (original) => ({
  ...(await original<object>()),
  pickSparkCard: (cards: unknown[]) => cards[0],
  recordSpark: vi.fn(),
}));

import { MemorySpark } from '../components/memory/MemorySpark';
import SparkReviewPage from '../pages/dashboard/SparkReviewPage';

const spoken = () => voice.speak.mock.calls.map(([text]) => text);

beforeEach(() => {
  vi.clearAllMocks();
  // Cards from older decks keep their text in question/answer.
  workspace.current = {
    cards: [{ id: 'c1', deckId: 'd1', question: 'What is ATP?', answer: 'Energy currency' }],
    updateCardOptimistically: vi.fn(),
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.history.replaceState({}, '', '/');
});

describe('memory spark pop-up voice', () => {
  async function open() {
    vi.useFakeTimers();
    window.history.replaceState({}, '', '/dashboard?sparks=force');
    render(<MemoryRouter initialEntries={['/dashboard']}><MemorySpark /></MemoryRouter>);
    await act(async () => { vi.advanceTimersByTime(500); });
  }

  it('says the text on the card, front then back', async () => {
    await open();
    expect(screen.getByText('What is ATP?')).toBeTruthy();
    expect(spoken()).toEqual(['What is ATP?']);

    fireEvent.click(screen.getByText('Reveal'));
    expect(screen.getByText('Energy currency')).toBeTruthy();
    expect(spoken()).toEqual(['What is ATP?', 'Energy currency']);
  });

  it('goes quiet when the spark is closed', async () => {
    await open();
    voice.stopSpeaking.mockClear();
    fireEvent.click(screen.getByLabelText('Dismiss spark'));
    expect(voice.stopSpeaking).toHaveBeenCalled();
  });
});

describe('spark opened from a notification', () => {
  const page = () => (
    <MemoryRouter initialEntries={['/dashboard/spark/c1']}>
      <Routes><Route path="/dashboard/spark/:cardId" element={<SparkReviewPage />} /></Routes>
    </MemoryRouter>
  );

  it('says the answer on reveal and does not repeat when the card data refreshes', () => {
    const view = render(page());
    expect(spoken()).toEqual(['What is ATP?']);

    // A sync or a saved rating replaces the card object with an equal one.
    workspace.current = { ...workspace.current, cards: workspace.current.cards.map((c) => ({ ...c })) };
    view.rerender(page());
    expect(spoken()).toEqual(['What is ATP?']);

    fireEvent.click(screen.getByText('Reveal answer'));
    expect(spoken()).toEqual(['What is ATP?', 'Energy currency']);

    voice.stopSpeaking.mockClear();
    view.unmount();
    expect(voice.stopSpeaking).toHaveBeenCalled();
  });
});
