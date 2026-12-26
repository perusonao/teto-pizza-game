import { useEffect, useRef, useState, type RefObject } from "react";
import { createSharePicture, sharePictureToPng } from "../share/shareImages";
import { deliverSharePicture, type PictureDeliverOutcome } from "../share/deliverSharePicture";
import { shareCardInputOf, sharePictureFileName, type ShareTarget } from "../share/shareTarget";
import { canShareSnsPost, shareSnsPost, snsPostText, type SnsShareOutcome } from "../share/snsShare";
import { isBackdropTap, useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";
import { UiIcon } from "./UiIcon";
import { t } from "../i18n";
import "./SharePictureSheet.css";

/**
 * Share images PR-2 (docs/design/TETO_SHARE-IMAGES_1.0.md §3): the preview sheet the result screen's 「シェア」 opens.
 * It shows the 1080x1440 picture as it will be saved, the ネタバレなし switch (the picture is made again on each change) and
 * 「画像を保存」. Nothing is posted anywhere: the app build opens the system share sheet, the browser build downloads the PNG.
 * PR-3 (§3.2): with `sns` on (the release flag, OFF until release) and a share sheet that takes a picture with words, 「SNSでシェア」
 * hands the picture, the post text and the store URL to the share sheet; the player picks where it goes.
 */
interface SharePictureSheetProps {
  target: ShareTarget;
  /** the RESULT screen's pizza stage, read when a picture is made */
  getStage: () => Element | null;
  onClose: () => void;
  /** where focus goes back on close (the 「シェア」 button) */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** test seams */
  make?: typeof createSharePicture;
  toPng?: typeof sharePictureToPng;
  deliver?: (png: Blob, fileName: string) => Promise<PictureDeliverOutcome>;
  now?: () => Date;
  /** PR-3: the SNS share release flag (`isSnsShareEnabled()`); off = the PR-2 sheet */
  sns?: boolean;
  canShareSns?: () => boolean;
  shareSns?: (png: Blob, fileName: string, text: string) => Promise<SnsShareOutcome>;
}

type Picture =
  | { readonly phase: "making" }
  | { readonly phase: "failed" }
  | { readonly phase: "ready"; readonly url: string; readonly png: Blob; readonly pizzaMissing: boolean };

/** A finished attempt, for the switch position it was made for (another position reads as still making). */
type Made = { readonly spoilerFree: boolean; readonly picture: Exclude<Picture, { phase: "making" }> };

type SaveState = "idle" | "saving" | PictureDeliverOutcome | "snsShared" | "snsUnavailable";

const SAVE_MESSAGE: Partial<Record<SaveState, string>> = {
  saving: t("share.ui.saving"),
  downloaded: t("share.ui.saved"),
  shared: t("share.ui.shared"),
  unavailable: t("share.ui.unavailable"),
  snsShared: t("share.ui.snsShared"),
  snsUnavailable: t("share.ui.snsUnavailable"),
};

export function SharePictureSheet({
  target,
  getStage,
  onClose,
  returnFocusRef,
  make = createSharePicture,
  toPng = sharePictureToPng,
  deliver = deliverSharePicture,
  now = () => new Date(),
  sns = false,
  canShareSns = canShareSnsPost,
  shareSns = shareSnsPost,
}: SharePictureSheetProps) {
  const [snsAvailable] = useState(() => sns && canShareSns());
  const [spoilerFree, setSpoilerFree] = useState(target.defaultSpoilerFree);
  const [made, setMade] = useState<Made | null>(null);
  const picture: Picture = made && made.spoilerFree === spoilerFree ? made.picture : { phase: "making" };
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const savingRef = useRef(false);
  const saveGenRef = useRef(0);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const getStageRef = useRef(getStage);
  useEffect(() => {
    getStageRef.current = getStage;
  });

  useEffect(
    () => () => {
      saveGenRef.current += 1;
      savingRef.current = false;
    },
    [],
  );

  const close = () => {
    onClose();
    returnFocusRef?.current?.focus();
  };
  useModalEscape(close);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    let live = true;
    let url: string | null = null;
    (async () => {
      const result = await make(shareCardInputOf(target, spoilerFree), getStageRef.current());
      const png = result ? await toPng(result) : null;
      if (!live) return;
      if (!result || !png || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
        setMade({ spoilerFree, picture: { phase: "failed" } });
        return;
      }
      url = URL.createObjectURL(png);
      setMade({ spoilerFree, picture: { phase: "ready", url, png, pizzaMissing: result.pizzaCapture !== null && !result.pizzaCapture.ok } });
    })().catch(() => {
      if (live) setMade({ spoilerFree, picture: { phase: "failed" } });
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [target, spoilerFree, make, toPng]);

  const save = async () => {
    if (picture.phase !== "ready" || savingRef.current) return;
    savingRef.current = true;
    const gen = ++saveGenRef.current;
    setSaveState("saving");
    try {
      const outcome = await deliver(picture.png, sharePictureFileName(target.kind, now()));
      if (saveGenRef.current !== gen) return;
      setSaveState(outcome === "cancelled" ? "idle" : outcome);
    } catch {
      if (saveGenRef.current !== gen) return;
      setSaveState("unavailable");
    } finally {
      if (saveGenRef.current === gen) savingRef.current = false;
    }
  };

  const shareToSns = async () => {
    if (picture.phase !== "ready" || savingRef.current) return;
    savingRef.current = true;
    const gen = ++saveGenRef.current;
    setSaveState("saving");
    try {
      const outcome = await shareSns(picture.png, sharePictureFileName(target.kind, now()), snsPostText(target, spoilerFree));
      if (saveGenRef.current !== gen) return;
      setSaveState(outcome === "cancelled" ? "idle" : outcome === "shared" ? "snsShared" : "snsUnavailable");
    } catch {
      if (saveGenRef.current !== gen) return;
      setSaveState("snsUnavailable");
    } finally {
      if (saveGenRef.current === gen) savingRef.current = false;
    }
  };

  const title = target.kind === "discovery" ? t("share.ui.titleDiscovery") : t("share.ui.titleResult");
  const spoilerNote = target.kind === "discovery" ? t("share.ui.spoilerNoteDiscovery") : t("share.ui.spoilerNoteResult");
  const saveMessage = SAVE_MESSAGE[saveState] ?? "";

  return (
    <div
      className="dex-overlay share-sheet"
      data-modal-kind="info"
      data-testid="share-sheet"
      onClick={(event) => {
        if (isBackdropTap(event)) close();
      }}
    >
      <div className="dex-overlay__panel share-sheet__panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="dex-overlay__header">
          <h2>
            <UiIcon name="share" size="status" /> {title}
          </h2>
          <ModalCloseButton className="dex-overlay__close dex-overlay__close--tap44" onClick={close} buttonRef={closeRef} />
        </div>
        <div className="share-sheet__body">
          <div className="share-sheet__preview" data-testid="share-preview" aria-busy={picture.phase === "making"} data-picture={picture.phase}>
            {picture.phase === "ready" ? (
              <img className="share-sheet__image" src={picture.url} alt={t("share.ui.previewAlt")} width={1080} height={1440} />
            ) : (
              <p className="share-sheet__placeholder" role="status">
                {picture.phase === "making" ? t("share.ui.making") : t("share.ui.failed")}
              </p>
            )}
          </div>
          {picture.phase === "ready" && picture.pizzaMissing && (
            <p className="share-sheet__note" data-testid="share-pizza-missing">
              {t("share.ui.pizzaMissing")}
            </p>
          )}
          <div className="share-sheet__switch-row">
            <button
              type="button"
              role="switch"
              aria-checked={spoilerFree}
              className="share-sheet__switch"
              data-testid="share-spoiler-switch"
              onClick={() => {
                saveGenRef.current += 1;
                savingRef.current = false;
                setSaveState("idle");
                setSpoilerFree((on) => !on);
              }}
            >
              <span className="share-sheet__switch-track" aria-hidden="true">
                <span className="share-sheet__switch-thumb" />
              </span>
              <span className="share-sheet__switch-label">{t("share.ui.spoilerSwitch")}</span>
            </button>
            <span className="share-sheet__switch-note">{spoilerNote}</span>
          </div>
          <div className={snsAvailable ? "share-sheet__actions share-sheet__actions--two" : "share-sheet__actions"}>
            {snsAvailable && (
              <button
                type="button"
                className="cta-button cta-button--primary share-sheet__save share-sheet__sns"
                data-testid="share-sns"
                disabled={picture.phase !== "ready" || saveState === "saving"}
                onClick={() => void shareToSns()}
              >
                {t("share.ui.sns")}
              </button>
            )}
            <button
              type="button"
              className={snsAvailable ? "cta-button share-sheet__save" : "cta-button cta-button--primary share-sheet__save"}
              data-testid="share-save"
              disabled={picture.phase !== "ready" || saveState === "saving"}
              onClick={() => void save()}
            >
              {t("share.ui.save")}
            </button>
          </div>
          <p className="share-sheet__status" role="status" data-testid="share-save-status" data-save-state={saveState}>
            {saveMessage}
          </p>
        </div>
      </div>
    </div>
  );
}

/** The small 「シェア」 button at the top right of the RESULT's pizza stage, beside the pizza (absolute: it moves nothing on the result screen). */
export function ShareEntryButton({ onClick, buttonRef }: { onClick: () => void; buttonRef?: RefObject<HTMLButtonElement | null> }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="share-entry"
      data-testid="share-entry"
      aria-label={t("share.ui.buttonAria")}
      onClick={onClick}
    >
      <UiIcon name="share" size="status" />
      <span className="share-entry__label">{t("share.ui.button")}</span>
    </button>
  );
}
