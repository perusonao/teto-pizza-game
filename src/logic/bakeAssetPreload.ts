import tetoImg from "../assets/characters/teto.webp";

/**
 * Issue #1101: BAKE has a short 3-second clock (and ~1.2s–2s target window), so fetching and decoding
 * the BAKE screen's image (`teto.webp`, 40 KB) for the first time right as `BakeOverlay` mounts can
 * interrupt baking and cause an unfair burnt failure.
 *
 * Preload and decode the BAKE image(s) ahead of time (on App mount / entering PREPARE) and hold a
 * strong reference to the `HTMLImageElement` so mobile browsers (Safari/WebKit) do not evict the
 * decoded bitmap before the player taps 「焼く！」.
 */
export const BAKE_PRELOAD_IMAGE_SRCS: readonly string[] = [tetoImg];

/** Issue #1101: safety cap when waiting for BAKE images to finish loading, so a stalled network never soft-locks the oven. */
export const BAKE_ASSET_WAIT_MAX_MS = 3000;

type PreloadStatus = "loading" | "ready" | "error";

interface PreloadEntry {
  img: HTMLImageElement;
  status: PreloadStatus;
}

const preloadedImages = new Map<string, PreloadEntry>();

function markLoaded(src: string, img: HTMLImageElement): void {
  const settle = () => {
    const current = preloadedImages.get(src);
    if (current && current.img === img) current.status = "ready";
  };
  if (typeof img.decode === "function") {
    void img.decode().then(settle, settle);
  } else {
    settle();
  }
}

/**
 * Idempotently kicks off fetch + decode for the BAKE screen's image assets.
 * Safe to call repeatedly (on HOME mount, entering PREPARE, etc.) and in non-DOM environments.
 * A previously failed entry is retried on the next call (e.g. if the player came back online).
 */
export function preloadBakeAssets(srcs: readonly string[] = BAKE_PRELOAD_IMAGE_SRCS): void {
  if (typeof Image === "undefined") return;
  for (const src of srcs) {
    const existing = preloadedImages.get(src);
    if (existing && (existing.status === "loading" || existing.status === "ready")) continue;

    const img = new Image();
    img.decoding = "async";
    preloadedImages.set(src, { img, status: "loading" });

    img.onload = () => markLoaded(src, img);
    img.onerror = () => {
      const current = preloadedImages.get(src);
      if (current && current.img === img) current.status = "error";
    };
    img.src = src;

    if (img.complete && img.naturalWidth > 0) {
      markLoaded(src, img);
    }
  }
}

/** True once the preloaded image has finished loading (and decoding, where supported). */
export function isBakeAssetPreloaded(src: string = tetoImg): boolean {
  return preloadedImages.get(src)?.status === "ready";
}

/**
 * True when `BakeOverlay` should hold the bake clock at 0% until `img` finishes loading.
 * - Already preloaded or already `complete`: false (zero delay).
 * - Environments without an image loader/decoder (such as jsdom, where `img.decode` is absent and
 *   `<img>` never fires `load`/`error`): false so tests and headless shims never stall.
 */
export function shouldWaitForBakeImage(img: HTMLImageElement | null, src: string = tetoImg): boolean {
  if (isBakeAssetPreloaded(src)) return false;
  if (!img || img.complete) return false;
  return typeof img.decode === "function";
}

/** Test support: clears module-level preload cache between unit tests. */
export function resetBakeAssetPreloadForTests(): void {
  preloadedImages.clear();
}
