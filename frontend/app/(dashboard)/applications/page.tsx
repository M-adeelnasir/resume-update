'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type Application } from '@/lib/api';

export default function ApplicationsListPage() {
  const [apps, setApps] = useState<Application[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.listApplications().then(setApps).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="text-red-600">{err}</div>;
  if (!apps) return <div>Loading…</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Applications</h1>
        <Link href="/applications/new" className="btn-primary">
          + New application
        </Link>
      </div>

      {apps.length === 0 ? (
        <div className="card text-ink-500 text-sm">
          No applications yet. Click <b>+ New application</b> to paste a JD.
        </div>
      ) : (
        <div className="space-y-2">
          {apps.map((a) => (
            <Link
              key={a.id}
              href={`/applications/${a.id}`}
              className="card block hover:border-accent-500 transition"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">
                    {a.role || 'Untitled role'} {a.company ? `· ${a.company}` : ''}
                  </div>
                  <div className="text-xs text-ink-500 mt-1">
                    {new Date(a.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex gap-2">
                  <span className="badge-blue">{a.region}</span>
                  <span className="badge-gray">{a.source_type}</span>
                  <span className="badge-amber">{a.status}</span>
                </div>
              </div>
              <div className="mt-2 flex gap-2 flex-wrap text-xs">
                {a.artifacts_requested.map((art) => {
                  const s = a.artifacts_state[art]?.status || 'pending';
                  const cls =
                    s === 'done'
                      ? 'badge-green'
                      : s === 'error'
                        ? 'badge-red'
                        : s === 'generating'
                          ? 'badge-amber'
                          : 'badge-gray';
                  return (
                    <span key={art} className={cls}>
                      {art}: {s}
                    </span>
                  );
                })}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
