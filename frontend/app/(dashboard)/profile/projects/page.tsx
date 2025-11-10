'use client';

import { useEffect, useState } from 'react';
import { api, type Project } from '@/lib/api';

const empty: Omit<Project, 'id'> = {
  title: '',
  role: '',
  stack: [],
  problem: '',
  actions: '',
  outcome: '',
  metrics: '',
  url: '',
  tags: [],
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [draft, setDraft] = useState({ ...empty });
  const [stackStr, setStackStr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const reload = () =>
    api
      .listProjects()
      .then(setProjects)
      .catch((e) => setErr(e.message));
  useEffect(() => {
    reload();
  }, []);

  const submit = async () => {
    if (!draft.title.trim()) return;
    setBusy(true);
    try {
      await api.createProject({
        ...draft,
        stack: stackStr
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setDraft({ ...empty });
      setStackStr('');
      await reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    await api.deleteProject(id);
    await reload();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Projects</h1>
      <p className="text-sm text-ink-500">
        Source material for tailoring. Every real project should be here — problem, actions,
        outcome, metrics.
      </p>

      <section className="card space-y-2">
        <div className="section-title">Add a project</div>
        <div className="grid grid-cols-2 gap-2">
          <input
            className="input"
            placeholder="Title *"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
          <input
            className="input"
            placeholder="Your role"
            value={draft.role || ''}
            onChange={(e) => setDraft({ ...draft, role: e.target.value })}
          />
          <input
            className="input col-span-2"
            placeholder="Stack (comma-separated, e.g. Python, FastAPI, Postgres)"
            value={stackStr}
            onChange={(e) => setStackStr(e.target.value)}
          />
          <textarea
            className="input col-span-2"
            placeholder="Problem — what business problem did this solve?"
            value={draft.problem || ''}
            onChange={(e) => setDraft({ ...draft, problem: e.target.value })}
          />
          <textarea
            className="input col-span-2"
            placeholder="Actions — what did you specifically do?"
            value={draft.actions || ''}
            onChange={(e) => setDraft({ ...draft, actions: e.target.value })}
          />
          <textarea
            className="input col-span-2"
            placeholder="Outcome — what happened after?"
            value={draft.outcome || ''}
            onChange={(e) => setDraft({ ...draft, outcome: e.target.value })}
          />
          <input
            className="input"
            placeholder="Metrics (e.g. cut latency 40%)"
            value={draft.metrics || ''}
            onChange={(e) => setDraft({ ...draft, metrics: e.target.value })}
          />
          <input
            className="input"
            placeholder="URL"
            value={draft.url || ''}
            onChange={(e) => setDraft({ ...draft, url: e.target.value })}
          />
        </div>
        <button className="btn-primary" disabled={busy} onClick={submit}>
          + Add project
        </button>
      </section>

      <section className="space-y-2">
        {projects.map((p) => (
          <div key={p.id} className="card">
            <div className="flex justify-between items-start">
              <div>
                <div className="font-medium">
                  {p.title}
                  {p.role ? <span className="text-ink-500"> — {p.role}</span> : null}
                </div>
                {p.stack.length > 0 && (
                  <div className="text-xs text-ink-500 mt-1">{p.stack.join(' · ')}</div>
                )}
              </div>
              <button className="btn-danger" onClick={() => remove(p.id)}>
                Delete
              </button>
            </div>
            {p.problem && (
              <div className="mt-2 text-sm">
                <b>Problem:</b> {p.problem}
              </div>
            )}
            {p.actions && (
              <div className="mt-1 text-sm">
                <b>Actions:</b> {p.actions}
              </div>
            )}
            {p.outcome && (
              <div className="mt-1 text-sm">
                <b>Outcome:</b> {p.outcome}
              </div>
            )}
            {p.metrics && (
              <div className="mt-1 text-sm">
                <b>Metrics:</b> {p.metrics}
              </div>
            )}
          </div>
        ))}
        {projects.length === 0 && <div className="text-ink-500 text-sm">No projects yet.</div>}
      </section>

      {err && <div className="text-red-600 text-sm">{err}</div>}
    </div>
  );
}
