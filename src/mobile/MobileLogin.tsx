import React, { FormEvent, useState } from 'react';
import { Bookmark, ExternalLink, Github, Loader2, ShieldCheck } from 'lucide-react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { AuroraCanvas } from '@/components/layout/AuroraCanvas';
import { ThemeHandler } from '@/components/layout/ThemeHandler';

export function MobileLogin() {
  const loginWithToken = useBookmarkStore((state) => state.loginWithToken);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token.trim()) return;

    setError('');
    setIsConnecting(true);
    try {
      const result = await loginWithToken(token);
      if (result.success) {
        setToken('');
      } else {
        setError(result.error || 'Unable to connect to GitHub.');
      }
    } catch (loginError: unknown) {
      setError(loginError instanceof Error ? loginError.message : 'Unable to connect to GitHub.');
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <main className="mobile-login relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-10 text-slate-900 dark:text-slate-100">
      <AuroraCanvas />
      <ThemeHandler />
      <section className="relative z-10 w-full max-w-md rounded-3xl glass-card p-6 shadow-xl sm:p-8">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30">
            <Bookmark size={27} className="fill-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome to Nooka</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Your bookmarks, collections, tags, and rules — together on mobile.
          </p>
        </div>

        <div className="mb-5 flex gap-3 rounded-2xl border border-sky-500/20 bg-sky-500/5 p-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <ShieldCheck size={17} className="mt-0.5 shrink-0 text-sky-500" />
          <p>
            Use the same GitHub token as your Nooka extension to open its existing private{' '}
            <span className="font-semibold">Nooka-Bookmarks</span> Gist. The extension keeps its
            credentials separate, so connect once on this device.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label htmlFor="github-pat" className="block text-sm font-semibold">
            GitHub Personal Access Token
          </label>
          <input
            id="github-pat"
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Paste your token"
            className="glass-input w-full rounded-xl px-3.5 py-3 font-mono text-sm"
            required
          />

          {error && (
            <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isConnecting || !token.trim()}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-sky-500/25 transition-all hover:from-sky-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isConnecting ? <Loader2 size={17} className="animate-spin" /> : <Github size={17} />}
            {isConnecting ? 'Connecting to GitHub…' : 'Connect Nooka'}
          </button>
        </form>

        <a
          href="https://github.com/settings/tokens/new?scopes=gist,read:user&description=Nooka+Bookmark+Manager"
          target="_blank"
          rel="noreferrer"
          className="mt-5 inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
        >
          Create a token with gist access
          <ExternalLink size={12} />
        </a>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
          Your token is stored in this browser and sent directly to GitHub. Nooka has no intermediary
          server.
        </p>
      </section>
    </main>
  );
}
