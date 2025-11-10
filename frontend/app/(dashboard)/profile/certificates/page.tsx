'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, type Profile } from '@/lib/api';

type Cert = { name: string; issuer?: string; year?: string; url?: string };

export default function CertificatesPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState<Cert>({ name: '', issuer: '', year: '', url: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const reload = () => api.getProfile().then(setProfile).catch((e) => setErr(e.message));
  useEffect(() => {
    reload();
  }, []);

  const certs: Cert[] = useMemo(
    () =>
      Array.isArray(profile?.personal?.certifications)
        ? profile!.personal.certifications
        : [],
    [profile],
  );

  const save = async (next: Cert[]) => {
    setBusy(true);
    try {
      await api.updatePersonal({ ...(profile?.personal || {}), certifications: next });
      await reload();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!draft.name.trim()) return;
    await save([...certs, draft]);
    setDraft({ name: '', issuer: '', year: '', url: '' });
  };
  const remove = (i: number) => save(certs.filter((_, idx) => idx !== i));

  if (!profile) return <div className="text-[var(--text-muted)]">Loading…</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Certificates</h1>
        <p className="lead mt-1">
          Professional certifications, courses, awards. They appear in the resume's
          <i> Certifications</i> section when relevant to the JD.
        </p>
      </div>

      <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 space-y-3">
        <div className="h3">+ Add a certificate</div>
        <div className="grid grid-cols-2 gap-3">
          <input
            className="input"
            placeholder="Certificate name * (e.g. AWS Solutions Architect)"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
          <input
            className="input"
            placeholder="Issuer (e.g. Amazon)"
            value={draft.issuer}
            onChange={(e) => setDraft({ ...draft, issuer: e.target.value })}
          />
          <input
            className="input"
            placeholder="Year"
            value={draft.year}
            onChange={(e) => setDraft({ ...draft, year: e.target.value })}
          />
          <input
            className="input"
            placeholder="URL / credential link"
            value={draft.url}
            onChange={(e) => setDraft({ ...draft, url: e.target.value })}
          />
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={add}>
          {busy ? 'Saving…' : 'Add certificate'}
        </button>
      </div>

      <div className="space-y-2">
        <div className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium">
          Saved certificates ({certs.length})
        </div>
        {certs.map((c, i) => (
          <div key={i} className="card flex items-center justify-between">
            <div>
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-[var(--text-muted)]">
                {[c.issuer, c.year].filter(Boolean).join(' · ')}
                {c.url && (
                  <>
                    {' · '}
                    <a
                      href={c.url}
                      target="_blank"
                      className="text-[var(--primary)] hover:underline"
                    >
                      link
                    </a>
                  </>
                )}
              </div>
            </div>
            <button className="btn btn-danger btn-sm" onClick={() => remove(i)}>
              Delete
            </button>
          </div>
        ))}
        {certs.length === 0 && (
          <div className="text-sm text-[var(--text-muted)]">None yet.</div>
        )}
      </div>

      {err && <div className="text-sm text-[var(--danger)]">{err}</div>}
    </div>
  );
}
