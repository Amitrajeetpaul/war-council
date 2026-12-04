import { useCallback, useEffect, useRef, useState } from 'react';
import { cloud, type CloudUser, type SyncDoc } from '../utils/cloud';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

interface Slice<T> {
  kind: string;
  value: T;
  set: (v: T) => void;
  /** Reject malformed server data so a bad document can never crash the app. */
  accept?: (v: unknown) => boolean;
}

/**
 * Keeps account-level data (player, village, library, code map) mirrored on the server.
 * - Local-only until the user signs in (existing localStorage behaviour is untouched).
 * - On sign-in, server data wins when it exists; otherwise local data is uploaded.
 * - After hydration, every change is debounced and pushed.
 */
export function useCloudSync(slices: Slice<any>[], planToSave: { id: string } | null) {
  const [user, setUser] = useState<CloudUser | null>(null);
  const [status, setStatus] = useState<SyncStatus>('local');
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hydrated = useRef(false);
  const timers = useRef<Record<string, number>>({});
  const slicesRef = useRef(slices);
  slicesRef.current = slices;

  const hydrate = useCallback(async () => {
    setStatus('syncing');
    setError(null);
    try {
      const remote = await cloud.pull();
      for (const s of slicesRef.current) {
        const doc = remote[s.kind] as SyncDoc | undefined;
        if (doc && !Array.isArray(doc) && (!s.accept || s.accept(doc.data))) s.set(doc.data);
        else await cloud.put(s.kind, s.value);
      }
      hydrated.current = true;
      setStatus('synced');
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : 'Sync failed.');
    }
  }, []);

  useEffect(() => {
    cloud
      .me()
      .then(({ user }) => {
        setUser(user);
        if (user) void hydrate();
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [hydrate]);

  // Push changes (debounced) once hydrated.
  const values = slices.map((s) => s.value);
  useEffect(() => {
    if (!user || !hydrated.current) return;
    slicesRef.current.forEach((s) => {
      window.clearTimeout(timers.current[s.kind]);
      timers.current[s.kind] = window.setTimeout(async () => {
        setStatus('syncing');
        try {
          await cloud.put(s.kind, s.value);
          setStatus('synced');
        } catch (e) {
          setStatus('error');
          setError(e instanceof Error ? e.message : 'Sync failed.');
        }
      }, 1200);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, values);

  // Save each generated plan to history.
  useEffect(() => {
    if (!user || !hydrated.current || !planToSave) return;
    cloud.put('plans', { ...planToSave, savedAt: new Date().toISOString() }, planToSave.id).catch(() => {});
  }, [user, planToSave]);

  const signedIn = useCallback(
    async (u: CloudUser) => {
      setUser(u);
      await hydrate();
    },
    [hydrate]
  );

  const signOut = useCallback(async () => {
    await cloud.logout().catch(() => {});
    hydrated.current = false;
    setUser(null);
    setStatus('local');
  }, []);

  return { user, status, error, checking, signedIn, signOut };
}
