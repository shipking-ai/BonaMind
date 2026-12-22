import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { GraduationCap, Loader2 } from '@/components/icons';
import {
  disconnectSchoology,
  finishSchoology,
  getSchoologyStatus,
  importSchoologyCourse,
  listSchoologyCourses,
  SchoologyError,
  startSchoology,
  type SchoologyCourse,
} from '../../services/integrations/schoology';
import { appPlatform, isDesktopApp, isNativeApp } from '../../lib/platform';
import { resolveDashboardSurface } from '../../components/native/androidSurface';
import { offerGeneratorFile } from '../../lib/pendingGeneratorFile';
import { stageShare } from '../../lib/shareTarget';

type View =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'disconnected' }
  | { kind: 'connected'; courses: SchoologyCourse[] | null };

/** Hands course text to whichever generator screen this platform shows. */
export function handCourseToGenerator(title: string, text: string): void {
  if (resolveDashboardSurface(appPlatform() === 'android', '/generator') === 'android-generator') {
    stageShare({ type: 'text/plain', text, title });
    return;
  }
  const name = `${title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Schoology course'}.txt`;
  offerGeneratorFile(new File([text], name, { type: 'text/plain' }));
}

const card = 'bg-[#111118] border border-[#2A2A3A] rounded-xl p-6';
const primary =
  'rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white hover:bg-[#6D28D9] disabled:opacity-50';
const secondary =
  'rounded-lg border border-[#2A2A3A] px-3 py-2 text-xs text-[#F0EFFE] hover:bg-[#1A1A24] disabled:opacity-50';

/**
 * Connect Schoology and turn a course into cards. Schoology sends the user
 * back here (on the website, or in the installed app through a bonamind://
 * link) with `oauth_token`, which this page hands to the server to finish.
 */
export default function SchoologyPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [host, setHost] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const finishing = useRef(false);

  const loadCourses = useCallback(async () => {
    setView({ kind: 'connected', courses: null });
    try {
      setView({ kind: 'connected', courses: await listSchoologyCourses() });
    } catch (err) {
      if (err instanceof SchoologyError && (err.code === 'schoology_reconnect' || err.code === 'schoology_not_connected')) {
        setView({ kind: 'disconnected' });
      } else {
        setView({ kind: 'connected', courses: [] });
      }
      toast.error(err instanceof Error ? err.message : "Couldn't load your courses.");
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const status = await getSchoologyStatus();
      if (!status.available) setView({ kind: 'unavailable' });
      else if (!status.connected) setView({ kind: 'disconnected' });
      else await loadCourses();
    } catch {
      setView({ kind: 'unavailable' });
    }
  }, [loadCourses]);

  useEffect(() => {
    const oauthToken = params.get('oauth_token');
    const failed = params.get('schoology_error');
    // While a sign-in is finishing, clearing the address re-runs this; the
    // finish refreshes on its own.
    if (finishing.current) return;
    if (!oauthToken && !failed) {
      void refresh();
      return;
    }
    finishing.current = true;
    setParams({}, { replace: true });
    if (failed || !oauthToken) {
      finishing.current = false;
      toast.error('Schoology sign-in was cancelled.');
      void refresh();
      return;
    }
    void finishSchoology(oauthToken, params.get('oauth_verifier') ?? undefined)
      .then(() => toast.success('Schoology connected'))
      .catch((err) => toast.error(err instanceof Error ? err.message : "Couldn't connect Schoology."))
      .finally(() => {
        finishing.current = false;
        void refresh();
      });
    // Runs once per arrival; `params` changes only when Schoology sends the user back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  // A sign-in finished in the browser brings the installed app back to the front.
  useEffect(() => {
    if (view.kind !== 'disconnected') return;
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [view.kind, refresh]);

  const connect = async () => {
    setBusy('connect');
    try {
      const inApp = isNativeApp() || isDesktopApp();
      const url = await startSchoology(host, inApp ? 'app' : 'web');
      if (inApp) window.open(url, '_blank', 'noopener');
      else window.location.assign(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't start the Schoology sign-in.");
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    setBusy('disconnect');
    try {
      await disconnectSchoology();
      toast.success('Schoology disconnected');
      setView({ kind: 'disconnected' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't disconnect Schoology.");
    } finally {
      setBusy(null);
    }
  };

  const makeCards = async (course: SchoologyCourse) => {
    setBusy(course.id);
    try {
      const { title, text } = await importSchoologyCourse(course.id);
      handCourseToGenerator(title || course.title, text);
      navigate('/dashboard/generator');
    } catch (err) {
      if (err instanceof SchoologyError && err.code === 'schoology_reconnect') setView({ kind: 'disconnected' });
      toast.error(err instanceof Error ? err.message : "Couldn't import that course.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#7C3AED]/10">
          <GraduationCap size={18} className="text-[#8B5CF6]" />
        </div>
        <div>
          <h1 className="text-base font-semibold text-[#F0EFFE]">Schoology</h1>
          <p className="text-[11px] text-[#7A7A96]">Turn a course's assignments, pages and files into cards.</p>
        </div>
      </div>

      {view.kind === 'loading' && (
        <div className={card} role="status">
          <Loader2 size={16} className="animate-spin text-[#8B5CF6]" aria-label="Loading" />
        </div>
      )}

      {view.kind === 'unavailable' && (
        <div className={card}>
          <p className="text-xs text-[#9090A8]">Schoology import isn't available yet.</p>
        </div>
      )}

      {view.kind === 'disconnected' && (
        <div className={`${card} space-y-4`}>
          <p className="text-xs text-[#9090A8]">
            Sign in to Schoology and approve BonaMind. BonaMind reads your course list, and a course's
            assignments, pages and file names when you import it. It never posts anything to Schoology.
          </p>
          <label className="block space-y-1">
            <span className="text-xs text-[#F0EFFE]">Your school's Schoology address (optional)</span>
            <input
              className="w-full min-w-0 rounded-lg border border-[#2A2A3A] bg-[#0B0B12] px-3 py-2 text-xs text-[#F0EFFE] placeholder-[#5A5A72]"
              placeholder="app.schoology.com"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
          <button type="button" className={primary} onClick={connect} disabled={busy !== null}>
            {busy === 'connect' ? 'Opening Schoology…' : 'Connect Schoology'}
          </button>
        </div>
      )}

      {view.kind === 'connected' && (
        <div className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-emerald-400">Connected</span>
            <button type="button" className={secondary} onClick={disconnect} disabled={busy !== null}>
              Disconnect
            </button>
          </div>
          {view.courses === null ? (
            <Loader2 size={16} className="animate-spin text-[#8B5CF6]" aria-label="Loading courses" />
          ) : view.courses.length === 0 ? (
            <p className="text-xs text-[#9090A8]">No courses found on your Schoology account.</p>
          ) : (
            <ul className="divide-y divide-[#2A2A3A]/50">
              {view.courses.map((course) => (
                <li key={course.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0 flex-1 basis-40 break-words text-xs text-[#F0EFFE]">{course.title}</span>
                  <button
                    type="button"
                    className={secondary}
                    onClick={() => makeCards(course)}
                    disabled={busy !== null}
                    aria-label={`Make cards from ${course.title}`}
                  >
                    {busy === course.id ? 'Importing…' : 'Make cards'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
