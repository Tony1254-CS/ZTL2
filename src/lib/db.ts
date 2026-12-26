import { randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { buildInitialSeedState, DomainActionError } from './domain';
import { sha256Hex } from './governance';
import { Persona } from './seed-data';
import { WorkspaceState } from './workspace-types';

const COOKIE_NAME = 'cs_session';

function getSupabaseConfig(): { url: string; anonKey: string; secret: string } | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const secret = process.env.COUNTERSIGN_DB_SECRET;
  if (!url || !anonKey || !secret) return null;
  return { url, anonKey, secret };
}

export function getPersistenceInfo(): {
  mode: 'supabase_postgres_rls' | 'memory_fallback';
  region: string;
  serverEnforced: boolean;
} {
  const cfg = getSupabaseConfig();
  if (cfg) {
    return {
      mode: 'supabase_postgres_rls',
      region: process.env.HOSTING_REGION || 'sin1 / ap-southeast-1 (Singapore)',
      serverEnforced: true,
    };
  }
  return {
    mode: 'memory_fallback',
    region: 'local-process (no database configured)',
    serverEnforced: true,
  };
}

// Local in-memory fallback (for tests or zero-env local dev only)
const memStore = new Map<string, WorkspaceState>();
const memSessions = new Map<string, { workspaceId: string; persona: Persona }>();
const memIdempotency = new Map<string, unknown>();

function getOrSeedMemoryTemplate(): WorkspaceState {
  if (!memStore.has('ws_seed_template')) {
    memStore.set('ws_seed_template', buildInitialSeedState());
  }
  return structuredClone(memStore.get('ws_seed_template')!);
}

async function callSupabaseRpc<T>(fnName: string, payload: Record<string, unknown>): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error('Supabase not configured');
  const res = await fetch(`${cfg.url}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Supabase RPC ${fnName} failed (${res.status}): ${txt}`);
  }
  return (await res.json()) as T;
}

let seedEnsured = false;

export async function ensureSeedTemplateExists(): Promise<void> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    getOrSeedMemoryTemplate();
    return;
  }
  if (seedEnsured) return;
  const existing = await callSupabaseRpc<WorkspaceState | null>('cs_load_workspace', {
    p_secret: cfg.secret,
    p_workspace_id: 'ws_seed_template',
  });
  if (!existing || !existing.vendors || existing.vendors.length < 14) {
    const seed = buildInitialSeedState();
    await callSupabaseRpc<boolean>('cs_seed_template', {
      p_secret: cfg.secret,
      p_state: seed,
    });
  }
  seedEnsured = true;
}

export interface SessionContext {
  token: string | null;
  workspaceId: string;
  persona: Persona;
  isSeedReadOnly: boolean;
}

export async function readTokenFromRequest(req?: Request): Promise<string | null> {
  if (req) {
    const auth = req.headers.get('authorization');
    if (auth?.startsWith('Bearer ')) {
      return auth.slice(7).trim();
    }
    const hdr = req.headers.get('x-countersign-token');
    if (hdr) return hdr.trim();
  }
  try {
    const cookieStore = await cookies();
    return cookieStore.get(COOKIE_NAME)?.value ?? null;
  } catch {
    return null;
  }
}

export async function resolveSessionContext(req?: Request, fallbackPersona: Persona = 'risk_analyst'): Promise<SessionContext> {
  await ensureSeedTemplateExists();
  const token = await readTokenFromRequest(req);
  if (!token) {
    return {
      token: null,
      workspaceId: 'ws_seed_template',
      persona: fallbackPersona,
      isSeedReadOnly: true,
    };
  }

  const tokenHash = sha256Hex(token);
  const cfg = getSupabaseConfig();
  if (!cfg) {
    const found = memSessions.get(tokenHash);
    if (!found) {
      return { token: null, workspaceId: 'ws_seed_template', persona: fallbackPersona, isSeedReadOnly: true };
    }
    return { token, workspaceId: found.workspaceId, persona: found.persona, isSeedReadOnly: false };
  }

  const resolved = await callSupabaseRpc<{ workspaceId: string; persona: Persona } | null>('cs_resolve_session', {
    p_secret: cfg.secret,
    p_token_hash: tokenHash,
  });

  if (!resolved) {
    return { token: null, workspaceId: 'ws_seed_template', persona: fallbackPersona, isSeedReadOnly: true };
  }

  return {
    token,
    workspaceId: resolved.workspaceId,
    persona: resolved.persona,
    isSeedReadOnly: false,
  };
}

export async function loadWorkspaceState(workspaceId: string): Promise<WorkspaceState> {
  await ensureSeedTemplateExists();
  const cfg = getSupabaseConfig();
  if (!cfg) {
    if (workspaceId === 'ws_seed_template') return getOrSeedMemoryTemplate();
    const st = memStore.get(workspaceId);
    if (!st) throw new DomainActionError(404, 'WORKSPACE_NOT_FOUND', 'Workspace not found.');
    return structuredClone(st);
  }

  const state = await callSupabaseRpc<WorkspaceState | null>('cs_load_workspace', {
    p_secret: cfg.secret,
    p_workspace_id: workspaceId,
  });
  if (!state) throw new DomainActionError(404, 'WORKSPACE_NOT_FOUND', 'Workspace not found.');
  return state;
}

export async function cloneSeedWorkspace(persona: Persona = 'risk_analyst'): Promise<{
  token: string;
  workspaceId: string;
  persona: Persona;
  state: WorkspaceState;
}> {
  await ensureSeedTemplateExists();
  const token = randomBytes(32).toString('hex'); // 256-bit random token
  const tokenHash = sha256Hex(token);
  const newWorkspaceId = `ws_${randomBytes(12).toString('hex')}`;
  const sessionId = `ses_${randomBytes(8).toString('hex')}`;

  const cfg = getSupabaseConfig();
  if (!cfg) {
    const cloned = getOrSeedMemoryTemplate();
    cloned.workspace.id = newWorkspaceId;
    cloned.workspace.name = 'Meridian Delta Bank — Private Demo';
    cloned.workspace.isSeed = false;
    cloned.workspace.version = 1;
    memStore.set(newWorkspaceId, cloned);
    memSessions.set(tokenHash, { workspaceId: newWorkspaceId, persona });
    return { token, workspaceId: newWorkspaceId, persona, state: structuredClone(cloned) };
  }

  const state = await callSupabaseRpc<WorkspaceState>('cs_clone_seed', {
    p_secret: cfg.secret,
    p_new_workspace_id: newWorkspaceId,
    p_session_id: sessionId,
    p_token_hash: tokenHash,
    p_persona: persona,
  });

  return { token, workspaceId: newWorkspaceId, persona, state };
}

export async function setSessionPersona(token: string, persona: Persona): Promise<boolean> {
  const tokenHash = sha256Hex(token);
  const cfg = getSupabaseConfig();
  if (!cfg) {
    const s = memSessions.get(tokenHash);
    if (!s) return false;
    s.persona = persona;
    return true;
  }
  return callSupabaseRpc<boolean>('cs_set_session_persona', {
    p_secret: cfg.secret,
    p_token_hash: tokenHash,
    p_persona: persona,
  });
}

export async function commitWorkspaceMutation<T>(params: {
  ctx: SessionContext;
  expectedVersion?: number;
  idempotencyKey?: string;
  endpoint: string;
  mutate: (state: WorkspaceState, persona: Persona) => Promise<T> | T;
}): Promise<{
  token: string;
  isNewWorkspace: boolean;
  workspaceId: string;
  version: number;
  result: T;
  state: WorkspaceState;
  idempotentHit: boolean;
}> {
  let activeCtx = params.ctx;
  let newTokenIssued = false;
  let state: WorkspaceState;

  if (activeCtx.isSeedReadOnly || !activeCtx.token) {
    const cloned = await cloneSeedWorkspace(activeCtx.persona);
    activeCtx = {
      token: cloned.token,
      workspaceId: cloned.workspaceId,
      persona: cloned.persona,
      isSeedReadOnly: false,
    };
    newTokenIssued = true;
    state = cloned.state;
  } else {
    state = await loadWorkspaceState(activeCtx.workspaceId);
  }

  const expectedVersion =
    typeof params.expectedVersion === 'number' && !newTokenIssued
      ? params.expectedVersion
      : state.workspace.version;

  const idemKey = params.idempotencyKey?.trim() || '';
  const cfg = getSupabaseConfig();

  if (!cfg) {
    const memKey = `${activeCtx.workspaceId}:${params.endpoint}:${idemKey}`;
    if (idemKey && memIdempotency.has(memKey)) {
      const cached = memIdempotency.get(memKey) as T;
      return {
        token: activeCtx.token!,
        isNewWorkspace: newTokenIssued,
        workspaceId: activeCtx.workspaceId,
        version: state.workspace.version,
        result: cached,
        state,
        idempotentHit: true,
      };
    }
    if (state.workspace.version !== expectedVersion) {
      throw new DomainActionError(
        409,
        'VERSION_CONFLICT',
        `Stale workspace version ${expectedVersion}; current version is ${state.workspace.version}. Reload and retry.`
      );
    }
    const result = await params.mutate(state, activeCtx.persona);
    state.workspace.version += 1;
    state.workspace.lastActiveAt = new Date().toISOString();
    memStore.set(activeCtx.workspaceId, structuredClone(state));
    if (idemKey) memIdempotency.set(memKey, result);
    return {
      token: activeCtx.token!,
      isNewWorkspace: newTokenIssued,
      workspaceId: activeCtx.workspaceId,
      version: state.workspace.version,
      result,
      state,
      idempotentHit: false,
    };
  }

  const result = await params.mutate(state, activeCtx.persona);

  const commitRes = await callSupabaseRpc<{
    ok: boolean;
    idempotentHit?: boolean;
    response?: T;
    conflict?: boolean;
    currentVersion?: number;
    notFound?: boolean;
    newVersion?: number;
  }>('cs_commit_workspace', {
    p_secret: cfg.secret,
    p_workspace_id: activeCtx.workspaceId,
    p_expected_version: expectedVersion,
    p_state: state,
    p_idempotency_key: idemKey,
    p_endpoint: params.endpoint,
    p_response_json: result as Record<string, unknown>,
  });

  if (commitRes.notFound) {
    throw new DomainActionError(404, 'WORKSPACE_NOT_FOUND', 'Workspace no longer exists.');
  }
  if (commitRes.conflict) {
    throw new DomainActionError(
      409,
      'VERSION_CONFLICT',
      `Conflict: workspace was modified concurrently (expected v${expectedVersion}, current v${commitRes.currentVersion}). Refresh and retry.`
    );
  }
  if (commitRes.idempotentHit) {
    const fresh = await loadWorkspaceState(activeCtx.workspaceId);
    return {
      token: activeCtx.token!,
      isNewWorkspace: newTokenIssued,
      workspaceId: activeCtx.workspaceId,
      version: fresh.workspace.version,
      result: commitRes.response as T,
      state: fresh,
      idempotentHit: true,
    };
  }

  state.workspace.version = commitRes.newVersion ?? state.workspace.version + 1;
  return {
    token: activeCtx.token!,
    isNewWorkspace: newTokenIssued,
    workspaceId: activeCtx.workspaceId,
    version: state.workspace.version,
    result,
    state,
    idempotentHit: false,
  };
}

export async function searchChunksFts(
  workspaceId: string,
  query: string,
  asOf: string,
  vendorId?: string
): Promise<Array<{ documentId: string; vendorId: string; sectionTitle: string; content: string }>> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    const state = await loadWorkspaceState(workspaceId);
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 2);
    return state.chunks
      .filter((c) => (!vendorId || c.vendorId === vendorId))
      .filter((c) => terms.some((t) => c.content.toLowerCase().includes(t) || c.sectionTitle.toLowerCase().includes(t)))
      .slice(0, 6);
  }

  return callSupabaseRpc<Array<{ documentId: string; vendorId: string; sectionTitle: string; content: string }>>(
    'cs_fts_search',
    {
      p_secret: cfg.secret,
      p_workspace_id: workspaceId,
      p_vendor_id: vendorId ?? '',
      p_query: query,
      p_as_of: asOf,
    }
  );
}

export async function deletePrivateWorkspace(workspaceId: string): Promise<boolean> {
  if (workspaceId === 'ws_seed_template') return false;
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return memStore.delete(workspaceId);
  }
  return callSupabaseRpc<boolean>('cs_delete_workspace', {
    p_secret: cfg.secret,
    p_workspace_id: workspaceId,
  });
}

export function attachSessionCookie(res: Response, token: string): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.headers.append(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${14 * 86400}${secure}`
  );
}

export function clearSessionCookie(res: Response): void {
  res.headers.append('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
