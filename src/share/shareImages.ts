import { capturePizzaImage, type CaptureResult } from "./capturePizzaImage";
import { loadShareTeto, renderShareCardCanvas } from "./renderShareCard";
import { buildShareCardModel, type ShareCardInput, type ShareCardModel } from "./shareCardModel";

/**
 * The one entry point the share UI (PR-2) calls: the share picture for what the screen shows now. Not wired to any screen yet.
 *
 * The spoiler-free form never captures the pizza, so the hidden pizza is not in the picture in any form. When the capture fails the
 * picture is still made, with the covered pizza, and `pizzaCapture` says why -- the UI decides whether to offer it.
 */
export interface SharePicture {
  readonly model: ShareCardModel;
  readonly canvas: HTMLCanvasElement;
  /** null when the pizza was not asked for (spoiler-free) */
  readonly pizzaCapture: CaptureResult | null;
}

export async function createSharePicture(input: ShareCardInput, stage: Element | null): Promise<SharePicture | null> {
  const model = buildShareCardModel(input);
  const pizzaCapture = model.showPizza ? (stage ? await capturePizzaImage(stage) : ({ ok: false, reason: "no-pizza" } as const)) : null;
  const teto = await loadShareTeto();
  const canvas = renderShareCardCanvas(model, { pizza: pizzaCapture?.ok ? pizzaCapture.canvas : null, teto });
  if (!canvas) return null;
  return { model, canvas, pizzaCapture };
}

/** The picture as a PNG; null when the browser cannot encode it. */
export function sharePictureToPng(picture: SharePicture): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      picture.canvas.toBlob((blob) => resolve(blob), "image/png");
    } catch {
      resolve(null);
    }
  });
}
