/**
 * M2-4 (M2 design §7.1): handing the export file to the player, and reading the file they pick. Browser APIs only, no plugin.
 *
 * - The app build (Capacitor WebView) shares the file through the system share sheet when the WebView offers the Web Share API
 *   with files (`navigator.canShare({ files })`); a download link does nothing in a WebView. The browser build downloads it.
 * - The text can always be copied (`navigator.clipboard`), the fallback where neither works.
 */

export type DeliverOutcome = "shared" | "downloaded" | "cancelled" | "unavailable";

function shareableFile(text: string, fileName: string): File | null {
  if (typeof File === "undefined") return null;
  return new File([text], fileName, { type: "application/json" });
}

export async function deliverExportFile(text: string, fileName: string, appBuild: boolean = import.meta.env.MODE === "app"): Promise<DeliverOutcome> {
  if (appBuild) {
    const file = shareableFile(text, fileName);
    const nav = typeof navigator === "undefined" ? undefined : navigator;
    if (!file || typeof nav?.canShare !== "function" || typeof nav.share !== "function") return "unavailable";
    try {
      if (!nav.canShare({ files: [file] })) return "unavailable";
      await nav.share({ files: [file], title: fileName });
      return "shared";
    } catch (error) {
      return (error as { name?: unknown } | null)?.name === "AbortError" ? "cancelled" : "unavailable";
    }
  }
  if (typeof document === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return "unavailable";
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}

export async function copyExportText(text: string): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The picked file's text; null when it cannot be read or is far too large to be an export (checked again by the parser). */
export async function readPickedFile(file: File, maxBytes: number): Promise<string | null> {
  if (file.size > maxBytes) return null;
  try {
    return await file.text();
  } catch {
    return null;
  }
}
