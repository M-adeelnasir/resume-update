'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type OnboardingStatus } from '@/lib/api';

export default function OverviewPage() {
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [pipeline, setPipeline] = useState<any>(null);
  const [connects, setConnects] = useState<any>(null);
  const [earnings, setEarnings] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.onboardingStatus(),
      api.pipelineSummary(),
      api.connectsSummary(),
      api.earningsSummary(),
    ])
      .then(([s, p, c, e]) => {
        setStatus(s);
        setPipeline(p);
        setConnects(c);
        setEarnings(e);
      })
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="text-[var(--danger)]">{err}</div>;
  if (!status || !pipeline) return <div className="text-[var(--text-muted)]">Loading…</div>;

  if (!status.is_ready) return <OnboardingNudge status={status} />;

  return (
    <div className="space-y-7">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="h1">Overview</h1>
          <p className="lead mt-1">
            Pipeline, Upwork connects, and earnings at a glance.
          </p>
        </div>
        <Link href="/applications/new" className="btn btn-primary btn-lg">
          + New application
        </Link>
      </div>

      <section>
        <SectionTitle>Pipeline</SectionTitle>
        <div className="grid grid-cols-3 gap-4">
          <Stat label="Applications · total" value={pipeline.applications_total} />
          <Stat label="Last 7 days" value={pipeline.applications_7d} accent="indigo" />
          <Stat label="Last 30 days" value={pipeline.applications_30d} />
        </div>
      </section>

      <section>
        <SectionTitle>Upwork connects</SectionTitle>
        <div className="grid grid-cols-3 gap-4">
          <Stat label="Balance" value={connects.balance} accent="green" />
          <Stat label="Spent (30d)" value={connects.spent_30d} accent="amber" />
          <Stat label="Cost (30d)" value={`$${connects.cost_30d_usd.toFixed(2)}`} />
        </div>
      </section>

      <section>
        <SectionTitle>Earnings (last 30 days)</SectionTitle>
        <div className="card">
          {Object.keys(earnings.total_30d_by_currency).length === 0 ? (
            <div className="text-sm text-[var(--text-muted)]">
              No earnings logged yet. Use the <Link href="/tracker/earnings" className="text-[var(--primary)] hover:underline">earnings tracker</Link>.
            </div>
          ) : (
            <div className="flex gap-6 flex-wrap">
              {Object.entries(earnings.total_30d_by_currency).map(([c, a]: any) => (
                <div key={c}>
                  <div className="text-xs text-[var(--text-muted)] font-medium uppercase tracking-wider">
                    {c}
                  </div>
                  <div className="text-2xl font-semibold tabular-nums">{a.toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {Object.keys(pipeline.by_status).length > 0 && (
        <section>
          <SectionTitle>Status breakdown</SectionTitle>
          <div className="card">
            <div className="flex flex-wrap gap-2">
              {Object.entries(pipeline.by_status).map(([k, v]: any) => (
                <span key={k} className="badge-gray">
                  {k}: <b className="ml-0.5">{v}</b>
                </span>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs uppercase tracking-widest font-semibold text-[var(--text-muted)] mb-2">
      {children}
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: any;
  accent?: 'indigo' | 'green' | 'amber';
}) {
  const accentStyles: Record<string, React.CSSProperties> = {
    indigo: { color: 'var(--primary)' },
    green: { color: 'var(--success)' },
    amber: { color: 'var(--warning)' },
  };
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={accent ? accentStyles[accent] : undefined}>
        {value}
      </div>
    </div>
  );
}

function OnboardingNudge({ status }: { status: OnboardingStatus }) {
  const checks: { label: string; done: boolean }[] = [
    { label: 'Master resume', done: status.has_master_resume },
    { label: 'Personal info', done: status.has_personal_info },
    { label: 'At least 1 project', done: status.projects_count >= 1 },
    { label: 'Past Upwork proposals', done: status.past_proposals_count >= 1 },
    { label: 'Certificates', done: status.certificates_count >= 1 },
  ];

  const labels: Record<string, string> = {
    master_resume: 'Paste your current resume',
    personal: 'Add personal info',
    projects: 'Add a project',
    past_proposals: 'Add a past proposal',
    certificates: 'Add a certificate',
    done: 'Start your first application',
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="h1">Welcome 👋</h1>
        <p className="lead mt-1.5 max-w-xl">
          Before you can tailor a resume for a specific JD, we need to capture your source
          material. It takes about 10 minutes and you only do it once.
        </p>
      </div>

      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="h2">Setup checklist</h2>
          <Link href="/onboarding" className="btn btn-primary">
            {labels[status.next_step]} →
          </Link>
        </div>
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2.5 text-sm">
              <span
                className={
                  c.done
                    ? 'inline-flex w-5 h-5 rounded-full bg-[var(--success)] text-white items-center justify-center text-xs'
                    : 'inline-flex w-5 h-5 rounded-full border-2 border-[var(--border-strong)]'
                }
              >
                {c.done ? '✓' : ''}
              </span>
              <span className={c.done ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'}>
                {c.label}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card p-6 bg-gradient-to-br from-indigo-50 to-purple-50 border-indigo-100">
        <h2 className="h2 mb-2">How it works once set up</h2>
        <ol className="space-y-1.5 text-sm list-decimal list-inside text-[var(--text)]">
          <li>Paste a JD on the <b>New application</b> page</li>
          <li>Pick which artifacts to generate (resume / cover letter / Upwork proposal / …)</li>
          <li>Pick the region (Generic ATS / UAE / Europass)</li>
          <li>Click Generate → get a polished DOCX + PDF in seconds</li>
          <li>First time per region you approve a baseline; later JDs produce a targeted update</li>
        </ol>
      </div>
    </div>
  );
}
