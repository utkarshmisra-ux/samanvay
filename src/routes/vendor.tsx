import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Gate } from "@/components/wa/Gate";
import { VendorShell } from "@/components/wa/VendorPortal";
import { VendorCloudWorkspace } from "@/components/wa/VendorCloudWorkspace";

export const Route = createFileRoute("/vendor")({
  component: VendorLayout,
});

function VendorLayout() {
  return (
    <Gate role="vendor">
      <VendorCloudWorkspace>
        <VendorShell>
          <Outlet />
        </VendorShell>
      </VendorCloudWorkspace>
    </Gate>
  );
}
