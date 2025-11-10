'use client';

import { useEffect, useState } from 'react';
import { api, type PastProposal } from '@/lib/api';

export default function ProposalsPage() {
  const [items, setItems] = useState<PastProposal[]>([]);
  const [title, setTitle] = useState('');
  const [origJd, setOrigJd] = useState('');
  const [text, setText] = useState('');
  const [outcome, setOutcome] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const reload = () =>
    api
      .listProposals()
      .then(setItems)
      .catch((e) => setErr(e.message));
  useEffect(() => {
    reload();
  }, []);

  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await api.createProposal({
        title: title || null,
        original_jd: origJd || null,
        proposal_text: text,
        outcome: outcome || null,
      });
      setTitle('');
      setOrigJd('');
      setText('');
      setOutcome('');
      await reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Past proposals</h1>
      <p className="text-sm text-ink-500">
        Add the actual proposals you've sent in the past. The system uses them as style examples
        when writing new Upwork proposals — your generated proposals will mirror your tone, length,
        and opening pattern.
      </p>

      <section className="card space-y-2">
        <div className="section-title">Add a past proposal</div>
        <input
          className="input"
          placeholder="Title (e.g. SaaS dashboard for Acme)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          className="input min-h-[120px] font-mono text-xs"
          placeholder="Original job posting (optional)"
          value={origJd}
          onChange={(e) => setOrigJd(e.target.value)}
        />
        <textarea
          className="input min-h-[200px] font-mono text-sm"
          placeholder="Your proposal text * (the message you sent)"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <select className="input" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          <option value="">Outcome (optional)</option>
          <option value="won">Won</option>
          <option value="lost">Lost</option>
          <option value="no-response">No response</option>
        </select>
        <button className="btn-primary" disabled={busy} onClick={submit}>
          + Save proposal
        </button>
      </section>

      <section className="space-y-2">
        {items.map((p) => (
          <div key={p.id} className="card">
            <div className="flex justify-between">
              <div>
                <div className="font-medium">{p.title || 'Untitled proposal'}</div>
                {p.outcome && <div className="text-xs text-ink-500">Outcome: {p.outcome}</div>}
              </div>
              <button className="btn-danger" onClick={async () => {
                await api.deleteProposal(p.id);
                await reload();
              }}>
                Delete
              </button>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-ink-500">View text</summary>
              <pre className="text-xs whitespace-pre-wrap mt-2">{p.proposal_text}</pre>
            </details>
          </div>
        ))}
        {items.length === 0 && <div className="text-ink-500 text-sm">No proposals yet.</div>}
      </section>

      {err && <div className="text-red-600 text-sm">{err}</div>}
    </div>
  );
}
