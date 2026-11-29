import catering from "@/assets/pf-catering.svg";
import photo from "@/assets/pf-photo.svg";
import decor from "@/assets/pf-decor.svg";
import makeup from "@/assets/pf-makeup.svg";
import venue from "@/assets/pf-venue.svg";
import mehendi from "@/assets/pf-mehendi.svg";

const MAP: Record<string, string> = { catering, photo, decor, makeup, venue, mehendi };

/** Sample images are stored as "asset:key" so they survive rebuilds; uploads are data URLs. */
export const imgSrc = (url: string) => (url.startsWith("asset:") ? MAP[url.slice(6)] ?? "" : url);

/** Shrinks an uploaded image so it fits in browser storage. */
export function fileToDataUrl(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const im = new Image();
      im.onerror = reject;
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement("canvas");
        c.width = Math.round(im.width * k);
        c.height = Math.round(im.height * k);
        c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.75));
      };
      im.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
}
