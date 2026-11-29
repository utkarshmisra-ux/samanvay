import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { loadVendorBusyDates, loadVendorCatalog, vendorError } from "@/lib/vendorService";

/** Cloud errors are explicit; neither demo listings nor an empty busy-date set is a fallback. */
export function useVendorCatalog(date: string) {
  const session = useStore((s) => s.supabaseSession);
  const profiles = useStore((s) => s.vendorProfiles);
  const [retry, setRetry] = useState(0);
  const [catalog, setCatalog] = useState<{
    session: typeof session;
    retry: number;
    error?: string;
  }>();
  const [availability, setAvailability] = useState<{
    session: typeof session;
    profiles: typeof profiles;
    date: string;
    retry: number;
    busy: Set<string>;
    error?: string;
  }>();
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    loadVendorCatalog(session.id)
      .then((rows) => {
        if (cancelled || useStore.getState().supabaseSession !== session) return;
        useStore.getState().setVendorCatalog(rows, session);
        setCatalog({ session, retry });
      })
      .catch((error) => {
        if (!cancelled && useStore.getState().supabaseSession === session)
          setCatalog({ session, retry, error: vendorError(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [session, retry]);
  const catalogReady =
    !session || (catalog?.session === session && catalog.retry === retry && !catalog.error);
  useEffect(() => {
    if (!session || !date || !catalogReady) return;
    let cancelled = false;
    // Small batches avoid an unbounded burst of requests for large catalogs.
    const load = async () => {
      const busy = new Set<string>();
      for (let offset = 0; offset < profiles.length; offset += 5) {
        const results = await Promise.all(
          profiles.slice(offset, offset + 5).map(async (p) => ({
            id: p.id,
            dates: await loadVendorBusyDates(session.id, p.id, date),
          })),
        );
        if (cancelled || useStore.getState().supabaseSession !== session) return;
        results.forEach((r) => {
          if (r.dates.includes(date)) busy.add(r.id);
        });
      }
      if (!cancelled) setAvailability({ session, profiles, date, retry, busy });
    };
    void load().catch((error) => {
      if (!cancelled && useStore.getState().supabaseSession === session)
        setAvailability({
          session,
          profiles,
          date,
          retry,
          busy: new Set(),
          error: vendorError(error),
        });
    });
    return () => {
      cancelled = true;
    };
  }, [session, profiles, date, catalogReady, retry]);
  const datesReady =
    !session ||
    !date ||
    (availability?.session === session &&
      availability.profiles === profiles &&
      availability.date === date &&
      availability.retry === retry);
  const error = catalog?.session === session && catalog.retry === retry ? catalog.error : undefined;
  const dateError = datesReady && date ? availability?.error : undefined;
  return {
    cloud: session,
    loading: (!catalogReady && !error) || !datesReady,
    error: error || dateError,
    busy: availability?.busy ?? new Set<string>(),
    refresh: () => setRetry((n) => n + 1),
  };
}
