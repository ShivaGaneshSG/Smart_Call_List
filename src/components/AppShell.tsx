'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode } from 'react';

interface AppShellProps {
  queueCount?: number;
  rightActions?: ReactNode;
  children: ReactNode;
}

export default function AppShell({ queueCount, rightActions, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-md">
            <span className="h-7 w-7 rounded-lg bg-[var(--primary)] text-white flex items-center justify-center text-xs font-bold shadow-xs">
              SC
            </span>
            <span className="font-semibold text-sm sm:text-base tracking-tight text-[var(--text-primary)]">
              Smart Call List
            </span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1">
            <Link
              href="/"
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                pathname === '/'
                  ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              Call List
              {typeof queueCount === 'number' && (
                <span className="ml-1.5 rounded-full bg-white/80 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)] border border-indigo-200/70">
                  {queueCount}
                </span>
              )}
            </Link>
            <Link
              href="/analytics"
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                pathname.startsWith('/analytics')
                  ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              Analytics
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {rightActions}
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  );
}
