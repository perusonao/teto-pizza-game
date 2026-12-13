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

// ---------------------------------------------------------------------------------------------
// 常連 1.0 PR-4（設計書 §6.6-5）: 検証用プリセット
// ---------------------------------------------------------------------------------------------

/**
 *   ?regularsPreview=on&regularsPreset=<名前>   常連の状態を、そのページ読み込みの間だけプリセットで置き換える
 *
 * `regularsPreview=on` が前提（Preview／DEV ビルドのみ）。名前が無い・未知・重複指定は何もしない（プリセット無し）。
 * 置き換えるのはメモリ上の状態だけで、保存はふつうの保存の流れに任せる（Preview／DEV の確認用なので、本番のセーブには届かない）。
 * 本番ビルドでは `regularsPreviewOptedIn()` が静的に false なので、この分岐とクエリ名ごとバンドルから除去される。
 */
export const REGULARS_PRESET_PARAM = "regularsPreset";

/** クエリ文字列から、ちょうど 1 回指定されたプリセット名を返す（無ければ null）。 */
export function resolveRegularsPresetName(search: unknown): string | null {
  if (typeof search !== "string") return null;
  const all = new URLSearchParams(search).getAll(REGULARS_PRESET_PARAM);
  return all.length === 1 && all[0] !== "" ? all[0] : null;
}

/** Preview／DEV で `?regularsPreview=on&regularsPreset=<名前>` が指定されていればその名前、でなければ null（本番ビルドでは静的に null）。 */
export function regularsPresetNameFromLocation(): string | null {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (!regularsPreviewOptedIn()) return null;
    return resolveRegularsPresetName(typeof window === "undefined" ? "" : window.location.search);
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// 常連 1.0 PR-5（設計書 §6.6-5）: 検証用プリセット「リクエストをいま 1 件出す」
// ---------------------------------------------------------------------------------------------

/**
 *   ?regularsPreview=on&regularsPreset=fumi-38&regularsRequest=now   注文ボードを開いたとき、ページ読み込みごとに 1 回だけ、
 *                                                                  ボードの 1 枚を、いま出せる常連のリクエストにする
 *
 * `regularsPreview=on` が前提（Preview／DEV ビルドのみ）。値は `now` だけ（他の値・重複指定は何もしない）。確率・全体の間隔は見ず、
 * 常連ごとの待ち・節目 1 以上・担当レシピがメニューにある、は守る（`../state/regularsBoard.ts` の `presetRegularRequest`）。
 * 本番ビルドでは `regularsPreviewOptedIn()` が静的に false なので、この分岐とクエリ名ごとバンドルから除去される。
 */
export const REGULARS_REQUEST_PRESET_PARAM = "regularsRequest";
export const REGULARS_REQUEST_PRESET_NOW_VALUE = "now";

export function resolveRegularsRequestPreset(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(REGULARS_REQUEST_PRESET_PARAM);
  return all.length === 1 && all[0] === REGULARS_REQUEST_PRESET_NOW_VALUE;
}

/** Preview／DEV で `?regularsPreview=on&regularsRequest=now` が指定されていれば true（本番ビルドでは静的に false）。 */
export function regularsRequestPresetFromLocation(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (!regularsPreviewOptedIn()) return false;
    return resolveRegularsRequestPreset(typeof window === "undefined" ? "" : window.location.search);
  }
  return false;
}
