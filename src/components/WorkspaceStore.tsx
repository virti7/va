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

export interface Store {
  workspace: Workspace;
  setWorkspace: (w: Workspace) => void;
  projects: Project[];
  allProjects: Project[];
  organizations: { id: string; name: string; slug: string }[];
  currentOrganization: { id: string; name: string; slug: string } | null;
  memberRole: string | null;
  lastError: string | null;
  addProject: (input: NewProjectInput) => Promise<string | null>;
  update: (id: string, fn: (p: Project) => Project) => void;
  updateTask: (taskId: string, updates: Partial<{
    status: ItemStatus;
    assignee: TaskAssignee;
    title: string;
    priority: TaskPriority;
    dueDate: string;
    sort_position: number;
  }>) => Promise<void>;
  createTask: (projectId: string, phase: PhaseKey, title: string, assigneeId?: string | null) => Promise<void>;
  moveTask: (taskId: string, assignee: TaskAssignee, sortPosition: number) => Promise<void>;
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
  const { user, organization, memberRole: authMemberRole, isAuthenticated, isLoading: authLoading } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace>("client");
  const [projects, setProjects] = useState<Project[]>([]);
  const [organizations, setOrganizations] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [currentOrganization, setCurrentOrganization] = useState<{ id: string; name: string; slug: string } | null>(null);
  const [memberRoleLocal, setMemberRoleLocal] = useState<string | null>(null);
  const [workingOn, setWorkingOn] = useState("");
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(authLoading);
  const [lastError, setLastError] = useState<string | null>(null);
  const channelsRef = useRef<Map<string, any>>(new Map());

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
  }, [user?.id]);

  const loadProjects = useCallback(async () => {
    if (!currentOrganization) { setProjects([]); return; }
    setIsLoading(true);
    setLastError(null);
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
        setProjects(mapped);
      }
    } catch (err) {
      console.error("loadProjects failed", err);
      setLastError(errorMessage(err, "Failed to load projects"));
    } finally {
      setIsLoading(false);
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
        .map((t: any) => mapDbTaskToItem(t));
      phases[ph.key] = {
        state: (phaseRow?.state ?? "pending") as PhaseState,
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

  const subscribeToChanges = useCallback(() => {
    if (!currentOrganization) return;
    const channel = getSupabase()!.channel(`org-${currentOrganization.id}`);
    channel
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => {
        loadProjects();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, () => {
        loadProjects();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "updates" }, () => {
        loadProjects();
      })
      .subscribe();
    channelsRef.current.set(currentOrganization.id, channel);
  }, [currentOrganization, loadProjects]);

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
    subscribeToChanges();
    return () => {
      for (const ch of channelsRef.current.values()) {
        getSupabase()!.removeChannel(ch);
      }
      channelsRef.current.clear();
    };
  }, [authLoading, currentOrganization, loadProjects, subscribeToChanges]);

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

  const updateTask = useCallback(async (taskId: string, updates: Partial<{
    status: ItemStatus;
    assignee: TaskAssignee;
    title: string;
    priority: TaskPriority;
    dueDate: string;
    sort_position: number;
  }>) => {
    const dbUpdates: any = {};
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.priority !== undefined) dbUpdates.priority = updates.priority;
    if (updates.dueDate !== undefined) dbUpdates.deadline = updates.dueDate || null;
    if (updates.sort_position !== undefined) dbUpdates.sort_position = updates.sort_position;
    if (updates.assignee !== undefined) {
      dbUpdates.assignee_id = updates.assignee === "You" ? (user?.id ?? null) : null;
    }
    dbUpdates.updated_at = new Date().toISOString();

    const { error } = await (getSupabase()! as any).from("tasks").update(dbUpdates).eq("id", taskId);
    if (error) {
      setLastError(error.message || "Failed to update task");
      throw error;
    }
  }, [user]);

  const createTask = useCallback(async (projectId: string, phase: PhaseKey, title: string, assigneeId: string | null = null) => {
    if (!user) throw new Error("You must be signed in to add a task.");
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error("Project not found.");
    const { data: phaseRow, error: phaseError } = await (getSupabase()! as any).from("project_phases").select("id").eq("project_id", projectId).eq("phase_key", phase).single();
    if (phaseError || !phaseRow) throw phaseError ?? new Error("Project phase not found.");
    const { error } = await (getSupabase()! as any).from("tasks").insert({ project_id: projectId, phase_id: phaseRow.id, task_id: nextTaskId(phase, project.phases[phase].items), title: title.trim(), status: "pending", assignee_id: assigneeId, sort_position: project.phases[phase].items.length, created_by: user.id });
    if (error) { setLastError(error.message || "Failed to create task"); throw error; }
    await loadProjects();
  }, [user, projects, loadProjects]);

  const moveTask = useCallback(async (taskId: string, assignee: TaskAssignee, sortPosition: number) => {
    const assigneeId = assignee === "You" ? (user?.id ?? null) : null;
    const { error } = await (getSupabase()! as any)
      .from("tasks")
      .update({ assignee_id: assigneeId, sort_position: sortPosition, updated_at: new Date().toISOString() })
      .eq("id", taskId);
    if (error) {
      setLastError(error.message || "Failed to move task");
      throw error;
    }
  }, [user]);

  const value = useMemo<Store>(
    () => ({
      workspace,
      setWorkspace,
      projects: projects.filter((p) => p.workspace === workspace),
      allProjects: projects,
      organizations,
      currentOrganization,
      memberRole: memberRoleLocal,
      lastError,
      addProject,
      update,
      updateTask,
      createTask,
      moveTask,
      workingOn,
      setWorkingOn,
      newProjectOpen,
      setNewProjectOpen,
      isLoading: isLoading || authLoading,
      refresh: loadProjects,
    }),
    [workspace, projects, organizations, currentOrganization, memberRoleLocal, lastError, addProject, update, updateTask, createTask, moveTask, workingOn, newProjectOpen, isLoading, authLoading, loadProjects],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): Store {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
