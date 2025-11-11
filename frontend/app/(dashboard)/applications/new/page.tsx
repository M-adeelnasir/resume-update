'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  api,
  type ArtifactName,
  type OnboardingStatus,
  type Region,
  type SourceType,
} from '@/lib/api';

const DEFAULTS: Record<SourceType, ArtifactName[]> = {
  upwork: ['upwork_proposal', 'resume'],
  'remote-full-time': ['resume', 'cover_letter'],
  'remote-part-time': ['resume', 'cover_letter'],
  'direct-employer': ['resume', 'cover_letter', 'linkedin_note'],
  linkedin: ['linkedin_note', 'resume'],
  other: ['analysis'],
};

const ALL_ARTIFACTS: { name: ArtifactName; label: string; help: string; icon: string }[] = [
  { name: 'analysis', label: 'JD analysis', help: 'Keywords, requirements, red flags. Cheap and fast.', icon: '🔍' },
  { name: 'resume', label: 'Resume', help: 'First time per region: full first-pass. Otherwise: targeted update against your approved baseline.', icon: '📄' },
  { name: 'cover_letter', label: 'Cover letter', help: '~300-word letter tailored to the JD.', icon: '✉️' },
  { name: 'upwork_proposal', label: 'Upwork proposal', help: '120–220 words, mirroring your past-proposal voice.', icon: '💬' },
  { name: 'linkedin_note', label: 'LinkedIn note', help: 'Phase 3 — coming soon.', icon: '🔗' },
  { name: 'interview_prep', label: 'Interview prep', help: 'Phase 3 — coming soon.', icon: '🎤' },
];

const REGIONS: { value: Region; label: string; help: string }[] = [
  { value: 'generic', label: 'Generic / International', help: '1–2 page ATS-friendly. No photo. For Upwork, US/UK/CA, remote.' },
  { value: 'uae', label: 'UAE / Gulf', help: 'Includes photo, nationality, visa status — Gulf standard.' },
  { value: 'europass', label: 'Europass (EU)', help: 'EU-standard CV format. CEFR language levels.' },
];

const SOURCES: { value: SourceType; label: string }[] = [
  { value: 'upwork', label: 'Upwork' },
  { value: 'remote-full-time', label: 'Remote · full-time' },
  { value: 'remote-part-time', label: 'Remote · part-time' },
  { value: 'direct-employer', label: 'Direct employer' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'other', label: 'Other' },
];

export default function NewApplicationPage() {
  const router = useRouter();
  const [status, setStatus] = useState<OnboardingStatus | null>(null);

  const [jd, setJd] = useState('');
  const [jdUrl, setJdUrl] = useState('');
  const [region, setRegion] = useState<Region>('generic');
  const [sourceType, setSourceType] = useState<SourceType>('remote-full-time');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [artifacts, setArtifacts] = useState<ArtifactName[]>(DEFAULTS['remote-full-time']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.onboardingStatus().then(setStatus).catch((e) => setErr(e.message));
  }, []);

  const onSource = (s: SourceType) => {
    setSourceType(s);
    setArtifacts(DEFAULTS[s]);
  };
  const toggle = (a: ArtifactName) =>
    setArtifacts((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]));

  const canSubmit = useMemo(
    () => jd.trim().length > 50 && artifacts.length > 0 && !busy,
    [jd, artifacts, busy],
  );

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const created = await api.createApplication({
        jd_text: jd,
        jd_url: jdUrl || null,
        company: company || null,
        role: role || null,
        region,
        source_type: sourceType,
        artifacts,
      });
      await api.generate(created.id, artifacts);
      await api.render(created.id);
      router.push(`/applications/${created.id}`);
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };

  if (status && !status.is_ready) {
    return (
      <div className="space-y-4">
        <h1 className="h1">Almost there</h1>
        <p className="lead">
          We need your master resume and at least one project before we can tailor anything.
        </p>
        <Link href="/onboarding" className="btn btn-primary btn-lg">
          → Finish onboarding ({status.next_step})
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">New application</h1>
        <p className="lead mt-1">
          Paste the JD, pick the region and source type, then choose which artifacts to generate.
        </p>
      </div>

      {/* JD input */}
      <section className="card p-5 space-y-4">
        <div>
          <label className="label">Job description</label>
          <textarea
            className="textarea min-h-[260px]"
            placeholder="Paste the full JD text here…"
            value={jd}
            onChange={(e) => setJd(e.target.value)}
          />
          <p className="help">
            {jd.trim().length} chars · {jd.trim().split(/\s+/).filter(Boolean).length} words
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Source type</label>
            <select
              className="select"
              value={sourceType}
              onChange={(e) => onSource(e.target.value as SourceType)}
            >
              {SOURCES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            <p className="help">Changes the default artifacts below.</p>
          </div>

          <div>
            <label className="label">Region (resume format)</label>
            <select
              className="select"
              value={region}
              onChange={(e) => setRegion(e.target.value as Region)}
            >
              {REGIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
            <p className="help">
              {REGIONS.find((r) => r.value === region)?.help}
            </p>
          </div>

          <div>
            <label className="label">Company (optional · auto-detected)</label>
            <input className="input" value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div>
            <label className="label">Role (optional · auto-detected)</label>
            <input className="input" value={role} onChange={(e) => setRole(e.target.value)} />
          </div>
          <div className="col-span-2">
            <label className="label">JD URL (optional)</label>
            <input
              className="input"
              placeholder="https://…"
              value={jdUrl}
              onChange={(e) => setJdUrl(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Artifact picker */}
      <section className="card p-5">
        <div className="flex items-baseline justify-between mb-3">
          <div>
            <h2 className="h2">What should we generate?</h2>
            <p className="lead">
              Defaults set by source type. Pick any subset.
            </p>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setArtifacts(DEFAULTS[sourceType])}
          >
            Reset to defaults
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {ALL_ARTIFACTS.map((a) => {
            const checked = artifacts.includes(a.name);
            return (
              <button
                key={a.name}
                onClick={() => toggle(a.name)}
                className={
                  'text-left rounded-xl border-2 p-3.5 transition-all flex gap-3 ' +
                  (checked
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]')
                }
              >
                <div className="text-2xl">{a.icon}</div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{a.label}</span>
                    {checked && (
                      <span className="badge-indigo text-[10px] px-1.5 py-0">selected</span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">{a.help}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {err && <div className="card border-[var(--danger)] text-sm text-[var(--danger)]">{err}</div>}

      <div className="flex items-center gap-3 sticky bottom-4">
        <button
          className="btn btn-primary btn-lg"
          disabled={!canSubmit}
          onClick={submit}
        >
          {busy ? 'Generating… (20–60s)' : '✨ Generate application packet'}
        </button>
        {busy && (
          <span className="text-xs text-[var(--text-muted)]">
            Calling OpenAI · this can take up to a minute · don't close the tab
          </span>
        )}
      </div>
    </div>
  );
}
