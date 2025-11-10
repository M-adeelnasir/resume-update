'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type ApprovedResume, type Profile, type Region } from '@/lib/api';

const REGION_LABELS: Record<Region, { name: string; description: string }> = {
  generic: {
    name: 'Generic / International',
    description: '1–2 page ATS resume. No photo. For Upwork, US/UK/CA, remote-global.',
  },
  uae: {
    name: 'UAE / Gulf',
    description: 'Photo, nationality, visa status, DOB — Gulf hiring standard.',
  },
  europass: {
    name: 'Europass (EU)',
    description: 'Standardized EU CV. CEFR language levels, EU section order.',
  },
};

export default function ProfileResumePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [approved, setApproved] = useState<ApprovedResume[]>([]);
  const [pasted, setPasted] = useState('');
  const [parseAi, setParseAi] = useState(true);
  const [edit, setEdit] = useState(false);
  const [editText, setEditText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const reload = async () => {
    const [p, a] = await Promise.all([api.getProfile(), api.listApproved()]);
    setProfile(p);
    setApproved(a);
    setEditText(p.master_resume_md || '');
  };

  useEffect(() => {
    reload().catch((e) => setErr(e.message));
  }, []);

  const importResume = async () => {
    if (!pasted.trim()) return;
    setBusy('import');
    try {
      await api.importMasterResume(pasted, parseAi);
      setPasted('');
      await reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy('save');
    try {
      await api.updateMasterResume(editText);
      setEdit(false);
      await reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };

  if (err) return <div className="text-[var(--danger)]">{err}</div>;
  if (!profile) return <div className="text-[var(--text-muted)]">Loading…</div>;

  const hasMaster = !!profile.master_resume_md;

  return (
    <div className="space-y-7">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="h1">Resume</h1>
          <p className="lead mt-1">
            Your master resume + the approved regional baselines that get updated per JD.
          </p>
        </div>
        {hasMaster && (
          <Link href="/applications/new" className="btn btn-primary btn-lg">
            ✨ Tailor for a JD →
          </Link>
        )}
      </div>

      {/* MASTER */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="h2">Master resume</h2>
            <p className="lead">The canonical source every tailored resume pulls from.</p>
          </div>
          {hasMaster && (
            <span className="badge-green">
              <span className="dot bg-current opacity-70" /> Captured
            </span>
          )}
        </div>

        {!hasMaster ? (
          <>
            <textarea
              className="textarea min-h-[320px]"
              placeholder="Paste your current resume text here…"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
            />
            <label className="flex items-center gap-2 text-sm select-none">
              <input
                type="checkbox"
                checked={parseAi}
                onChange={(e) => setParseAi(e.target.checked)}
              />
              <span>
                Let AI clean & structure it{' '}
                <span className="text-[var(--text-muted)]">(recommended)</span>
              </span>
            </label>
            <div className="flex gap-2">
              <button
                className="btn btn-primary btn-lg"
                disabled={pasted.trim().length < 80 || busy === 'import'}
                onClick={importResume}
              >
                {busy === 'import' ? 'Importing… (10–30s)' : 'Import master resume'}
              </button>
            </div>
          </>
        ) : edit ? (
          <>
            <textarea
              className="textarea min-h-[420px]"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
            />
            <div className="flex gap-2">
              <button className="btn btn-primary" disabled={busy === 'save'} onClick={save}>
                {busy === 'save' ? 'Saving…' : 'Save changes'}
              </button>
              <button className="btn btn-secondary" onClick={() => setEdit(false)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <pre className="md-preview">{profile.master_resume_md}</pre>
            <button className="btn btn-secondary" onClick={() => setEdit(true)}>
              ✎ Edit master resume
            </button>
          </>
        )}
      </section>

      {/* APPROVED BASELINES */}
      <section>
        <div className="flex items-end justify-between mb-3">
          <div>
            <h2 className="h2">Approved regional baselines</h2>
            <p className="lead">
              The first time you tailor a resume for a region, you can approve the result as the
              baseline. Every later JD in that region produces a <b>targeted update</b> against
              this baseline — not a full regeneration.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {(['generic', 'uae', 'europass'] as Region[]).map((r) => {
            const found = approved.find((x) => x.region === r);
            const meta = REGION_LABELS[r];
            return (
              <div key={r} className="card">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <div className="font-medium">{meta.name}</div>
                      {found ? (
                        <span className="badge-green">v{found.version}</span>
                      ) : (
                        <span className="badge-gray">no baseline yet</span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-1">{meta.description}</p>
                  </div>
                </div>
                {found && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs text-[var(--primary)] hover:underline">
                      View baseline content
                    </summary>
                    <pre className="md-preview mt-2">{found.content_md}</pre>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
