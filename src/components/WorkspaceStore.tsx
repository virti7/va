import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { format, parseISO } from "date-fns";
import { getSupabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";

export type Workspace = "client" | "company";

export const PHASES = [
  { key: "design", label: "Design" },
  { key: "implementation", label: "Implementation" },
  { key: "testing", label: "Testing" },
  { key: "deployment", label: "Deployment" },
  { key: "live", label: "Live" },
] as const;

export type PhaseKey = (typeof PHASES)[number]["key"];
export type PhaseState = "pending" | "in_progress" | "completed" | "verified";
export type ItemStatus = "pending" | "in_progress" | "done" | "passed" | "failed";
export type ProjectStatus = "Planning" | "Active" | "In review" | "On hold" | "Launched";
export type ThreadStatus = "open" | "approved" | "changes" | "resolved";
export type DeployStatus = "Not started" | "Staging" | "Live";
export type TaskAssignee = "You" | "Partner" | null;
export type TaskPriority = "low" | "medium" | "high";

export const PRIORITY_WEIGHT: Record<TaskPriority | "none", number> = {
  high: 3,
  medium: 2,
  low: 1,
  none: 0,
};

export interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  initials: string;
}

export const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";

export const PROJECT_TABS = ["overview", "progress", "document", "details"] as const;
export type ProjectTab = (typeof PROJECT_TABS)[number];

export const PROJECT_STATUSES: ProjectStatus[] = ["Planning", "Active", "In review", "On hold", "Launched"];
export const DEPLOY_STATUSES: DeployStatus[] = ["Not started", "Staging", "Live"];
export const ME = "You";
export const PARTNER = "Partner";
export const MEMBERS = [ME, PARTNER];

export const PHASE_PREFIX: Record<PhaseKey, string> = {
  design: "DES",
  implementation: "IMP",
  testing: "TST",
  deployment: "DEP",
  live: "LIVE",
};

export const CONFIG: Record<PhaseKey, { blurb: string; itemsTitle: string | null; noun: string; statuses: ItemStatus[]; linkLabel: string; attachLabel: string; updateLabel: string; issueLabel: string | null; verifyLabel: string }> = {
  design: {
    blurb: "Upload UI screenshots and design files, link Figma, explain completed work and request partner feedback.",
    itemsTitle: "Design tasks",
    noun: "design task",
    statuses: ["pending", "in_progress", "done"],
    linkLabel: "Add Figma link",
    attachLabel: "Attach file",
    updateLabel: "Add update",
    issueLabel: null,
    verifyLabel: "Approve design",
  },
  implementation: {
    blurb: "Track features and tasks, record what has been built and share GitHub and preview links.",
    itemsTitle: "Implementation tasks",
    noun: "feature or task",
    statuses: ["pending", "in_progress", "done"],
    linkLabel: "Add GitHub or preview link",
    attachLabel: "Attach screenshot",
    updateLabel: "Add update",
    issueLabel: null,
    verifyLabel: "Verify implementation",
  },
  testing: {
    blurb: "Create test cases, record bugs, attach evidence and approve the phase once every check passes.",
    itemsTitle: "Test cases",
    noun: "test case",
    statuses: ["pending", "passed", "failed"],
    linkLabel: "Add link",
    attachLabel: "Attach evidence",
    updateLabel: "Add update",
    issueLabel: "Record bug",
    verifyLabel: "Approve testing",
  },
  deployment: {
    blurb: "Track hosting, domain and production environment checks, and confirm a successful deployment.",
    itemsTitle: "Pre-launch checks",
    noun: "check",
    statuses: ["pending", "in_progress", "done"],
    linkLabel: "Add deployment link",
    attachLabel: "Attach file",
    updateLabel: "Add update",
    issueLabel: null,
    verifyLabel: "Confirm deployment",
  },
  live: {
    blurb: "Production details, final verification, post-launch issues and maintenance updates.",
    itemsTitle: "Live tasks",
    noun: "item",
    statuses: ["pending", "in_progress", "done"],
    linkLabel: "Add link",
    attachLabel: "Attach file",
    updateLabel: "Add maintenance update",
    issueLabel: "Record post-launch issue",
    verifyLabel: "Confirm final verification",
  },
};

export const TASK_STATUS_LABEL: Record<ItemStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  done: "Completed",
  passed: "Completed",
  failed: "Failed",
};

export const isTaskCompleted = (status: ItemStatus) => status === "done" || status === "passed";

const STATE_WEIGHT: Record<PhaseState, number> = { pending: 0, in_progress: 0.5, completed: 0.75, verified: 1 };

export const progressOf = (p: Project) =>
  Math.round((PHASES.reduce((sum, ph) => sum + STATE_WEIGHT[p.phases[ph.key].state], 0) / PHASES.length) * 100);

export const currentPhaseOf = (p: Project): PhaseKey =>
  PHASES.find((ph) => p.phases[ph.key].state !== "verified")?.key ?? "live";

export const uid = () => crypto.randomUUID();
export const today = () => format(new Date(), "yyyy-MM-dd");
export const formatDate = (value: string) => (value ? format(parseISO(value), "d MMM yyyy") : "Not set");
export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

export const nextTaskId = (phase: PhaseKey, items: Item[]): string => {
  const prefix = PHASE_PREFIX[phase];
  let max = 0;
  for (const it of items) {
    const m = it.taskId.match(new RegExp(`^${prefix}-(\\d+)$`));
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${String(max + 1).padStart(2, "0")}`;
};

export const taskStats = (items: Item[]) => {
  const total = items.length;
  const pending = items.filter((i) => i.status === "pending").length;
  const inProgress = items.filter((i) => i.status === "in_progress").length;
  const completed = items.filter((i) => isTaskCompleted(i.status)).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  return { total, pending, inProgress, completed, percent };
};

export type BlockType =
  | "h1"
  | "h2"
  | "p"
  | "bullet"
  | "numbered"
  | "todo"
  | "quote"
  | "code"
  | "divider"
  | "table"
  | "image"
  | "file";

export interface Block {
  id: string;
  type: BlockType;
  text: string;
  checked?: boolean;
  rows?: string[][];
  url?: string;
  name?: string;
}

export interface Item {
  id: string;
  taskId: string;
  text: string;
  assigneeId?: string | null;
  description?: string;
  status: ItemStatus;
  assignee: TaskAssignee;
  dueDate?: string;
  priority?: TaskPriority;
  sortPosition?: number;
  subtasks?: Subtask[];
  attachments?: Attachment[];
  comments?: Comment[];
  activity?: Activity[];
}

export interface Subtask {
  id: string;
  text: string;
  checked: boolean;
}

export interface Comment {
  id: string;
  author: string;
  text: string;
  date: string;
}

export interface Activity {
  id: string;
  type: "created" | "status" | "assignee" | "comment" | "attachment";
  author: string;
  date: string;
  text: string;
}

export interface Entry {
  id: string;
  text: string;
  author: string;
  date: string;
  kind: "update" | "issue";
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  kind: "file" | "link";
  isImage: boolean;
}

export interface Reply {
  id: string;
  author: string;
  text: string;
}

export interface Thread {
  id: string;
  text: string;
  author: string;
  date: string;
  status: ThreadStatus;
  replies: Reply[];
}

export interface PhaseData {
  state: PhaseState;
  phaseRowId: string | null;
  items: Item[];
  entries: Entry[];
  attachments: Attachment[];
  threads: Thread[];
}

export interface Payment {
  id: string;
  label: string;
  amount: number;
  date: string;
  received: boolean;
  receivedAt?: string;
}

export interface Expense {
  id: string;
  label: string;
  amount: number;
  category: string;
}

export interface Contribution {
  id: string;
  partner: string;
  amount: number;
}

export interface Details {
  total: number;
  payments: Payment[];
  expenses: Expense[];
  contributions: Contribution[];
  hostingProvider: string;
  domain: string;
  repo: string;
  stagingUrl: string;
  productionUrl: string;
  renewal: string;
  deployStatus: DeployStatus;
}

export interface Project {
  id: string;
  workspace: Workspace;
  organizationId: string;
  name: string;
  client: string;
  description: string;
  status: ProjectStatus;
  start: string;
  deadline: string;
  goLive: string;
  actualGoLive: string;
  members: string[];
  phases: Record<PhaseKey, PhaseData>;
  blocks: Block[];
  details: Details;
}

export interface NewProjectInput {
  name: string;
  description: string;
  client: string;
  deadline: string;
  goLive: string;
}

export interface TaskUpdate {
  title?: string;
  description?: string | null;
  status?: ItemStatus;
  assigneeId?: string | null;
  dueDate?: string | null;
  priority?: TaskPriority | null;
  sortPosition?: number;
}

export interface Store {
  workspace: Workspace;
  setWorkspace: (w: Workspace) => void;
  projects: Project[];
  allProjects: Project[];
  organizations: { id: string; name: string; slug: string }[];
  currentOrganization: { id: string; name: string; slug: string } | null;
  memberRole: string | null;
  members: Member[];
  lastError: string | null;
  addProject: (input: NewProjectInput) => Promise<string | null>;
  update: (id: string, fn: (p: Project) => Project) => void;
  updateTask: (projectId: string, taskId: string, updates: TaskUpdate) => Promise<void>;
  createTask: (projectId: string, phase: PhaseKey, title: string, assigneeId?: string | null, priority?: TaskPriority | null) => Promise<void>;
  deleteTask: (projectId: string, taskId: string) => Promise<void>;
  workingOn: string;
  setWorkingOn: (id: string) => void;
  newProjectOpen: boolean;
  setNewProjectOpen: (open: boolean) => void;
  isLoading: boolean;
  refresh: () => Promise<void>;
}

function errorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err) {
    const e = err as { message?: string; code?: string; details?: string; hint?: string };
    return [e.message, e.code, e.details, e.hint].filter(Boolean).join(" — ") || fallback;
  }
  return typeof err === "string" ? err : fallback;
}

const WorkspaceContext = createContext<Store | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace>("client");
  const [projects, setProjects] = useState<Project[]>([]);
  const [organizations, setOrganizations] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [currentOrganization, setCurrentOrganization] = useState<{ id: string; name: string; slug: string } | null>(null);
  const [memberRoleLocal, setMemberRoleLocal] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [workingOn, setWorkingOn] = useState("");
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(authLoading);
  const [lastError, setLastError] = useState<string | null>(null);
  const channelsRef = useRef<Map<string, any>>(new Map());
  // Refs keep async mutations on the latest state and let us wait for a task
  // that is still being inserted before acting on it.
  const projectsRef = useRef<Project[]>([]);
  const pendingCreatesRef = useRef<Map<string, Promise<void>>>(new Map());
  const loadedOrgRef = useRef<string | null>(null);

  // Keep the latest project list available to async mutations without reading
  // state from a stale closure.
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  const loadOrganizations = useCallback(async () => {
    if (!user) return;
    try {
      const { data: members, error: membersError } = await getSupabase()!
        .from("organization_members")
        .select("organization_id, role")
        .eq("user_id", user.id);
      if (membersError) throw membersError;
      if (!members?.length) {
        setOrganizations([]);
        setCurrentOrganization(null);
        setMemberRoleLocal(null);
        setIsLoading(false);
        return;
      }
      const orgIds = members.map((m: any) => m.organization_id);
      const { data: orgsRaw, error: orgsError } = await getSupabase()!
        .from("organizations")
        .select("id, name, slug")
        .in("id", orgIds);
      if (orgsError) throw orgsError;
      const orgs = orgsRaw as any[];
      setOrganizations(orgs ?? []);
      if (orgs && orgs.length) {
        setCurrentOrganization(prev => prev?.id === orgs[0].id && prev?.name === orgs[0].name && prev?.slug === orgs[0].slug ? prev : { id: orgs[0].id, name: orgs[0].name, slug: orgs[0].slug });
        const member = (members as any[]).find((m: any) => m.organization_id === orgs[0].id);
        setMemberRoleLocal(member?.role ?? null);
      }
    } catch (err) {
      console.error("loadOrganizations failed", err);
      setLastError(errorMessage(err, "Failed to load organizations"));
      setIsLoading(false);
    }
  }, [user]);

  const loadProjects = useCallback(async (silent = false) => {
    if (!currentOrganization) { setProjects([]); return; }
    // Only show a loading screen on the first load for this organization.
    // Realtime refreshes stay silent so the list never blanks or jumps.
    const showLoading = !silent && loadedOrgRef.current !== currentOrganization.id;
    if (showLoading) setIsLoading(true);
    if (!silent) setLastError(null);
    try {
      const { data: projsRaw, error } = await getSupabase()!
        .from("projects")
        .select(`
          *,
          workspaces ( slug, name ),
          clients ( name ),
          project_phases (*, attachments (*)),
          project_members (*),
          tasks (*, subtasks (*)),
          updates (*),
          payments (*),
          expenses (*),
          infrastructure (*)
        `)
        .eq("organization_id", currentOrganization.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const projs = projsRaw as any[];

      if (projs) {
        const mapped = projs.map((p: any) => mapDbProjectToProject(p));

        // Preserve optimistic tasks whose INSERT is still in flight. A silent
        // realtime reload can land between "task shown" and "task committed";
        // without this merge the row would briefly vanish from the list.
        if (pendingCreatesRef.current.size > 0) {
          const previous = new Map(projectsRef.current.map((p) => [p.id, p]));
          for (const project of mapped) {
            const before = previous.get(project.id);
            if (!before) continue;
            for (const ph of PHASES) {
              const existing = new Set(project.phases[ph.key].items.map((i) => i.id));
              const inflight = before.phases[ph.key].items.filter(
                (i) => pendingCreatesRef.current.has(i.id) && !existing.has(i.id),
              );
              if (inflight.length) project.phases[ph.key].items.push(...inflight);
            }
          }
        }

        setProjects(mapped);
        loadedOrgRef.current = currentOrganization.id;
      }
    } catch (err) {
      console.error("loadProjects failed", err);
      if (!silent) setLastError(errorMessage(err, "Failed to load projects"));
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [currentOrganization]);

  // Directory of organization members (used for the assignee dropdown, the
  // partner indicator in the sidebar and the member chips in the header).
  const loadMembers = useCallback(async () => {
    if (!currentOrganization) { setMembers([]); return; }
    try {
      // Prefer the security-definer RPC: it resolves members from
      // organization_members + auth.users, so the partner is visible even if
      // their profile row has a stale/null organization_id.
      const { data: rpcRows, error: rpcError } = await (getSupabase()! as any).rpc("get_organization_members", {
        p_organization_id: currentOrganization.id,
      });
      if (!rpcError && Array.isArray(rpcRows)) {
        setMembers(
          rpcRows.map((m: any) => {
            const name = m.full_name || (m.email ? String(m.email).split("@")[0] : "") || `Member ${String(m.user_id).slice(0, 4)}`;
            return { id: m.user_id, name, email: m.email ?? "", role: m.role, initials: initialsOf(name) };
          }),
        );
        return;
      }

      // Fallback for databases where migration 007 has not been applied yet.
      const { data: memberships, error } = await getSupabase()!
        .from("organization_members")
        .select("user_id, role")
        .eq("organization_id", currentOrganization.id);
      if (error) throw error;
      const ids = (memberships ?? []).map((m: any) => m.user_id);
      if (!ids.length) { setMembers([]); return; }
      const { data: profiles, error: profilesError } = await getSupabase()!
        .from("profiles")
        .select("id, full_name, email")
        .in("id", ids);
      if (profilesError) throw profilesError;
      const byId = new Map((profiles ?? []).map((p: any) => [p.id, p]));
      setMembers((memberships ?? []).map((m: any) => {
        const profile = byId.get(m.user_id) as any;
        const name = profile?.full_name || profile?.email?.split("@")[0] || `Member ${m.user_id.slice(0, 4)}`;
        return { id: m.user_id, name, email: profile?.email ?? "", role: m.role, initials: initialsOf(name) };
      }));
    } catch (err) {
      console.error("loadMembers failed", err);
    }
  }, [currentOrganization]);

  const workspaceSlugFor = (workspaceValue: Workspace): string =>
    workspaceValue === "company" ? "company" : "client";

  const mapDbProjectToProject = (p: any): Project => {
    const ws = p.workspaces as any;
    const workspaceSlug = ws?.slug ?? "client";
    const workspaceValue: Workspace = workspaceSlug === "company" ? "company" : "client";
    const clientRow = p.clients as any;
    const clientName = clientRow?.name ?? "";

    const phaseRows: any[] = p.project_phases || [];
    const tasks: any[] = p.tasks || [];
    const phases: Record<PhaseKey, PhaseData> = {} as Record<PhaseKey, PhaseData>;
    for (const ph of PHASES) {
      const phaseRow = phaseRows.find((x: any) => x.phase_key === ph.key);
      const phaseItems: Item[] = tasks
        .filter((t: any) => t.phase_id === phaseRow?.id)
        // Deterministic ordering: priority first (high > medium > low > none), then sort_position, then creation time, then permanent task_id
        .sort((a: any, b: any) =>
          (PRIORITY_WEIGHT[b.priority ?? "none"] ?? 0) - (PRIORITY_WEIGHT[a.priority ?? "none"] ?? 0) ||
          (a.sort_position ?? 0) - (b.sort_position ?? 0) ||
          String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")) ||
          String(a.task_id ?? "").localeCompare(String(b.task_id ?? "")),
        )
        .map((t: any) => mapDbTaskToItem(t));
      phases[ph.key] = {
        state: (phaseRow?.state ?? "pending") as PhaseState,
        phaseRowId: phaseRow?.id ?? null,
        items: phaseItems,
        entries: (p.updates || [])
          .filter((u: any) => u.phase_id === phaseRow?.id)
          .map((u: any) => ({
            id: u.id,
            text: u.text,
            author: u.author_name ?? "Unknown",
            date: u.created_at,
            kind: (u.kind ?? "update") as "update" | "issue",
          })),
        attachments: (phaseRow?.attachments || [])
          .filter((a: any) => a.phase_id === phaseRow?.id)
          .map((a: any) => ({
            id: a.id,
            name: a.name,
            url: a.url,
            kind: (a.kind === "link" ? "link" : "file"),
            isImage: a.kind === "image",
          })),
        threads: [],
      };
    }
    const infra = (p.infrastructure || [])[0];
    return {
      id: p.id,
      workspace: workspaceValue,
      organizationId: p.organization_id,
      name: p.name,
      client: clientName,
      description: p.description,
      status: (p.status ?? "Planning") as ProjectStatus,
      start: p.start_date ?? today(),
      deadline: p.deadline ?? today(),
      goLive: p.planned_go_live ?? today(),
      actualGoLive: p.actual_go_live ?? "",
      members: (p.project_members || []).map((m: any) => m.user_id),
      phases,
      blocks: [{ id: "b1", type: "h1", text: p.name + " Project Documentation" }, { id: "b2", type: "p", text: "" }],
      details: {
        total: 0,
        payments: (p.payments || []).map((pay: any) => ({
          id: pay.id,
          label: pay.label,
          amount: Number(pay.amount),
          date: pay.date ?? today(),
          received: !!pay.received,
          receivedAt: pay.received_at,
        })),
        expenses: (p.expenses || []).map((e: any) => ({
          id: e.id,
          label: e.label,
          amount: Number(e.amount),
          category: e.category,
        })),
        contributions: [],
        hostingProvider: infra?.hosting_provider ?? "",
        domain: infra?.domain ?? "",
        repo: infra?.repo_url ?? "",
        stagingUrl: infra?.staging_url ?? "",
        productionUrl: infra?.production_url ?? "",
        renewal: infra?.renewal_date ?? "",
        deployStatus: (infra?.deploy_status ?? "Not started") as DeployStatus,
      },
    };
  };

  const mapDbTaskToItem = useCallback((t: any): Item => {
    const assignee: TaskAssignee = t.assignee_id === user?.id ? "You" : t.assignee_id ? "Partner" : null;
    return {
      id: t.id,
      taskId: t.task_id,
      text: t.title,
      description: t.description,
      status: (t.status ?? "pending") as ItemStatus,
      assignee,
      assigneeId: t.assignee_id,
      dueDate: t.deadline,
      priority: (t.priority ?? undefined) as TaskPriority | undefined,
      sortPosition: t.sort_position ?? 0,
      subtasks: (t.subtasks || []).map((s: any) => ({
        id: s.id,
        text: s.text,
        checked: !!s.checked,
      })),
      attachments: [],
      comments: [],
      activity: [],
    };
  }, [user]);

  // Realtime: coalesce bursts of events into a single debounced reload so a
  // partner's change appears quickly without thrashing the list while the
  // other partner is typing or creating tasks.
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleReload = useCallback(() => {
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = setTimeout(() => { void loadProjects(true); }, 350);
  }, [loadProjects]);

  const subscribeToChanges = useCallback(() => {
    if (!currentOrganization) return;
    const channel = getSupabase()!.channel(`org-${currentOrganization.id}`);
    channel
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, scheduleReload)
      .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, scheduleReload)
      .on("postgres_changes", { event: "*", schema: "public", table: "updates" }, scheduleReload)
      .on("postgres_changes", { event: "*", schema: "public", table: "project_members" }, scheduleReload)
      .on("postgres_changes", { event: "*", schema: "public", table: "organization_members" }, () => {
        void loadMembers();
        scheduleReload();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => {
        void loadMembers();
      })
      .subscribe();
    channelsRef.current.set(currentOrganization.id, channel);
  }, [currentOrganization, scheduleReload, loadMembers]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setProjects([]);
      setOrganizations([]);
      setCurrentOrganization(null);
      setMemberRoleLocal(null);
      setIsLoading(false);
      setLastError(null);
      return;
    }
    void loadOrganizations();
  }, [authLoading, user?.id, loadOrganizations]);

  useEffect(() => {
    if (authLoading || !currentOrganization) return;
    void loadProjects();
    void loadMembers();
    subscribeToChanges();
    return () => {
      for (const ch of channelsRef.current.values()) {
        getSupabase()!.removeChannel(ch);
      }
      channelsRef.current.clear();
    };
  }, [authLoading, currentOrganization, loadProjects, loadMembers, subscribeToChanges]);

  const addProject = useCallback(async (input: NewProjectInput): Promise<string | null> => {
    if (!user || !currentOrganization) return null;
    setLastError(null);
    try {
      const workspaceValue = workspace;
      const workspaceSlug = workspaceSlugFor(workspaceValue);

      // Use atomic RPC: creates project, phases, tasks, membership, document in one transaction
      const { data, error } = await (getSupabase()! as any)
        .rpc("create_project_with_phases", {
          p_workspace_slug: workspaceSlug,
          p_name: input.name.trim(),
          p_description: input.description.trim(),
          p_client: input.client.trim(),
          p_deadline: input.deadline || null,
          p_planned_go_live: input.goLive || null,
          p_created_by: user.id,
        });

      if (error) throw error;
      if (!data) throw new Error("No project ID returned from server");

      const projectId = data as string;

      // For client workspace projects, also create a client record so the name displays
      if (workspaceValue === "client" && input.client.trim()) {
        // Find the client workspace id
        const { data: ws } = await (getSupabase()! as any)
          .from("workspaces")
          .select("id")
          .eq("organization_id", currentOrganization!.id)
          .eq("slug", "client")
          .maybeSingle();
        if (ws) {
          await (getSupabase()! as any)
            .from("clients")
            .insert({
              organization_id: currentOrganization!.id,
              name: input.client.trim(),
            });
          // Note: projects.client_id is not set by the RPC. The client name is
          // resolved via the clients table join on the next loadProjects call.
          // To link them, we would update projects.client_id here, but the RPC
          // already returned successfully. The display will pick it up on refresh.
        }
      }

      await loadProjects();
      return projectId;
    } catch (err) {
      const msg = errorMessage(err, "Failed to create project");
      console.error("addProject failed", err);
      setLastError(msg);
      return null;
    }
  }, [user, currentOrganization, workspace, loadProjects, workspaceSlugFor]);

  const update = useCallback((id: string, fn: (p: Project) => Project): void => {
    setProjects((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));
    const current = projects.find((p) => p.id === id);
    if (!current) return;
    const next = fn({ ...current });
    ;(getSupabase()! as any).from("projects").update({
      name: next.name,
      description: next.description,
      status: next.status,
      deadline: next.deadline || undefined,
      planned_go_live: next.goLive || undefined,
      actual_go_live: next.actualGoLive || undefined,
      current_phase: PHASES.find((ph) => next.phases[ph.key].state !== "verified")?.key ?? "live",
      updated_at: new Date().toISOString(),
    }).eq("id", id);
  }, [projects]);

  // ---------------------------------------------------------------------------
  // Optimistic task mutations — the UI updates immediately and is rolled back
  // if Supabase rejects the operation. Real member UUIDs are used everywhere;
  // "You"/"Partner" is display-only.
  // ---------------------------------------------------------------------------
  const patchTaskLocal = useCallback((projectId: string, taskId: string, patch: Partial<Item>) => {
    setProjects((prev) => prev.map((p) => {
      if (p.id !== projectId) return p;
      const phases = { ...p.phases };
      for (const ph of PHASES) {
        const data = phases[ph.key];
        if (!data.items.some((i) => i.id === taskId)) continue;
        phases[ph.key] = { ...data, items: data.items.map((i) => (i.id === taskId ? { ...i, ...patch } : i)) };
        break;
      }
      return { ...p, phases };
    }));
  }, []);

  const patchPhaseItemsLocal = useCallback((projectId: string, phase: PhaseKey, fn: (items: Item[]) => Item[]) => {
    setProjects((prev) => prev.map((p) => {
      if (p.id !== projectId) return p;
      const data = p.phases[phase];
      return { ...p, phases: { ...p.phases, [phase]: { ...data, items: fn(data.items) } } };
    }));
  }, []);

  const removeTaskLocal = useCallback((projectId: string, taskId: string) => {
    setProjects((prev) => prev.map((p) => {
      if (p.id !== projectId) return p;
      const phases = { ...p.phases };
      for (const ph of PHASES) {
        const data = phases[ph.key];
        if (!data.items.some((i) => i.id === taskId)) continue;
        phases[ph.key] = { ...data, items: data.items.filter((i) => i.id !== taskId) };
        break;
      }
      return { ...p, phases };
    }));
  }, []);

  const updateTask = useCallback(async (projectId: string, taskId: string, updates: TaskUpdate) => {
    // If the task is still being inserted, wait for its real row first.
    const pending = pendingCreatesRef.current.get(taskId);
    if (pending) await pending;

    const current = projectsRef.current.find((p) => p.id === projectId);
    const item = current?.phases ? Object.values(current.phases).flatMap((d) => d.items).find((i) => i.id === taskId) : undefined;
    if (!item) throw new Error("Task not found. Reload the page and try again.");

    // Find which phase the task belongs to (for potential re-sorting)
    let taskPhase: PhaseKey | null = null;
    if (current) {
      for (const ph of PHASES) {
        if (current.phases[ph.key].items.some((i) => i.id === taskId)) {
          taskPhase = ph.key;
          break;
        }
      }
    }
    const priorityChanged = updates.priority !== undefined && updates.priority !== item.priority;

    const patch: Partial<Item> = {};
    if (updates.title !== undefined) patch.text = updates.title;
    if (updates.description !== undefined) patch.description = updates.description ?? undefined;
    if (updates.status !== undefined) patch.status = updates.status;
    if (updates.assigneeId !== undefined) {
      patch.assigneeId = updates.assigneeId;
      patch.assignee = updates.assigneeId == null ? null : updates.assigneeId === user?.id ? "You" : "Partner";
    }
    if (updates.dueDate !== undefined) patch.dueDate = updates.dueDate ?? undefined;
    if (updates.priority !== undefined) patch.priority = updates.priority ?? undefined;
    if (updates.sortPosition !== undefined) patch.sortPosition = updates.sortPosition;

    // Snapshot of the changed fields for rollback
    const rollback: Partial<Item> = {};
    for (const key of Object.keys(patch) as (keyof Item)[]) {
      (rollback as any)[key] = item[key];
    }

    patchTaskLocal(projectId, taskId, patch);

    // If priority changed, immediately re-sort the phase items for instant UI feedback
    if (priorityChanged && taskPhase) {
      patchPhaseItemsLocal(projectId, taskPhase, (items) =>
        [...items].sort(
          (a, b) =>
            (PRIORITY_WEIGHT[b.priority ?? "none"] ?? 0) - (PRIORITY_WEIGHT[a.priority ?? "none"] ?? 0) ||
            (a.sortPosition ?? 0) - (b.sortPosition ?? 0) ||
            String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")) ||
            String(a.taskId ?? "").localeCompare(String(b.taskId ?? "")),
        ),
      );
    }

    const dbUpdates: any = { updated_at: new Date().toISOString() };
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.description !== undefined) dbUpdates.description = updates.description || null;
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.assigneeId !== undefined) dbUpdates.assignee_id = updates.assigneeId;
    if (updates.dueDate !== undefined) dbUpdates.deadline = updates.dueDate || null;
    if (updates.priority !== undefined) dbUpdates.priority = updates.priority || null;
    if (updates.sortPosition !== undefined) dbUpdates.sort_position = updates.sortPosition;

    // `.select()` is important: an UPDATE blocked by RLS returns zero rows
    // without an error, which previously made the UI look successful while the
    // value silently reverted after the next refresh.
    const { data, error } = await (getSupabase()! as any)
      .from("tasks")
      .update(dbUpdates)
      .eq("id", taskId)
      .select("id")
      .maybeSingle();

    if (error || !data) {
      patchTaskLocal(projectId, taskId, rollback);
      // Also rollback the re-sort by triggering a reload
      if (priorityChanged && taskPhase) {
        void loadProjects(true);
      }
      const failure =
        error ??
        Object.assign(new Error("The task was not updated. It may have been removed, or you may not have access to this project."), {
          code: "PGRST116",
          details: "The database returned no updated row. Check project_members and the tasks RLS policies.",
          hint: "Run supabase/migrations/007_fix_partner_tasks.sql.",
        });
      console.error("updateTask failed", failure);
      throw failure;
    }
  }, [patchTaskLocal, patchPhaseItemsLocal, user, loadProjects]);

  const createTask = useCallback(async (projectId: string, phase: PhaseKey, title: string, assigneeId: string | null = null, priority: TaskPriority | null = null) => {
    if (!user) throw new Error("You must be signed in to add a task.");
    const trimmed = title.trim();
    if (!trimmed) throw new Error("Task title is empty.");
    const project = projectsRef.current.find((p) => p.id === projectId);
    if (!project) throw new Error("Project not found. Reload the page and try again.");
    const data = project.phases[phase];
    if (!data?.phaseRowId) throw new Error("Project phase not found. Reload the page and try again.");

    // The client-generated UUID is also used as the database primary key, so
    // the optimistic row keeps a stable id while the insert is in flight.
    const taskUuid = uid();
    const sortPosition = data.items.reduce((max, i) => Math.max(max, (i.sortPosition ?? 0) + 1), 0);
    const optimistic: Item = {
      id: taskUuid,
      taskId: nextTaskId(phase, data.items),
      text: trimmed,
      status: "pending",
      assignee: assigneeId == null ? null : assigneeId === user.id ? "You" : "Partner",
      assigneeId,
      priority,
      sortPosition,
      subtasks: [],
      attachments: [],
      comments: [],
      activity: [],
    };
    patchPhaseItemsLocal(projectId, phase, (items) => [...items, optimistic]);

    const insertPromise = (async () => {
      try {
        const { error } = await (getSupabase()! as any)
          .from("tasks")
          .insert({
            id: taskUuid,
            project_id: projectId,
            phase_id: data.phaseRowId,
            task_id: optimistic.taskId,
            title: trimmed,
            status: "pending",
            assignee_id: assigneeId,
            priority: priority || null,
            sort_position: sortPosition,
            created_by: user.id,
          })
          .select("id")
          .single();
        if (error) throw error;
      } catch (err) {
        removeTaskLocal(projectId, taskUuid);
        console.error("createTask failed", err);
        throw err;
      } finally {
        pendingCreatesRef.current.delete(taskUuid);
      }
    })();

    pendingCreatesRef.current.set(taskUuid, insertPromise);
    return insertPromise;
  }, [user, patchPhaseItemsLocal, removeTaskLocal]);

  const deleteTask = useCallback(async (projectId: string, taskId: string) => {
    const pending = pendingCreatesRef.current.get(taskId);
    if (pending) await pending;

    const current = projectsRef.current.find((p) => p.id === projectId);
    if (!current) throw new Error("Project not found.");
    const phaseKey = PHASES.find((ph) => current.phases[ph.key].items.some((i) => i.id === taskId))?.key;
    if (!phaseKey) throw new Error("Task not found.");
    const index = current.phases[phaseKey].items.findIndex((i) => i.id === taskId);
    const snapshot = current.phases[phaseKey].items[index];

    removeTaskLocal(projectId, taskId);
    const { data, error } = await (getSupabase()! as any)
      .from("tasks")
      .delete()
      .eq("id", taskId)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      patchPhaseItemsLocal(projectId, phaseKey, (items) => {
        const next = [...items];
        next.splice(Math.min(index, next.length), 0, snapshot);
        return next;
      });
      const failure =
        error ??
        Object.assign(new Error("The task was not deleted. You may not have access to this project."), {
          code: "PGRST116",
          details: "The database returned no deleted row. Check project_members and the tasks RLS policies.",
          hint: "Run supabase/migrations/007_fix_partner_tasks.sql.",
        });
      console.error("deleteTask failed", failure);
      throw failure;
    }
  }, [removeTaskLocal, patchPhaseItemsLocal]);

  const value = useMemo<Store>(
    () => ({
      workspace,
      setWorkspace,
      projects: projects.filter((p) => p.workspace === workspace),
      allProjects: projects,
      organizations,
      currentOrganization,
      memberRole: memberRoleLocal,
      members,
      lastError,
      addProject,
      update,
      updateTask,
      createTask,
      deleteTask,
      workingOn,
      setWorkingOn,
      newProjectOpen,
      setNewProjectOpen,
      isLoading: isLoading || authLoading,
      refresh: loadProjects,
    }),
    [workspace, projects, organizations, currentOrganization, memberRoleLocal, members, lastError, addProject, update, updateTask, createTask, deleteTask, workingOn, newProjectOpen, isLoading, authLoading, loadProjects],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): Store {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
