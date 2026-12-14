/**
 * シェア画像 1.0 PR-3（HV・E2E 用）: Preview／DEV ビルド限定の確認スイッチ。
 *
 *   ?snsSharePreview=on    そのページ読み込みの間だけ `isSnsShareEnabled()` を ON にする
 *                    （有効範囲: Preview ビルド `VITE_PREVIEW_MODE` およびローカル DEV ビルド `import.meta.env.DEV` のみ。
 *                      他の値・重複指定・未指定はすべて OFF。ストレージへは一切保存しない）
 *
 * 本番ビルドでは `import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE` が静的に `false` へ折り畳まれるため、
 * この分岐とクエリ名 `"snsSharePreview"` 自体がバンドルから除去される（`./snsSharePreview.gate.test.ts` が実際のビルドを検査する）。
 */

export const SNS_SHARE_PREVIEW_PARAM = "snsSharePreview";
export const SNS_SHARE_PREVIEW_ON_VALUE = "on";

/** True when the query string asks for `?snsSharePreview=on` exactly once. */
export function resolveSnsSharePreviewOptIn(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(SNS_SHARE_PREVIEW_PARAM);
  return all.length === 1 && all[0] === SNS_SHARE_PREVIEW_ON_VALUE;
}

let cachedOptIn: boolean | undefined;

/** Test seam: forget the cached page-load value. */
export function resetSnsSharePreviewForTest(): void {
  cachedOptIn = undefined;
}

/** Whether the Preview / DEV query opted in to SNS sharing. Read once per page load; statically false in production. */
export function snsSharePreviewOptedIn(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (cachedOptIn === undefined) {
      cachedOptIn = resolveSnsSharePreviewOptIn(typeof window === "undefined" ? "" : window.location.search);
    }
    return cachedOptIn;
  }
  return false;
}
