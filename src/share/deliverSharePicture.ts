/**
 * Share images PR-2: handing the PNG to the player, the same way the save export is handed over (../components/saveFileTransfer.ts):
 * the app build (Capacitor WebView) opens the system share sheet, where 「画像を保存」 puts it in the photos; the browser build downloads it.
 * No plugin. Posting with words, hashtags or a link is PR-3.
 */
export type PictureDeliverOutcome = "shared" | "downloaded" | "cancelled" | "unavailable";

export async function deliverSharePicture(
  png: Blob,
  fileName: string,
  appBuild: boolean = import.meta.env.MODE === "app",
): Promise<PictureDeliverOutcome> {
  if (appBuild) {
    const nav = typeof navigator === "undefined" ? undefined : navigator;
    const file = typeof File === "undefined" ? null : new File([png], fileName, { type: "image/png" });
    if (!file || typeof nav?.share !== "function" || typeof nav.canShare !== "function") return "unavailable";
    try {
      if (!nav.canShare({ files: [file] })) return "unavailable";
      await nav.share({ files: [file] });
      return "shared";
    } catch (error) {
      return (error as { name?: unknown } | null)?.name === "AbortError" ? "cancelled" : "unavailable";
    }
  }
  if (typeof document === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return "unavailable";
  const url = URL.createObjectURL(png);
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
