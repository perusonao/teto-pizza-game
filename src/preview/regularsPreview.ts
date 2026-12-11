/**
 * 常連 1.0 PR-3（設計書 §6.6-5）:
 * Preview／DEV ビルド限定の確認スイッチ。
 *
 *   ?regularsPreview=on    そのページ読み込みの間だけ `isRegularsEnabled()` を ON にする
 *                    （有効範囲: Preview ビルド `VITE_PREVIEW_MODE` およびローカル DEV ビルド `import.meta.env.DEV` のみ。
 *                      他の値・重複指定・未指定はすべて OFF。ストレージへは一切保存しない）
 *
 * 本番ビルド（production `vite build`）では `import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE` が
 * 静的に `false` へ折り畳まれるため、この分岐とクエリ名 `"regulars"` 自体がバンドルから完全に除去される
 * （`./regularsPreview.gate.test.ts` が実際の production / Preview ビルドを検査する）。
 */

export const REGULARS_PREVIEW_PARAM = "regularsPreview";
export const REGULARS_PREVIEW_ON_VALUE = "on";

/** True when the query string asks for `?regularsPreview=on` exactly once. */
export function resolveRegularsPreviewOptIn(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(REGULARS_PREVIEW_PARAM);
  return all.length === 1 && all[0] === REGULARS_PREVIEW_ON_VALUE;
}

let cachedOptIn: boolean | undefined;

/** Test seam: forget the cached page-load value. */
export function resetRegularsPreviewForTest(): void {
  cachedOptIn = undefined;
}

/** Whether the Preview / DEV query opted in to the regulars (常連 1.0). Read once per page load; statically false in production. */
export function regularsPreviewOptedIn(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (cachedOptIn === undefined) {
      cachedOptIn = resolveRegularsPreviewOptIn(typeof window === "undefined" ? "" : window.location.search);
    }
    return cachedOptIn;
  }
  return false;
}
