import { expect, it, vi } from "vitest";
import { CLOUD_PORTFOLIO_ENABLED } from "./releaseScope";
import { uploadVendorImage, saveVendorImageCaption, removeVendorImage } from "./vendorMediaService";
const api = vi.hoisted(() => ({ requireOwnedVendor: vi.fn() }));
vi.mock("./vendorService", () => ({ requireOwnedVendor: api.requireOwnedVendor }));

it("blocks every cloud portfolio mutation before Auth, database or Storage calls", async () => {
  expect(CLOUD_PORTFOLIO_ENABLED).toBe(false);
  await expect(uploadVendorImage("owner", "vendor", new File(["x"], "x.png", { type: "image/png" }), 0)).rejects.toThrow("deferred");
  await expect(saveVendorImageCaption("owner", "vendor", { id: "image", url: "", caption: "" }, 0)).rejects.toThrow("deferred");
  await expect(removeVendorImage("owner", "vendor", "image")).rejects.toThrow("deferred");
  expect(api.requireOwnedVendor).not.toHaveBeenCalled();
});
