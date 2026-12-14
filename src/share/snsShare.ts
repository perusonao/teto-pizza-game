import { t } from "../i18n";
import { ratingLine } from "./shareCardModel";
import type { ShareTarget } from "./shareTarget";

/**
 * シェア画像 1.0 PR-3（docs/design/TETO_SHARE-IMAGES_1.0.md §3.2）: SNS 共有。
 *
 * 画像（PR-1 の 1080×1440 PNG）に投稿文・ハッシュタグ・ストアの URL を添えて、端末の共有シート（Web Share API）に渡す。
 * そこから先（どの SNS に、何を足して投稿するか）はプレイヤーが選ぶ。ゲームから直接どこかへ投稿することはない。
 * プラグインは足さない（`saveFileTransfer.ts` と同じく Web Share API だけ）。共有シートで画像を渡せない端末では、ボタン自体を出さない。
 */

/** ストアの URL。リリース時に確定する（§4-3）。null の間は投稿文に URL を付けない。 */
export const SHARE_STORE_URL: string | null = null;

/** 投稿文の最後に付けるハッシュタグ（# は付けずに書く）。仮（§4-3）。 */
export const SHARE_HASHTAGS: readonly string[] = ["てっちゃんのピザ屋さん"];

export type SnsShareOutcome = "shared" | "cancelled" | "unavailable";

/** 投稿文: 1 行目に何をしたか（ネタバレなしではレシピ名を出さない）、結果シェアは ★ と点数も、最後の行にハッシュタグ。URL は別に渡す。 */
export function snsPostText(target: ShareTarget, spoilerFree: boolean, hashtags: readonly string[] = SHARE_HASHTAGS): string {
  const name = target.recipeNameJa;
  let line: string;
  if (target.kind === "discovery") {
    line = spoilerFree ? t("share.post.discoveryHidden") : t("share.post.discovery", { name });
  } else {
    const rating = ratingLine(target.stars, target.total);
    const stars = "★".repeat(rating.filled) + "☆".repeat(rating.empty);
    const score = rating.pointsText ? `${stars} ${rating.pointsText}` : stars;
    line = spoilerFree ? t("share.post.resultHidden", { score }) : t("share.post.result", { name, score });
  }
  const tags = hashtags.map((tag) => `#${tag}`).join(" ");
  return tags ? `${line}\n${tags}` : line;
}

function pngFile(png: Blob, fileName: string): File | null {
  if (typeof File === "undefined") return null;
  return new File([png], fileName, { type: "image/png" });
}

type ShareNavigator = Pick<Navigator, "canShare" | "share">;

function currentNavigator(): ShareNavigator | undefined {
  return typeof navigator === "undefined" ? undefined : navigator;
}

/** Whether this device's share sheet can take a picture together with words (where it can't, 「SNSでシェア」 is not shown). */
export function canShareSnsPost(nav: ShareNavigator | undefined = currentNavigator()): boolean {
  const probe = pngFile(new Blob([], { type: "image/png" }), "teto-pizza.png");
  if (!probe || !nav?.share || typeof nav.canShare !== "function") return false;
  try {
    return nav.canShare({ files: [probe], text: "x" });
  } catch {
    return false;
  }
}

/** Opens the share sheet with the picture, the words and (when set) the store URL. Nothing is posted until the player picks. */
export async function shareSnsPost(
  png: Blob,
  fileName: string,
  text: string,
  url: string | null = SHARE_STORE_URL,
  nav: ShareNavigator | undefined = currentNavigator(),
): Promise<SnsShareOutcome> {
  const file = pngFile(png, fileName);
  if (!file || !nav?.share || typeof nav.canShare !== "function") return "unavailable";
  const data: ShareData = url ? { files: [file], text, url } : { files: [file], text };
  try {
    if (!nav.canShare(data)) return "unavailable";
    await nav.share(data);
    return "shared";
  } catch (error) {
    return (error as { name?: unknown } | null)?.name === "AbortError" ? "cancelled" : "unavailable";
  }
}
