import React, { useEffect, useRef, useState } from 'react';
import { X, Cloud, Loader2 } from 'lucide-react';
import { cloud, type CloudUser } from '../utils/cloud';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: CloudUser) => void | Promise<void>;
}

export const AuthModal: React.FC<Props> = ({ open, onClose, onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, mode, onClose]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { user } =
        mode === 'login'
          ? await cloud.login(email, password)
          : await cloud.register(email, password, name);
      await onSuccess(user);
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const input =
    'w-full rounded-xl border-2 border-[#D9C7AE] bg-white px-3 py-2.5 text-sm focus:outline-none focus:border-[#1A8885] focus:ring-2 focus:ring-[#1A8885]/30';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1C30]/70"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="ceramic-panel w-full max-w-md rounded-2xl p-6"
      >
        <div className="flex items-start justify-between gap-4 mb-1">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[#1A8885]" />
            <h2 id="auth-title" className="font-display text-xl font-extrabold">
              {mode === 'login' ? 'Sign in to your war camp' : 'Create your war camp'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded-lg hover:bg-[#EFE3D0]">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-[#59473A] mb-4">
          Sync your village, library and saved plans across devices. Without an account, everything stays in this browser.
        </p>

        <form onSubmit={submit} className="space-y-3">
          {mode === 'register' && (
            <label className="block text-sm font-semibold">
              Display name
              <input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
            </label>
          )}
          <label className="block text-sm font-semibold">
            Email
            <input ref={first} className={`${input} mt-1`} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <label className="block text-sm font-semibold">
            Password
            <input
              className={`${input} mt-1`}
              type="password"
              required
              minLength={mode === 'register' ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            {mode === 'register' && <span className="text-xs font-normal text-[#59473A]">At least 8 characters.</span>}
          </label>

          {error && (
            <p role="alert" className="text-sm font-semibold text-[#9D3B27] bg-[#B4452E]/10 border border-[#C8553D]/40 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="canyon-btn w-full px-4 py-3 rounded-xl bg-[#157370] hover:bg-[#0F5F5C] disabled:opacity-60 text-white font-display font-bold flex items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          className="mt-4 text-sm font-semibold text-[#9D3B27] hover:underline"
        >
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        </button>
      </div>
    </div>
  );
};
