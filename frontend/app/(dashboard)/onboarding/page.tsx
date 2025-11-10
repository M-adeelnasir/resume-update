'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  api,
  type OnboardingStatus,
  type PastProposal,
  type Profile,
  type Project,
} from '@/lib/api';

type StepKey = 'master_resume' | 'personal' | 'projects' | 'past_proposals' | 'certificates';

const STEPS: { key: StepKey; title: string; subtitle: string }[] = [
  { key: 'master_resume', title: 'Master resume', subtitle: 'Paste your current resume' },
  { key: 'personal', title: 'Personal info', subtitle: 'For UAE / Europass templates' },
  { key: 'projects', title: 'Projects', subtitle: 'Real work you can talk about' },
  { key: 'past_proposals', title: 'Past proposals', subtitle: 'Voice corpus for Upwork' },
  { key: 'certificates', title: 'Certificates', subtitle: 'Awards, courses, credentials' },
];

export default function OnboardingPage() {
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [proposals, setProposals] = useState<PastProposal[]>([]);
  const [step, setStep] = useState<StepKey>('master_resume');
  const [err, setErr] = useState<string | null>(null);

  const reload = async () => {
    const [s, p, pr, pp] = await Promise.all([
      api.onboardingStatus(),
      api.getProfile(),
      api.listProjects(),
      api.listProposals(),
    ]);
    setStatus(s);
    setProfile(p);
    setProjects(pr);
    setProposals(pp);
    if (!s.has_master_resume) setStep('master_resume');
  };

  useEffect(() => {
    reload().catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="text-red-600">{err}</div>;
  if (!status || !profile) return <Loading />;

  const stepDone: Record<StepKey, boolean> = {
    master_resume: status.has_master_resume,
    personal: status.has_personal_info,
    projects: status.projects_count >= 1,
    past_proposals: status.past_proposals_count >= 1,
    certificates: status.certificates_count >= 1,
  };

  return (
    <div className="space-y-7">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="h1">Welcome — let's set you up</h1>
          <p className="lead mt-1.5 max-w-xl">
            Before tailoring resumes for a JD, we need your source material. Everything stays
            on this machine — we use it to make every generated artifact sound like you.
          </p>
        </div>
        {status.is_ready && (
          <Link href="/applications/new" className="btn btn-primary btn-lg">
            ✨ Start your first application →
          </Link>
        )}
      </div>

      <Stepper current={step} done={stepDone} onSelect={setStep} />

      <div className="card p-6">
        {step === 'master_resume' && (
          <MasterResumeStep profile={profile} onSaved={reload} />
        )}
        {step === 'personal' && <PersonalStep profile={profile} onSaved={reload} />}
        {step === 'projects' && (
          <ProjectsStep projects={projects} onChange={reload} />
        )}
        {step === 'past_proposals' && (
          <ProposalsStep items={proposals} onChange={reload} />
        )}
        {step === 'certificates' && (
          <CertificatesStep profile={profile} onSaved={reload} />
        )}
      </div>

      <div className="flex items-center justify-between text-sm">
        <button
          className="btn btn-secondary"
          disabled={STEPS.findIndex((s) => s.key === step) === 0}
          onClick={() => {
            const i = STEPS.findIndex((s) => s.key === step);
            if (i > 0) setStep(STEPS[i - 1].key);
          }}
        >
          ← Previous
        </button>
        <div className="text-[var(--text-muted)]">
          Step {STEPS.findIndex((s) => s.key === step) + 1} of {STEPS.length}
        </div>
        <button
          className="btn btn-secondary"
          disabled={STEPS.findIndex((s) => s.key === step) === STEPS.length - 1}
          onClick={() => {
            const i = STEPS.findIndex((s) => s.key === step);
            if (i < STEPS.length - 1) setStep(STEPS[i + 1].key);
          }}
        >
          Next →
        </button>
      </div>
    </div>
  );
}

function Loading() {
  return <div className="text-[var(--text-muted)]">Loading…</div>;
}

// ============================================================
// Stepper
// ============================================================

function Stepper({
  current,
  done,
  onSelect,
}: {
  current: StepKey;
  done: Record<StepKey, boolean>;
  onSelect: (s: StepKey) => void;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center">
        {STEPS.map((s, i) => {
          const isActive = s.key === current;
          const isDone = done[s.key];
          const cls = isActive
            ? 'step-dot step-dot-active'
            : isDone
              ? 'step-dot step-dot-done'
              : 'step-dot step-dot-pending';
          return (
            <div key={s.key} className="flex items-center flex-1 last:flex-initial">
              <button
                onClick={() => onSelect(s.key)}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div className={cls}>{isDone ? '✓' : i + 1}</div>
                <div className="text-[11px] text-center font-medium leading-tight">
                  <div className={isActive ? '' : 'text-[var(--text-muted)]'}>{s.title}</div>
                </div>
              </button>
              {i < STEPS.length - 1 && (
                <div className={`step-line ${isDone ? 'step-line-done' : ''}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// Step 1: Master resume
// ============================================================

function MasterResumeStep({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: () => Promise<void>;
}) {
  const [pasted, setPasted] = useState('');
  const [editText, setEditText] = useState(profile.master_resume_md || '');
  const [parseAi, setParseAi] = useState(true);
  const [busy, setBusy] = useState<'import' | 'save' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const hasMaster = !!profile.master_resume_md;

  const importResume = async () => {
    setBusy('import');
    setErr(null);
    try {
      await api.importMasterResume(pasted, parseAi);
      setPasted('');
      await onSaved();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy('save');
    setErr(null);
    try {
      await api.updateMasterResume(editText);
      await onSaved();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="h2">Your current resume</h2>
        <p className="lead mt-1">
          Paste your existing resume below. We'll structure it into a clean Markdown source
          that every tailored resume pulls from. {hasMaster ? 'You can edit it any time.' : ''}
        </p>
      </div>

      {hasMaster ? (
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
            <span className="badge-green">
              <span className="dot bg-current opacity-75" /> Master resume captured
            </span>
          </div>
        </>
      ) : (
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
          <div className="flex gap-3">
            <button
              className="btn btn-primary btn-lg"
              disabled={pasted.trim().length < 80 || busy === 'import'}
              onClick={importResume}
            >
              {busy === 'import' ? 'Importing… (10–30s)' : 'Import master resume'}
            </button>
          </div>
        </>
      )}

      {err && <div className="text-sm text-[var(--danger)]">{err}</div>}
    </div>
  );
}

// ============================================================
// Step 2: Personal info
// ============================================================

function PersonalStep({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: () => Promise<void>;
}) {
  const initial = profile.personal || {};
  const [p, setP] = useState<Record<string, any>>({
    full_name: initial.full_name || '',
    headline: initial.headline || '',
    email: initial.email || '',
    phone: initial.phone || '',
    city: initial.city || '',
    country: initial.country || '',
    linkedin: initial.linkedin || '',
    github: initial.github || '',
    portfolio: initial.portfolio || '',
    nationality: initial.nationality || '',
    dob: initial.dob || '',
    marital_status: initial.marital_status || '',
    visa_status: initial.visa_status || '',
    photo_path: initial.photo_path || '',
    languages: Array.isArray(initial.languages) ? initial.languages : [],
    driving_licence: initial.driving_licence || '',
  });
  const [langName, setLangName] = useState('');
  const [langLevel, setLangLevel] = useState('C1');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const update = (k: string, v: any) => setP((cur) => ({ ...cur, [k]: v }));
  const addLanguage = () => {
    if (!langName.trim()) return;
    update('languages', [...(p.languages || []), { name: langName, level: langLevel }]);
    setLangName('');
    setLangLevel('C1');
  };
  const removeLanguage = (i: number) =>
    update('languages', (p.languages || []).filter((_: any, idx: number) => idx !== i));

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.updatePersonal({ ...(profile.personal || {}), ...p });
      await onSaved();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="h2">Personal information</h2>
        <p className="lead mt-1">
          Used for the resume header on every region, and for the UAE / Europass personal-details
          block. UAE recruiters expect nationality + visa + photo; Europass uses CEFR language
          levels.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Field label="Full name" v={p.full_name} onChange={(v) => update('full_name', v)} />
        <Field label="Headline (e.g. Senior Backend Engineer)" v={p.headline} onChange={(v) => update('headline', v)} />
        <Field label="Email" v={p.email} onChange={(v) => update('email', v)} />
        <Field label="Phone (with country code)" v={p.phone} onChange={(v) => update('phone', v)} />
        <Field label="City" v={p.city} onChange={(v) => update('city', v)} />
        <Field label="Country" v={p.country} onChange={(v) => update('country', v)} />
        <Field label="LinkedIn URL" v={p.linkedin} onChange={(v) => update('linkedin', v)} />
        <Field label="GitHub URL" v={p.github} onChange={(v) => update('github', v)} />
        <Field label="Portfolio URL" v={p.portfolio} onChange={(v) => update('portfolio', v)} full />
      </div>

      <div className="border-t border-[var(--border)] pt-4">
        <div className="h3 mb-3">For UAE / Europass</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Field label="Nationality" v={p.nationality} onChange={(v) => update('nationality', v)} />
          <Field label="Date of birth (YYYY-MM-DD)" v={p.dob} onChange={(v) => update('dob', v)} />
          <Field label="Marital status" v={p.marital_status} onChange={(v) => update('marital_status', v)} />
          <Field label="Visa status (UAE only)" v={p.visa_status} onChange={(v) => update('visa_status', v)} />
          <Field
            label="Photo file path (relative to project)"
            v={p.photo_path}
            onChange={(v) => update('photo_path', v)}
            full
          />
          <Field label="Driving licence" v={p.driving_licence} onChange={(v) => update('driving_licence', v)} />
        </div>
      </div>

      <div>
        <div className="label">Languages</div>
        <div className="flex flex-wrap gap-2 mb-2">
          {(p.languages || []).map((l: any, i: number) => (
            <span key={i} className="badge-indigo">
              {l.name} · {l.level}
              <button className="ml-1 hover:opacity-70" onClick={() => removeLanguage(i)}>×</button>
            </span>
          ))}
          {(p.languages || []).length === 0 && (
            <span className="text-xs text-[var(--text-muted)]">None yet</span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            className="input flex-1"
            placeholder="Language (e.g. English)"
            value={langName}
            onChange={(e) => setLangName(e.target.value)}
          />
          <select className="select w-32" value={langLevel} onChange={(e) => setLangLevel(e.target.value)}>
            <option>Native</option>
            <option>C2</option>
            <option>C1</option>
            <option>B2</option>
            <option>B1</option>
            <option>A2</option>
            <option>A1</option>
          </select>
          <button className="btn btn-secondary" onClick={addLanguage}>+ Add</button>
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button className="btn btn-primary" disabled={busy} onClick={save}>
          {busy ? 'Saving…' : 'Save personal info'}
        </button>
        {err && <span className="text-sm text-[var(--danger)]">{err}</span>}
      </div>
    </div>
  );
}

function Field({
  label,
  v,
  onChange,
  full,
}: {
  label: string;
  v: any;
  onChange: (v: string) => void;
  full?: boolean;
}) {
  return (
    <div className={full ? 'col-span-2' : ''}>
      <label className="label">{label}</label>
      <input className="input" value={v || ''} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

// ============================================================
// Step 3: Projects
// ============================================================

function ProjectsStep({
  projects,
  onChange,
}: {
  projects: Project[];
  onChange: () => Promise<void>;
}) {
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
  const [draft, setDraft] = useState({ ...empty });
  const [stackStr, setStackStr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!draft.title.trim()) return;
    setBusy(true);
    try {
      await api.createProject({
        ...draft,
        stack: stackStr.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setDraft({ ...empty });
      setStackStr('');
      await onChange();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    await api.deleteProject(id);
    await onChange();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="h2">Real projects you've shipped</h2>
        <p className="lead mt-1">
          Add 3–5 projects with problem · actions · outcome · metrics. These are the source
          material every tailored resume draws from. The more specific the metrics, the better
          the output.
        </p>
      </div>

      <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 space-y-3">
        <div className="h3">+ Add a project</div>
        <div className="grid grid-cols-2 gap-3">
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
        </div>
        <input
          className="input"
          placeholder="Stack (comma-separated: Python, FastAPI, Postgres)"
          value={stackStr}
          onChange={(e) => setStackStr(e.target.value)}
        />
        <textarea
          className="textarea min-h-[60px]"
          placeholder="Problem — what business problem did this solve?"
          value={draft.problem || ''}
          onChange={(e) => setDraft({ ...draft, problem: e.target.value })}
        />
        <textarea
          className="textarea min-h-[60px]"
          placeholder="Actions — what did you specifically do?"
          value={draft.actions || ''}
          onChange={(e) => setDraft({ ...draft, actions: e.target.value })}
        />
        <textarea
          className="textarea min-h-[60px]"
          placeholder="Outcome — what happened after?"
          value={draft.outcome || ''}
          onChange={(e) => setDraft({ ...draft, outcome: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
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
        <button className="btn btn-primary" disabled={busy} onClick={submit}>
          {busy ? 'Saving…' : 'Add project'}
        </button>
      </div>

      <div className="space-y-2">
        <div className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium">
          Saved projects ({projects.length})
        </div>
        {projects.map((p) => (
          <div key={p.id} className="card flex justify-between items-start">
            <div className="flex-1">
              <div className="font-medium">
                {p.title}{' '}
                {p.role && <span className="text-[var(--text-muted)] font-normal">— {p.role}</span>}
              </div>
              {p.stack.length > 0 && (
                <div className="text-xs text-[var(--text-muted)] mt-1">{p.stack.join(' · ')}</div>
              )}
              {p.metrics && (
                <div className="text-sm mt-2">
                  <span className="badge-green">{p.metrics}</span>
                </div>
              )}
            </div>
            <button className="btn btn-danger btn-sm" onClick={() => remove(p.id)}>
              Delete
            </button>
          </div>
        ))}
        {projects.length === 0 && (
          <div className="text-sm text-[var(--text-muted)]">No projects yet.</div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Step 4: Past proposals
// ============================================================

function ProposalsStep({
  items,
  onChange,
}: {
  items: PastProposal[];
  onChange: () => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [origJd, setOrigJd] = useState('');
  const [text, setText] = useState('');
  const [outcome, setOutcome] = useState('');
  const [busy, setBusy] = useState(false);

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
      await onChange();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    await api.deleteProposal(id);
    await onChange();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="h2">Past Upwork proposals (voice corpus)</h2>
        <p className="lead mt-1">
          Optional but powerful. Paste 3+ real proposals you've sent — the system mirrors your
          tone, length and opening pattern when writing new ones. Skip this step if you're not
          on Upwork.
        </p>
      </div>

      <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 space-y-3">
        <div className="h3">+ Add a past proposal</div>
        <input
          className="input"
          placeholder="Title (e.g. SaaS dashboard for Acme)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          className="textarea min-h-[100px]"
          placeholder="Original job posting (optional, helps with relevance matching)"
          value={origJd}
          onChange={(e) => setOrigJd(e.target.value)}
        />
        <textarea
          className="textarea min-h-[180px]"
          placeholder="Your proposal text * (the exact message you sent)"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <select
          className="select w-48"
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
        >
          <option value="">Outcome (optional)</option>
          <option value="won">Won</option>
          <option value="lost">Lost</option>
          <option value="no-response">No response</option>
        </select>
        <button className="btn btn-primary" disabled={busy} onClick={submit}>
          {busy ? 'Saving…' : 'Add proposal'}
        </button>
      </div>

      <div className="space-y-2">
        <div className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium">
          Saved proposals ({items.length})
        </div>
        {items.map((p) => (
          <div key={p.id} className="card">
            <div className="flex justify-between items-start">
              <div>
                <div className="font-medium">{p.title || 'Untitled'}</div>
                {p.outcome && (
                  <span
                    className={
                      p.outcome === 'won'
                        ? 'badge-green'
                        : p.outcome === 'lost'
                          ? 'badge-red'
                          : 'badge-gray'
                    }
                  >
                    {p.outcome}
                  </span>
                )}
              </div>
              <button className="btn btn-danger btn-sm" onClick={() => remove(p.id)}>
                Delete
              </button>
            </div>
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-[var(--text-muted)]">
                View text
              </summary>
              <pre className="text-xs whitespace-pre-wrap mt-2 text-[var(--text)]">
                {p.proposal_text}
              </pre>
            </details>
          </div>
        ))}
        {items.length === 0 && (
          <div className="text-sm text-[var(--text-muted)]">No past proposals yet.</div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Step 5: Certificates
// ============================================================

type Cert = { name: string; issuer?: string; year?: string; url?: string };

function CertificatesStep({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: () => Promise<void>;
}) {
  const certs: Cert[] = useMemo(
    () => (Array.isArray(profile.personal?.certifications) ? profile.personal.certifications : []),
    [profile],
  );

  const [draft, setDraft] = useState<Cert>({ name: '', issuer: '', year: '', url: '' });
  const [busy, setBusy] = useState(false);

  const save = async (next: Cert[]) => {
    setBusy(true);
    try {
      await api.updatePersonal({ ...(profile.personal || {}), certifications: next });
      await onSaved();
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!draft.name.trim()) return;
    const next = [...certs, draft];
    await save(next);
    setDraft({ name: '', issuer: '', year: '', url: '' });
  };

  const remove = async (i: number) => {
    const next = certs.filter((_, idx) => idx !== i);
    await save(next);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="h2">Certificates & credentials</h2>
        <p className="lead mt-1">
          Optional. Add any professional certifications, courses, or awards. These appear in the
          generated resume's <i>Certifications</i> section.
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
                    <a href={c.url} target="_blank" className="text-[var(--primary)] hover:underline">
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
          <div className="text-sm text-[var(--text-muted)]">None yet — feel free to skip.</div>
        )}
      </div>
    </div>
  );
}
