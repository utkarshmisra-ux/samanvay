import { supabase } from "./supabase";
import { restoreSupabaseSession } from "./auth";
import { useStore } from "./store";

let epoch = 0;
let inFlight: { epoch: number; promise: ReturnType<typeof restoreSupabaseSession> } | null = null;
let consumers = 0;
let stop: (() => void) | undefined;

/** Shared by initial restore, callback and visibility refresh. Deduplicates concurrent reads. */
export function refreshAuthSession(): ReturnType<typeof restoreSupabaseSession> {
  if (inFlight?.epoch === epoch) return inFlight.promise;
  const version = epoch;
  const promise = restoreSupabaseSession()
    .then((profile) => {
      if (version !== epoch) {
        if (consumers > 0) return refreshAuthSession();
        throw new Error("Your session changed. Please try again.");
      }
      useStore.getState().setSupabaseSession(profile);
      return profile;
    })
    .finally(() => {
      if (inFlight?.promise === promise) inFlight = null;
    });
  inFlight = { epoch: version, promise };
  return promise;
}

/** One root-owned listener, with reference-counted cleanup for remounts/StrictMode. */
export function startAuthSessionSync() {
  if (!supabase || typeof window === "undefined") {
    useStore.getState().setSupabaseAuthReady(true);
    return () => {};
  }
  consumers++;
  if (consumers === 1) {
    let active = true;
    let knownId = useStore.getState().supabaseSession?.id ?? null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (!active) return;
      const version = epoch;
      void refreshAuthSession()
        .catch(() => {
          // A failed remote validation must not preserve a stale cloud identity.
          if (active && version === epoch && !inFlight)
            useStore.getState().setSupabaseSession(null);
        })
        .finally(() => {
          if (active) useStore.getState().setSupabaseAuthReady(true);
        });
    };
    const schedule = () => {
      clearTimeout(timer);
      // Never call another Auth method synchronously inside the SDK callback.
      timer = setTimeout(refresh, 0);
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const id = session?.user.id ?? null;
      if (id !== knownId || event === "SIGNED_OUT") {
        epoch++;
        knownId = id;
        useStore.getState().setSupabaseSession(null);
      }
      if (event === "SIGNED_OUT") {
        clearTimeout(timer);
        useStore.getState().setSupabaseAuthReady(true);
      } else schedule();
    });
    const visible = () => {
      if (document.visibilityState === "visible") schedule();
    };
    window.addEventListener("focus", schedule);
    document.addEventListener("visibilitychange", visible);
    schedule();
    stop = () => {
      active = false;
      epoch++;
      clearTimeout(timer);
      subscription.unsubscribe();
      window.removeEventListener("focus", schedule);
      document.removeEventListener("visibilitychange", visible);
    };
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--consumers === 0) {
      stop?.();
      stop = undefined;
    }
  };
}
