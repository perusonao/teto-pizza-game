import { snsSharePreviewOptedIn } from "../preview/snsSharePreview";

/**
 * シェア画像 1.0 PR-3（docs/design/TETO_SHARE-IMAGES_1.0.md §3.2）: SNS 共有の単一の本番機能フラグ。
 *
 * D-5「SNS 共有はリリース版に入れる」により、リリースまで OFF。OFF の間はプレビューシートに「SNSでシェア」を出さず、
 * PR-2 までの挙動（「画像を保存」だけ）と同じ。リリース時に Owner の判断で true にする（ストアの URL も同時に ./snsShare.ts で決める）。
 */
export const SNS_SHARE_ENABLED = false;

/** 実行時の有効判定。本番ビルドでは `SNS_SHARE_ENABLED` をそのまま返す。Preview／DEV では `?snsSharePreview=on` で、その読み込みの間だけ ON。 */
export function isSnsShareEnabled(): boolean {
  return SNS_SHARE_ENABLED || snsSharePreviewOptedIn();
}
