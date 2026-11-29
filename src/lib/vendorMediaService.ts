import type { PortfolioItem } from "./types";
import { CLOUD_PORTFOLIO_ENABLED } from "./releaseScope";
import {
  mapPortfolio,
  requireOwnedVendor,
  vendorError,
  VENDOR_BUCKET,
  type PortfolioRow,
} from "./vendorService";

export const MAX_VENDOR_IMAGE_BYTES = 5 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
function requireCloudPortfolio() {
  if (!CLOUD_PORTFOLIO_ENABLED) throw new Error("Portfolio uploads are deferred for V0.1");
}
export function validateVendorImage(file: File) {
  if (!EXTENSIONS[file.type]) throw new Error("Choose a JPEG, PNG, or WebP image");
  if (!file.size || file.size > MAX_VENDOR_IMAGE_BYTES)
    throw new Error("Each image must be non-empty and no larger than 5 MiB");
}

export async function uploadVendorImage(
  ownerId: string,
  vendorId: string,
  file: File,
  order: number,
): Promise<PortfolioItem> {
  requireCloudPortfolio();
  validateVendorImage(file);
  const client = await requireOwnedVendor(ownerId, vendorId);
  const id = crypto.randomUUID();
  const path = `${vendorId}/${id}.${EXTENSIONS[file.type]}`;
  const bucket = client.storage.from(VENDOR_BUCKET);
  const { error: uploadError } = await bucket.upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw uploadError;
  // Account changes cannot turn a completed upload into a write by another user.
  await requireOwnedVendor(ownerId, vendorId);
  const {
    data: { publicUrl },
  } = bucket.getPublicUrl(path);
  const { data, error } = await client
    .from("vendor_portfolio")
    .insert({
      id,
      vendor_profile_id: vendorId,
      image_url: publicUrl,
      caption: file.name.replace(/\.[^.]+$/, ""),
      display_order: order,
    })
    .select("id,vendor_profile_id,image_url,caption,display_order")
    .single();
  // A failed/ambiguous metadata request may have committed. Do not blindly delete
  // an object that could now be referenced. Report partial failure for safe recovery.
  if (error || !data)
    throw new Error(
      `Image uploaded but publication was not confirmed. Reload before retrying; an unused upload may remain. ${vendorError(error)}`,
    );
  return mapPortfolio(data as PortfolioRow);
}

export async function saveVendorImageCaption(
  ownerId: string,
  vendorId: string,
  image: PortfolioItem,
  order: number,
): Promise<void> {
  requireCloudPortfolio();
  const client = await requireOwnedVendor(ownerId, vendorId);
  const { data, error } = await client
    .from("vendor_portfolio")
    .update({ caption: image.caption, display_order: order })
    .eq("id", image.id)
    .eq("vendor_profile_id", vendorId)
    .select("id")
    .single();
  if (error) throw error;
  if (!data) throw new Error("Image caption save was not confirmed");
}

export async function removeVendorImage(
  ownerId: string,
  vendorId: string,
  imageId: string,
): Promise<boolean> {
  requireCloudPortfolio();
  const client = await requireOwnedVendor(ownerId, vendorId);
  const { data: stored, error: readError } = await client
    .from("vendor_portfolio")
    .select("id,image_url")
    .eq("id", imageId)
    .eq("vendor_profile_id", vendorId)
    .single();
  if (readError) throw readError;
  if (!stored) throw new Error("Image is no longer available");
  // Only remove a canonical URL from this exact bucket/business, never a form URL.
  const prefix = client.storage.from(VENDOR_BUCKET).getPublicUrl(`${vendorId}/`).data.publicUrl;
  const leaf = stored.image_url.startsWith(prefix) ? stored.image_url.slice(prefix.length) : "";
  const safePath = /^[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/.test(leaf) ? `${vendorId}/${leaf}` : null;
  const { data, error } = await client
    .from("vendor_portfolio")
    .delete()
    .eq("id", imageId)
    .eq("vendor_profile_id", vendorId)
    .select("id")
    .single();
  if (error) throw error;
  if (!data) throw new Error("Image removal was not confirmed");
  if (!safePath) return false;
  try {
    await requireOwnedVendor(ownerId, vendorId);
    const { error: storageError } = await client.storage.from(VENDOR_BUCKET).remove([safePath]);
    return !storageError;
  } catch {
    return false;
  }
}
