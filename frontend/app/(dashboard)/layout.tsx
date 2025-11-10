'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

type Item =
  | { type: 'item'; href: string; label: string; icon: ReactNode }
  | { type: 'group'; label: string };

const I = {
  home: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5 12 3l9 6.5V21a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V9.5Z" /></svg>
  ),
  rocket: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 16.5c-1.5 1-2 5-2 5s4-.5 5-2c.6-.8.6-2 0-3a2.1 2.1 0 0 0-3 0Z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.9 12.9 0 0 1 22 2c0 2.7-.4 7.5-3 10a22 22 0 0 1-4 2Z"/><path d="M9 12H4s.5-3 2-4c1.7-1.1 5 0 5 0"/><path d="M12 15v5s3-.5 4-2c1.1-1.7 0-5 0-5"/></svg>
  ),
  list: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>
  ),
  file: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2Z"/><polyline points="14 2 14 8 20 8"/></svg>
  ),
  folder: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>
  ),
  mail: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
  ),
  award: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
  ),
  coin: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5C9 8.12 10.34 7 12 7s3 1.12 3 2.5-1.34 2.5-3 2.5-3 1.12-3 2.5S10.34 17 12 17s3-1.12 3-2.5"/></svg>
  ),
  chart: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
  ),
};

const nav: Item[] = [
  { type: 'item', href: '/', label: 'Overview', icon: I.home },
  { type: 'item', href: '/onboarding', label: 'Onboarding', icon: I.rocket },
  { type: 'group', label: 'Applications' },
  { type: 'item', href: '/applications', label: 'All applications', icon: I.list },
  { type: 'item', href: '/applications/new', label: 'New application', icon: I.plus },
  { type: 'group', label: 'Profile' },
  { type: 'item', href: '/profile/resume', label: 'Resume', icon: I.file },
  { type: 'item', href: '/profile/projects', label: 'Projects', icon: I.folder },
  { type: 'item', href: '/profile/proposals', label: 'Past proposals', icon: I.mail },
  { type: 'item', href: '/profile/certificates', label: 'Certificates', icon: I.award },
  { type: 'group', label: 'Tracker' },
  { type: 'item', href: '/tracker/connects', label: 'Upwork connects', icon: I.coin },
  { type: 'item', href: '/tracker/earnings', label: 'Earnings', icon: I.chart },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex">
      <aside className="sidebar w-64 px-4 py-6 flex-shrink-0 sticky top-0 h-screen overflow-y-auto">
        <div className="px-2 mb-7">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm"
              style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)' }}
            >
              JO
            </div>
            <div>
              <div className="text-sm font-semibold leading-tight">Job & Freelance OS</div>
              <div className="text-[11px] text-[var(--text-subtle)] leading-tight">
                Phase 1 · single-user
              </div>
            </div>
          </div>
        </div>

        <nav className="space-y-0.5">
          {nav.map((item, i) => {
            if (item.type === 'group') {
              return (
                <div key={i} className="nav-group">
                  {item.label}
                </div>
              );
            }
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={i}
                href={item.href}
                className={`nav-item ${active ? 'active' : ''}`}
              >
                <span className="flex-shrink-0">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-6 px-2 text-[11px] text-[var(--text-subtle)]">
          API: http://localhost:8000/docs
        </div>
      </aside>

      <main className="flex-1 px-10 py-8 max-w-6xl">{children}</main>
    </div>
  );
}
