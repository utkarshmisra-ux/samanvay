import type { LoadedWedding } from "./weddingLoader";
import { saveSupabaseMilestone } from "./milestoneService";
import { updateSupabaseWedding } from "./weddingService";
import { saveSupabaseTask, deleteSupabaseTask } from "./taskService";
import { saveWeddingVendor, deleteWeddingVendor, saveVendorPayment, deleteVendorPayment } from "./weddingVendorService";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  ChatMessage,
  Milestone,
  Payment,
  Quote,
  Session,
  Task,
  User,
  Vendor,
  VendorProfile,
  Wedding,
} from "./types";
import { makeMarketSeed } from "./marketSeed";
import { makeSeed, DEMO_USERS } from "./seed";

type WorkspaceData = Pick<
  State,
  | "weddings"
  | "milestones"
  | "tasks"
  | "vendors"
  | "chats"
  | "coupleWeddingId"
  | "userWedding"
  | "vendorProfiles"
  | "quotes"
>;

interface State {
  cloudVendor: VendorProfile | null;
  demoWorkspace: WorkspaceData | null;
  ready: boolean;
  supabaseAuthReady: boolean;
  session: Session | null;

  supabaseSession: {
    id: string;
    email: string;
    name: string;
    role: "couple" | "planner" | "vendor";
    emailConfirmed?: boolean;
  } | null;

  users: User[];
  weddings: Wedding[];
  milestones: Milestone[];
  tasks: Task[];
  vendors: Vendor[];
  chats: Record<string, ChatMessage[]>;
  coupleWeddingId: string | null;

  /** Per-couple-user wedding mapping (new signups get their own). */
  userWedding: Record<string, string>;

  vendorProfiles: VendorProfile[];
  quotes: Quote[];
}

interface Actions {
  setCloudVendor: (
    profile: VendorProfile | null,
    session: NonNullable<State["supabaseSession"]>,
  ) => void;
  setVendorCatalog: (
    profiles: VendorProfile[],
    session: NonNullable<State["supabaseSession"]>,
  ) => void;
  init: () => void;
  loadCloudWedding: (data: LoadedWedding) => void;
  loadPlannerWeddings: (data: LoadedWedding[]) => void;
  setSupabaseAuthReady: (ready: boolean) => void;
  setSupabaseSession: (session: State["supabaseSession"]) => void;
  resetDemo: () => void;
  login: (email: string, password: string) => Session | null;
  signup: (u: User) => Session | null;
  logout: () => void;
  addWedding: (w: Wedding, m: Milestone[], t: Task[]) => void;
  updateWedding: (id: string, p: Partial<Wedding>) => Promise<void>;
  upsertTask: (t: Task) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  upsertMilestone: (m: Milestone) => Promise<void>;
  upsertVendor: (v: Vendor) => Promise<void>;
  deleteVendor: (id: string) => Promise<void>;
  upsertVendorPayment: (vendorId: string, payment: Payment) => Promise<void>;
  removeVendorPayment: (vendorId: string, paymentId: string) => Promise<void>;
  pushChat: (weddingId: string, m: ChatMessage) => void;
  updateChat: (weddingId: string, id: string, p: Partial<ChatMessage>) => void;
  upsertProfile: (p: VendorProfile) => void;
  upsertQuote: (q: Quote) => void;
}

const empty: WorkspaceData = {
  weddings: [],
  milestones: [],
  tasks: [],
  vendors: [],
  chats: {},
  coupleWeddingId: null,
  userWedding: {},
  vendorProfiles: [],
  quotes: [],
};

function workspaceSnapshot(state: State): WorkspaceData {
  return Object.fromEntries(
    Object.keys(empty).map((key) => [key, state[key as keyof WorkspaceData]]),
  ) as WorkspaceData;
}

function assertWritableWedding(state: State, weddingId: string) {
  if (!state.weddings.some((w) => w.id === weddingId))
    throw new Error("Wedding is not loaded or authorized");
}

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      cloudVendor: null,
      setCloudVendor: (profile, session) => {
        if (get().supabaseSession !== session || session.role !== "vendor")
          throw new Error("Account changed during vendor operation");
        set({ cloudVendor: profile });
      },
      setVendorCatalog: (profiles, session) => {
        if (get().supabaseSession !== session || session.role === "vendor")
          throw new Error("Account changed during discovery");
        set({ vendorProfiles: profiles });
      },
      demoWorkspace: null,
      ready: false,
      supabaseAuthReady: false,
      session: null,
      supabaseSession: null,

      setSupabaseAuthReady: (ready) => {
        set({ supabaseAuthReady: ready });
      },

      setSupabaseSession: (session) => {
        const state = get();
        if (
          state.supabaseSession?.id === session?.id &&
          state.supabaseSession?.role === session?.role
        ) {
          if (session && state.supabaseSession?.emailConfirmed !== session.emailConfirmed)
            set({ supabaseSession: session });
          return;
        }
        if (session) {
          const demoWorkspace = state.demoWorkspace ?? workspaceSnapshot(state);
          set({
            ...empty,
            cloudVendor: null,
            demoWorkspace,
            supabaseSession: session,
            session: null,
          });
        } else {
          set({
            ...(state.demoWorkspace ?? {}),
            demoWorkspace: null,
            cloudVendor: null,
            supabaseSession: null,
            session: null,
          });
        }
      },

      users: DEMO_USERS,
      ...empty,

      init: () => {
        if (get().supabaseSession) {
          set({ ready: true });
          return;
        }
        if (!get().weddings.length) {
          const s = makeSeed();
          set({
            ...s,
            userWedding: {
              [DEMO_USERS[0].email]: s.coupleWeddingId,
            },
          });
        }

        if (!get().vendorProfiles?.length) {
          set(makeMarketSeed(get().weddings));
        }

        set({ ready: true });
      },

      resetDemo: () => {
        if (get().supabaseSession) return;
        const s = makeSeed();

        set({
          ...s,
          ...makeMarketSeed(s.weddings),
          chats: {},
          users: DEMO_USERS,
          userWedding: {
            [DEMO_USERS[0].email]: s.coupleWeddingId,
          },
        });

        const sess = get().session;

        if (sess && sess.role === "couple") {
          set({
            coupleWeddingId: get().userWedding[sess.email] ?? null,
          });
        }
      },

      login: (email, password) => {
        if (get().supabaseSession) return null;
        // Self-heal: ensure demo accounts exist.
        const missing = DEMO_USERS.filter(
          (d) => !get().users.some((x) => x.email.toLowerCase() === d.email),
        );

        if (missing.length) {
          set({
            users: [
              ...get().users.filter((x) => !DEMO_USERS.some((d) => d.email === x.email)),
              ...DEMO_USERS,
            ],
          });
        }

        if (
          !get().weddings.length ||
          (DEMO_USERS[0].email.toLowerCase() === email.toLowerCase() &&
            !get().userWedding[DEMO_USERS[0].email])
        ) {
          const s = makeSeed();

          set({
            ...s,
            userWedding: {
              ...get().userWedding,
              [DEMO_USERS[0].email]: s.coupleWeddingId,
            },
          });
        }

        if (
          !get().vendorProfiles?.length ||
          (email.toLowerCase() === DEMO_USERS[2].email &&
            !get().vendorProfiles.some((p) => p.ownerEmail === DEMO_USERS[2].email))
        ) {
          set(makeMarketSeed(get().weddings));
        }

        const u = get().users.find(
          (x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password,
        );

        if (!u) return null;

        const session = {
          email: u.email,
          name: u.name,
          role: u.role,
        };

        set({
          session,
          coupleWeddingId:
            u.role === "couple" ? (get().userWedding[u.email] ?? null) : get().coupleWeddingId,
        });

        return session;
      },

      signup: (u) => {
        // This action creates local demo accounts only, never Supabase users.
        if (get().supabaseSession) {
          throw new Error("Sign out of your cloud account before creating a local demo account");
        }
        if (get().users.some((x) => x.email.toLowerCase() === u.email.toLowerCase())) {
          return null;
        }

        const session = {
          email: u.email,
          name: u.name,
          role: u.role,
        };

        set({
          users: [...get().users, u],
          session,
          coupleWeddingId: u.role === "couple" ? null : get().coupleWeddingId,
        });

        return session;
      },

      logout: () => set({ session: null }),

      loadCloudWedding: ({ wedding, milestones, tasks, vendors = [] }) => {
        set((state) => ({
          weddings: [...state.weddings.filter((w) => w.id !== wedding.id), wedding],
          milestones: [
            ...state.milestones.filter((m) => m.weddingId !== wedding.id),
            ...milestones,
          ],
          tasks: [...state.tasks.filter((t) => t.weddingId !== wedding.id), ...tasks],
          vendors: [...state.vendors.filter((v) => v.weddingId !== wedding.id), ...vendors],
          coupleWeddingId: wedding.owner === "couple" ? wedding.id : state.coupleWeddingId,
        }));
      },
      loadPlannerWeddings: (data) => {
        set({
          weddings: data.map((d) => d.wedding),
          milestones: data.flatMap((d) => d.milestones),
          tasks: data.flatMap((d) => d.tasks),
          vendors: data.flatMap((d) => d.vendors ?? []),
        });
      },
      addWedding: (w, m, t) => {
        const s = get();

        const patch: Partial<State> = {
          weddings: [...s.weddings, w],
          milestones: [...s.milestones, ...m],
          tasks: [...s.tasks, ...t],
        };

        if (w.owner === "couple" && s.session) {
          patch.coupleWeddingId = w.id;
          patch.userWedding = {
            ...s.userWedding,
            [s.session.email]: w.id,
          };
        }

        set(patch);
      },

      updateWedding: async (id, changes) => {
        const state = get();
        assertWritableWedding(state, id);

        if (state.supabaseSession) {
          await updateSupabaseWedding(id, changes);
          if (get().supabaseSession !== state.supabaseSession)
            throw new Error("Account changed during save");
        }

        set((current) => ({
          weddings: current.weddings.map((w) => (w.id === id ? { ...w, ...changes } : w)),
        }));
      },

      upsertTask: async (task) => {
        const state = get();
        assertWritableWedding(state, task.weddingId);
        if (state.tasks.some((t) => t.id === task.id && t.weddingId !== task.weddingId))
          throw new Error("Cannot move tasks between weddings");
        if (
          !state.milestones.some((m) => m.id === task.milestoneId && m.weddingId === task.weddingId)
        )
          throw new Error("Milestone must belong to this wedding");
        if (
          task.dependsOn.some(
            (id) => !state.tasks.some((t) => t.id === id && t.weddingId === task.weddingId),
          )
        )
          throw new Error("Dependencies must belong to this wedding");

        if (state.supabaseSession) {
          // Wait for Supabase to save the task and its dependencies.
          await saveSupabaseTask(task);
          if (get().supabaseSession !== state.supabaseSession)
            throw new Error("Account changed during save");
        }

        // Update the UI only after a successful cloud save.
        set((current) => ({
          tasks: current.tasks.some((t) => t.id === task.id)
            ? current.tasks.map((t) => (t.id === task.id ? task : t))
            : [...current.tasks, task],
        }));
      },

      deleteTask: async (id) => {
        const before = get();
        const task = before.tasks.find((t) => t.id === id);
        if (!task) throw new Error("Task is not loaded");
        assertWritableWedding(before, task.weddingId);
        if (before.supabaseSession) {
          await deleteSupabaseTask(id, task.weddingId);
          if (get().supabaseSession !== before.supabaseSession)
            throw new Error("Account changed during deletion");
        }

        set((state) => ({
          tasks: state.tasks
            .filter((t) => t.id !== id)
            .map((t) => ({
              ...t,
              dependsOn: t.dependsOn.filter((d) => d !== id),
            })),
        }));
      },

      upsertMilestone: async (m) => {
        const before = get();
        assertWritableWedding(before, m.weddingId);
        if (before.milestones.some((x) => x.id === m.id && x.weddingId !== m.weddingId))
          throw new Error("Cannot move milestones between weddings");
        if (before.supabaseSession) {
          await saveSupabaseMilestone(m);
          if (get().supabaseSession !== before.supabaseSession)
            throw new Error("Account changed during save");
        }
        const ms = get().milestones;

        set({
          milestones: ms.some((x) => x.id === m.id)
            ? ms.map((x) => (x.id === m.id ? m : x))
            : [...ms, m],
        });
      },

      upsertVendor: async (v) => {
        const before = get();
        assertWritableWedding(before, v.weddingId);
        const existing = before.vendors.find(x => x.id === v.id);
        if (existing && existing.weddingId !== v.weddingId) throw new Error("Cannot move vendors between weddings");
        if (before.supabaseSession) {
          if (v.documents.length) throw new Error("Cloud document attachments are not available yet");
          if (JSON.stringify(v.payments) !== JSON.stringify(existing?.payments ?? []))
            throw new Error("Save payment records separately");
          await saveWeddingVendor(v, !existing);
          if (get().supabaseSession !== before.supabaseSession) throw new Error("Account changed during save");
        }
        const vs = get().vendors;

        set({
          vendors: vs.some((x) => x.id === v.id)
            ? vs.map((x) => (x.id === v.id ? v : x))
            : [...vs, v],
        });
      },

      deleteVendor: async (id) => {
        const before = get();
        const vendor = before.vendors.find(v => v.id === id);
        if (!vendor) throw new Error("Vendor is not loaded");
        assertWritableWedding(before, vendor.weddingId);
        if (before.supabaseSession) {
          if (before.tasks.some(t => t.vendorId === id)) throw new Error("Unlink this vendor's tasks before deleting it");
          await deleteWeddingVendor(id, vendor.weddingId);
          if (get().supabaseSession !== before.supabaseSession) throw new Error("Account changed during deletion");
        }
        set({
          vendors: get().vendors.filter((v) => v.id !== id),
          tasks: get().tasks.map((t) => (t.vendorId === id ? { ...t, vendorId: undefined } : t)),
        });
      },

      upsertVendorPayment: async (vendorId, payment) => {
        const before = get();
        const vendor = before.vendors.find(v => v.id === vendorId);
        if (!vendor) throw new Error("Vendor is not loaded");
        assertWritableWedding(before, vendor.weddingId);
        const saved = before.supabaseSession
          ? await saveVendorPayment(vendorId, payment, !vendor.payments.some(p => p.id === payment.id))
          : payment;
        if (get().supabaseSession !== before.supabaseSession) throw new Error("Account changed during save");
        set(state => ({ vendors: state.vendors.map(v => v.id === vendorId ? { ...v,
          payments: v.payments.some(p => p.id === saved.id) ? v.payments.map(p => p.id === saved.id ? saved : p) : [...v.payments, saved],
        } : v) }));
      },

      removeVendorPayment: async (vendorId, paymentId) => {
        const before = get();
        const vendor = before.vendors.find(v => v.id === vendorId);
        if (!vendor) throw new Error("Vendor is not loaded");
        assertWritableWedding(before, vendor.weddingId);
        if (before.supabaseSession) await deleteVendorPayment(vendorId, paymentId);
        if (get().supabaseSession !== before.supabaseSession) throw new Error("Account changed during deletion");
        set(state => ({ vendors: state.vendors.map(v => v.id === vendorId ? { ...v, payments: v.payments.filter(p => p.id !== paymentId) } : v) }));
      },

      pushChat: (wid, m) => {
        if (!get().weddings.some((w) => w.id === wid)) return;
        set({
          chats: {
            ...get().chats,
            [wid]: [...(get().chats[wid] ?? []), m],
          },
        });
      },

      updateChat: (wid, id, p) =>
        set({
          chats: {
            ...get().chats,
            [wid]: (get().chats[wid] ?? []).map((m) => (m.id === id ? { ...m, ...p } : m)),
          },
        }),

      upsertProfile: (p) => {
        if (get().supabaseSession)
          throw new Error("Cloud profiles must be saved through the vendor service");
        const ps = get().vendorProfiles;

        set({
          vendorProfiles: ps.some((x) => x.id === p.id)
            ? ps.map((x) => (x.id === p.id ? p : x))
            : [...ps, p],
        });
      },

      upsertQuote: (q) => {
        if (get().supabaseSession) throw new Error("Cloud quotations are not available yet");
        const qs = get().quotes;

        set({
          quotes: qs.some((x) => x.id === q.id)
            ? qs.map((x) => (x.id === q.id ? q : x))
            : [...qs, q],
        });
      },
    }),
    {
      name: "samanvay-demo-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,

      // Authentication state is restored separately.
      partialize: ({
        demoWorkspace,
        cloudVendor: _cloudVendor,
        ready: _r,
        supabaseSession: _supabaseSession,
        supabaseAuthReady: _supabaseAuthReady,
        ...rest
      }) => (demoWorkspace ? { ...rest, ...demoWorkspace, session: null } : rest),
    },
  ),
);

/**
 * Initialize persisted demo data.
 * Supabase session restoration happens separately.
 */
export async function bootStore() {
  await useStore.persist.rehydrate();
  useStore.getState().init();
}

export function useWeddingData(weddingId: string | null | undefined) {
  const wedding = useStore((s) => s.weddings.find((w) => w.id === weddingId));

  const allTasks = useStore((s) => s.tasks);
  const allMs = useStore((s) => s.milestones);
  const allVendors = useStore((s) => s.vendors);

  const tasks = allTasks.filter((t) => t.weddingId === weddingId);

  const milestones = allMs
    .filter((m) => m.weddingId === weddingId)
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate));

  const vendors = allVendors.filter((v) => v.weddingId === weddingId);

  return {
    wedding,
    tasks,
    milestones,
    vendors,
  };
}
