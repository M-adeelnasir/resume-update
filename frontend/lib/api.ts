// Typed API client. All requests go through Next.js rewrite to the FastAPI backend.

export type Region = 'generic' | 'uae' | 'europass';
export type SourceType =
  | 'upwork'
  | 'remote-full-time'
  | 'remote-part-time'
  | 'direct-employer'
  | 'linkedin'
  | 'other';
export type ArtifactName =
  | 'analysis'
  | 'resume'
  | 'cover_letter'
  | 'upwork_proposal'
  | 'linkedin_note'
  | 'interview_prep';

export type ArtifactState = {
  status?: 'pending' | 'generating' | 'done' | 'error' | 'skipped';
  mode?: 'first_pass' | 'update';
  md_path?: string;
  docx_path?: string;
  pdf_path?: string;
  reason?: string;
};

export type Application = {
  id: number;
  company: string | null;
  role: string | null;
  slug: string;
  region: Region;
  source_type: SourceType;
  status: string;
  artifacts_requested: ArtifactName[];
  artifacts_state: Record<string, ArtifactState>;
  storage_dir: string | null;
  jd_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationDetail = Application & { jd_text: string };

export type Project = {
  id: number;
  title: string;
  role: string | null;
  stack: string[];
  problem: string | null;
  actions: string | null;
  outcome: string | null;
  metrics: string | null;
  url: string | null;
  tags: string[];
};

export type PastProposal = {
  id: number;
  title: string | null;
  original_jd: string | null;
  proposal_text: string;
  outcome: string | null;
};

export type Profile = {
  master_resume_md: string | null;
  bios: Record<string, string>;
  achievements: any[];
  personal: Record<string, any>;
};

export type ApprovedResume = {
  id: number;
  region: Region;
  content_md: string;
  version: number;
};

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    cache: 'no-store',
  });
  if (!r.ok) {
    const text = await r.text();
    throw new Error(`${r.status} ${r.statusText}: ${text}`);
  }
  if (r.status === 204) return undefined as unknown as T;
  return r.json() as Promise<T>;
}

export type OnboardingStatus = {
  has_master_resume: boolean;
  has_personal_info: boolean;
  projects_count: number;
  past_proposals_count: number;
  certificates_count: number;
  is_ready: boolean;
  next_step:
    | 'master_resume'
    | 'personal'
    | 'projects'
    | 'past_proposals'
    | 'certificates'
    | 'done';
};

export const api = {
  // Profile
  onboardingStatus: () => req<OnboardingStatus>('/api/users/me/profile/onboarding-status'),
  getProfile: () => req<Profile>('/api/users/me/profile'),
  importMasterResume: (raw_text: string, parse_with_ai = true) =>
    req<Profile>('/api/users/me/profile/master-resume/import', {
      method: 'POST',
      body: JSON.stringify({ raw_text, parse_with_ai }),
    }),
  updateMasterResume: (master_resume_md: string) =>
    req<Profile>('/api/users/me/profile/master-resume', {
      method: 'PUT',
      body: JSON.stringify({ master_resume_md }),
    }),
  updatePersonal: (personal: Record<string, any>) =>
    req<Profile>('/api/users/me/profile/personal', {
      method: 'PUT',
      body: JSON.stringify({ personal }),
    }),

  // Projects
  listProjects: () => req<Project[]>('/api/users/me/profile/projects'),
  createProject: (p: Omit<Project, 'id'>) =>
    req<Project>('/api/users/me/profile/projects', { method: 'POST', body: JSON.stringify(p) }),
  updateProject: (id: number, p: Omit<Project, 'id'>) =>
    req<Project>(`/api/users/me/profile/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(p),
    }),
  deleteProject: (id: number) =>
    req<{ deleted: boolean }>(`/api/users/me/profile/projects/${id}`, { method: 'DELETE' }),

  // Past proposals
  listProposals: () => req<PastProposal[]>('/api/users/me/profile/past-proposals'),
  createProposal: (p: Omit<PastProposal, 'id'>) =>
    req<PastProposal>('/api/users/me/profile/past-proposals', {
      method: 'POST',
      body: JSON.stringify(p),
    }),
  deleteProposal: (id: number) =>
    req<{ deleted: boolean }>(`/api/users/me/profile/past-proposals/${id}`, { method: 'DELETE' }),

  // Approved resumes
  listApproved: () => req<ApprovedResume[]>('/api/users/me/approved-resumes'),
  getApproved: (region: Region) =>
    req<ApprovedResume>(`/api/users/me/approved-resumes/${region}`),
  upsertApproved: (region: Region, content_md: string) =>
    req<ApprovedResume>(`/api/users/me/approved-resumes/${region}`, {
      method: 'PUT',
      body: JSON.stringify({ content_md }),
    }),

  // Applications
  listApplications: () => req<Application[]>('/api/users/me/applications'),
  getApplication: (id: number) =>
    req<ApplicationDetail>(`/api/users/me/applications/${id}`),
  createApplication: (body: {
    jd_text: string;
    jd_url?: string | null;
    company?: string | null;
    role?: string | null;
    region: Region;
    source_type: SourceType;
    artifacts?: ArtifactName[] | null;
    notes?: string | null;
  }) =>
    req<Application>('/api/users/me/applications', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  generate: (id: number, artifacts?: ArtifactName[] | null) =>
    req<ApplicationDetail>(`/api/users/me/applications/${id}/generate`, {
      method: 'POST',
      body: JSON.stringify({ artifacts: artifacts ?? null }),
    }),
  regenerateArtifact: (id: number, artifact: ArtifactName) =>
    req<ApplicationDetail>(
      `/api/users/me/applications/${id}/artifacts/${artifact}/regenerate`,
      { method: 'POST' },
    ),
  render: (id: number) =>
    req<{ rendered: Record<string, { docx: string; pdf: string }> }>(
      `/api/users/me/applications/${id}/render`,
      { method: 'POST' },
    ),

  // Tracker
  pipelineSummary: () =>
    req<{
      applications_total: number;
      applications_7d: number;
      applications_30d: number;
      by_status: Record<string, number>;
      by_region: Record<string, number>;
      by_source: Record<string, number>;
    }>('/api/users/me/tracker/pipeline'),

  connectsSummary: () =>
    req<{
      balance: number;
      spent_total: number;
      purchased_total: number;
      spent_30d: number;
      cost_30d_usd: number;
    }>('/api/users/me/tracker/connects/summary'),
  listConnects: () =>
    req<
      Array<{
        id: number;
        action: string;
        amount: number;
        cost_usd: number | null;
        application_id: number | null;
        note: string | null;
        occurred_at: string;
      }>
    >('/api/users/me/tracker/connects'),
  addConnects: (body: {
    action: string;
    amount: number;
    cost_usd?: number | null;
    application_id?: number | null;
    note?: string | null;
  }) =>
    req('/api/users/me/tracker/connects', { method: 'POST', body: JSON.stringify(body) }),

  earningsSummary: () =>
    req<{
      total_by_currency: Record<string, number>;
      total_30d_by_currency: Record<string, number>;
      by_source: Record<string, Record<string, number>>;
    }>('/api/users/me/tracker/earnings/summary'),
  listEarnings: () =>
    req<
      Array<{
        id: number;
        source: string;
        client: string | null;
        amount: number;
        currency: string;
        application_id: number | null;
        note: string | null;
        received_at: string;
      }>
    >('/api/users/me/tracker/earnings'),
  addEarning: (body: {
    source: string;
    client?: string | null;
    amount: number;
    currency?: string;
    application_id?: number | null;
    note?: string | null;
  }) => req('/api/users/me/tracker/earnings', { method: 'POST', body: JSON.stringify(body) }),
};
