import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { loadOwnVendor, vendorError } from "@/lib/vendorService";
import { Button } from "@/components/ui/button";
import { Loader } from "./ui";

export function VendorCloudWorkspace({ children }: { children: ReactNode }) {
  const session = useStore((s) => s.supabaseSession);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ session: typeof session; error?: string }>();
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    loadOwnVendor(session.id)
      .then((profile) => {
        if (cancelled || useStore.getState().supabaseSession !== session) return;
        useStore.getState().setCloudVendor(profile, session);
        setResult({ session });
      })
      .catch((error) => {
        if (!cancelled && useStore.getState().supabaseSession === session)
          setResult({ session, error: vendorError(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [session, retry]);
  if (!session) return children;
  if (result?.session !== session) return <Loader label="Loading your business…" />;
  if (result.error)
    return (
      <div role="alert" className="p-6">
        <p>{result.error}</p>
        <Button
          onClick={() => {
            setResult(undefined);
            setRetry((n) => n + 1);
          }}
        >
          Retry
        </Button>
      </div>
    );
  return <div key={session.id}>{children}</div>;
}
