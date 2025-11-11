'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  api,
  type ApplicationDetail,
  type ApprovedResume,
  type ArtifactName,
} from '@/lib/api';
import DiffView from '@/components/DiffView';

const ARTIFACT_LABELS: Record<ArtifactName, string> = {
  analysis: 'JD analysis',
  resume: 'Resume',
  cover_letter: 'Cover letter',
  upwork_proposal: 'Upwork proposal',
  linkedin_note: 'LinkedIn note',
  interview_prep: 'Interview prep',
};

export default function ApplicationDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const id = Number(params.id);

  const [app, setApp] = useState<ApplicationDetail | null>(null);
  const [baseline, setBaseline] = useState<ApprovedResume | null>(null);
  const [resumeMd, setResumeMd] = useState<string>('');
  const [coverMd, setCoverMd] = useState<string>('');
  const [proposalMd, setProposalMd] = useState<string>('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const reload = async () => {
    const a = await api.getApplication(id);
    setApp(a);
    const fetchMd = async (path?: string) =>
      path ? fetch('/storage/' + path).then((r) => r.text()) : '';
    setResumeMd(await fetchMd(a.artifacts_state.resume?.md_path));
    setCoverMd(await fetchMd(a.artifacts_state.cover_letter?.md_path));
    setProposalMd(await fetchMd(a.artifacts_state.upwork_proposal?.md_path));
    try {
      setBaseline(await api.getApproved(a.region));
    } catch {
      setBaseline(null);
    }
  };

  useEffect(() => {
    reload().catch((e) => setErr(e.message));
  }, [id]);

  const regen = async (artifact: ArtifactName) => {
    setBusy(artifact);
    try {
      await api.regenerateArtifact(id, artifact);
      await api.render(id);
      await reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };

  const approveBaseline = async () => {
    if (!app || !resumeMd) return;
    setBusy('approve');
    try {
      await api.upsertApproved(app.region, resumeMd);
      await reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };

  if (err) return <div className="text-[var(--danger)]">{err}</div>;
  if (!app) return <div className="text-[var(--text-muted)]">Loading…</div>;

  const resumeMode = app.artifacts_state.resume?.mode;
  const isUpdate = resumeMode === 'update' && baseline;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <Link
            href="/applications"
            className="text-xs text-[var(--text-muted)] hover:text-[var(--primary)]"
          >
            ← All applications
          </Link>
          <h1 className="h1 mt-1">
            {app.role || 'Untitled role'}
            {app.company && (
              <span className="text-[var(--text-muted)] font-normal"> · {app.company}</span>
            )}
          </h1>
          <div className="flex gap-2 mt-2.5">
            <span className="badge-indigo">{app.region}</span>
            <span className="badge-gray">{app.source_type}</span>
            <span className="badge-amber">{app.status}</span>
            <span className="text-xs text-[var(--text-muted)] self-center ml-1">
              created {new Date(app.created_at).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Quick download bar */}
      {(app.artifacts_state.resume?.docx_path ||
        app.artifacts_state.cover_letter?.docx_path) && (
        <section className="card p-4 bg-gradient-to-br from-indigo-50 via-white to-purple-50 border-indigo-100">
          <div className="text-xs uppercase tracking-widest text-[var(--text-muted)] font-semibold mb-2">
            ⬇ Quick downloads
          </div>
          <div className="flex flex-wrap gap-2">
            {app.artifacts_state.resume?.docx_path && (
              <a
                className="btn btn-primary btn-sm"
                href={'/storage/' + app.artifacts_state.resume.docx_path}
              >
                Resume · DOCX
              </a>
            )}
            {app.artifacts_state.resume?.pdf_path && (
              <a
                className="btn btn-secondary btn-sm"
                href={'/storage/' + app.artifacts_state.resume.pdf_path}
              >
                Resume · PDF
              </a>
            )}
            {app.artifacts_state.cover_letter?.docx_path && (
              <a
                className="btn btn-primary btn-sm"
                href={'/storage/' + app.artifacts_state.cover_letter.docx_path}
              >
                Cover letter · DOCX
              </a>
            )}
            {app.artifacts_state.cover_letter?.pdf_path && (
              <a
                className="btn btn-secondary btn-sm"
                href={'/storage/' + app.artifacts_state.cover_letter.pdf_path}
              >
                Cover letter · PDF
              </a>
            )}
          </div>
        </section>
      )}

      <details className="card">
        <summary className="cursor-pointer text-sm font-medium">View original JD</summary>
        <pre className="md-preview mt-3">{app.jd_text}</pre>
      </details>

      {/* Resume */}
      {resumeMd && (
        <section className="card p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="h2">Resume</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Region: <b>{app.region}</b> · Mode:{' '}
                <span
                  className={
                    resumeMode === 'update' ? 'badge-indigo' : 'badge-blue'
                  }
                >
                  {resumeMode === 'update' ? 'targeted update' : 'first pass'}
                </span>
              </p>
            </div>
            <div className="flex gap-2 flex-wrap justify-end">
              <button
                className="btn btn-secondary btn-sm"
                disabled={busy === 'resume'}
                onClick={() => regen('resume')}
              >
                {busy === 'resume' ? 'Regenerating…' : '↻ Regenerate'}
              </button>
              <button
                className="btn btn-primary btn-sm"
                disabled={busy === 'approve'}
                onClick={approveBaseline}
              >
                {busy === 'approve' ? 'Saving…' : '✓ Approve as baseline'}
              </button>
            </div>
          </div>

          {isUpdate ? (
            <>
              <div className="text-xs text-[var(--text-muted)]">
                Diff against your approved baseline for region <b>{app.region}</b>:
              </div>
              <DiffView before={baseline!.content_md} after={resumeMd} />
            </>
          ) : (
            <pre className="md-preview">{resumeMd}</pre>
          )}
        </section>
      )}

      {/* Cover letter */}
      {coverMd && (
        <section className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="h2">Cover letter</h2>
            <button
              className="btn btn-secondary btn-sm"
              disabled={busy === 'cover_letter'}
              onClick={() => regen('cover_letter')}
            >
              {busy === 'cover_letter' ? 'Regenerating…' : '↻ Regenerate'}
            </button>
          </div>
          <pre className="md-preview">{coverMd}</pre>
        </section>
      )}

      {/* Upwork proposal */}
      {proposalMd && (
        <section className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="h2">Upwork proposal</h2>
            <button
              className="btn btn-secondary btn-sm"
              disabled={busy === 'upwork_proposal'}
              onClick={() => regen('upwork_proposal')}
            >
              {busy === 'upwork_proposal' ? 'Regenerating…' : '↻ Regenerate'}
            </button>
          </div>
          <pre className="md-preview">{proposalMd}</pre>
        </section>
      )}

      {/* All artifacts status */}
      <section className="card p-5">
        <h2 className="h2 mb-3">All artifacts</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Artifact</th>
              <th>Status</th>
              <th>Reason / Mode</th>
            </tr>
          </thead>
          <tbody>
            {app.artifacts_requested.map((a) => {
              const s = app.artifacts_state[a] || {};
              const status = s.status || 'pending';
              const cls =
                status === 'done'
                  ? 'badge-green'
                  : status === 'error'
                    ? 'badge-red'
                    : status === 'generating'
                      ? 'badge-amber'
                      : status === 'skipped'
                        ? 'badge-gray'
                        : 'badge-blue';
              return (
                <tr key={a}>
                  <td>{ARTIFACT_LABELS[a]}</td>
                  <td>
                    <span className={cls}>{status}</span>
                  </td>
                  <td className="text-[var(--text-muted)]">
                    {s.mode || s.reason || ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
