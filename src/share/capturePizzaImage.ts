/**
 * The baked pizza as a picture, for the share images (PR-1 of 3, docs/design/TETO_SHARE-IMAGES_1.0.md).
 *
 * The pizza on the screen is not one picture: it is DOM -- the dough shape, sauce / cheese canvases (or their <img> snapshots, see
 * ../components/layerSnapshot.tsx), SVG and emoji pieces, the bake tint and char overlays, CSS filters. So it is copied as it is drawn
 * now: the `.pizza-stage` subtree is cloned with every element's computed style written inline, live canvases become <img> of their
 * current pixels, other images are inlined as data URLs, and the whole is put in an SVG <foreignObject> that the browser rasterises
 * at `scale` (so the vector parts stay sharp at 1080 px). Only the pizza itself is kept: the box around `.pizza-dough` (and the post-bake
 * layer when there is one), with a little room for the bake glow; the stage's own background, the screen-reader list, the sauce gauge,
 * hints and the CUT tools are left out.
 *
 * Nothing in the pizza uses ::before / ::after (checked when this was written), so pseudo-elements are not copied.
 */

export const PIZZA_PART_SELECTOR = ".pizza-dough, .pizza-post-layer";

/** Parts of `.pizza-stage` that are not the pizza. */
export const CAPTURE_EXCLUDE_SELECTOR = [
  ".sr-only",
  ".pizza-stage__sauce-gauge",
  ".pizza-stage__interaction-hint",
  ".pizza-cut-hit-zone",
  ".pizza-cut-tool-layer",
  ".pizza-paint-trail",
  ".sauce-target-guide",
  ".share-entry",
].join(", ");

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type CaptureResult =
  | { readonly ok: true; readonly canvas: HTMLCanvasElement }
  | { readonly ok: false; readonly reason: "no-pizza" | "no-2d" | "load-failed" | "unreadable" | "blank" };

/** The smallest rect holding every rect, or null for none. */
export function unionRect(rects: readonly Rect[]): Rect | null {
  const real = rects.filter((r) => r.width > 0 && r.height > 0);
  if (real.length === 0) return null;
  const left = Math.min(...real.map((r) => r.x));
  const top = Math.min(...real.map((r) => r.y));
  const right = Math.max(...real.map((r) => r.x + r.width));
  const bottom = Math.max(...real.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * The crop, in the stage's own coordinates (its border box at 0,0): the pizza parts' union, made square around its centre (the card
 * fits it into a square) and padded by `padRatio` of its side on every side.
 */
export function pizzaCropRect(stage: Rect, parts: readonly Rect[], padRatio = 0.06): Rect | null {
  const union = unionRect(parts);
  if (!union) return null;
  const side = Math.max(union.width, union.height) * (1 + padRatio * 2);
  const cx = union.x + union.width / 2 - stage.x;
  const cy = union.y + union.height / 2 - stage.y;
  return { x: cx - side / 2, y: cy - side / 2, width: side, height: side };
}

const SKIPPED_PROPERTY = /^(--|transition|animation|-webkit-transition|-webkit-animation|will-change|cursor|pointer-events)/;

/** One element's computed style as inline CSS text, animations and transitions frozen at what is on the screen now. */
export function inlineStyleText(style: Pick<CSSStyleDeclaration, "length" | "getPropertyValue" | "getPropertyPriority"> & { [index: number]: string }): string {
  let text = "";
  for (let i = 0; i < style.length; i += 1) {
    const name = style[i];
    if (!name || SKIPPED_PROPERTY.test(name)) continue;
    const value = style.getPropertyValue(name);
    if (value === "") continue;
    text += `${name}:${value};`;
  }
  return `${text}animation:none;transition:none;`;
}

/**
 * A deep copy of `root` with computed styles inline. Elements matching `exclude` are left out; a canvas becomes an <img> of its pixels
 * (dropped when it cannot be read). Returns the copy and the <img> elements whose `src` still has to be inlined.
 */
export function cloneForCapture(root: Element, exclude: string = CAPTURE_EXCLUDE_SELECTOR): { clone: Element; images: HTMLImageElement[] } {
  const images: HTMLImageElement[] = [];
  const view = root.ownerDocument.defaultView;
  const copy = (el: Element): Element | null => {
    if (el !== root && exclude && el.matches(exclude)) return null;
    const style = view ? view.getComputedStyle(el) : null;
    let out: Element;
    if (el instanceof HTMLCanvasElement) {
      const url = canvasUrl(el);
      if (!url) return null;
      const img = el.ownerDocument.createElement("img");
      img.setAttribute("src", url);
      img.setAttribute("alt", "");
      if (el.className) img.setAttribute("class", el.className);
      out = img;
    } else {
      out = el.cloneNode(false) as Element;
      if (out instanceof HTMLImageElement) {
        out.removeAttribute("srcset");
        out.removeAttribute("loading");
        images.push(out);
      }
    }
    if (style) out.setAttribute("style", inlineStyleText(style));
    if (!(el instanceof HTMLCanvasElement)) {
      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === Node.ELEMENT_NODE) {
          const c = copy(child as Element);
          if (c) out.appendChild(c);
        } else if (child.nodeType === Node.TEXT_NODE) {
          out.appendChild(child.cloneNode(false));
        }
      }
    }
    return out;
  };
  const clone = copy(root)!;
  return { clone, images };
}

function canvasUrl(canvas: HTMLCanvasElement): string | null {
  if (canvas.width === 0 || canvas.height === 0) return null;
  try {
    const url = canvas.toDataURL("image/png");
    return url.startsWith("data:image/png") ? url : null;
  } catch {
    return null;
  }
}

/** Replaces each image's non-data `src` with a data URL of the same bytes (an image left as a URL would not load inside the SVG). */
export async function inlineImageSources(images: readonly HTMLImageElement[]): Promise<void> {
  await Promise.all(
    images.map(async (img) => {
      const src = img.getAttribute("src");
      if (!src || src.startsWith("data:")) return;
      try {
        const response = await fetch(new URL(src, img.ownerDocument.baseURI).href);
        if (!response.ok) throw new Error(String(response.status));
        img.setAttribute("src", await blobToDataUrl(await response.blob()));
      } catch {
        img.removeAttribute("src");
      }
    }),
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * The SVG document that draws `content` (the root's clone, already serialised as XHTML) cut to `crop` and scaled by `scale`.
 * `rootStyle` places the clone so the crop's corner lands at 0,0.
 */
export function buildCaptureSvg(contentXhtml: string, crop: Rect, scale: number): string {
  const w = Math.max(1, Math.round(crop.width * scale));
  const h = Math.max(1, Math.round(crop.height * scale));
  const frame =
    `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;overflow:hidden;margin:0;padding:0;` +
    `width:${crop.width}px;height:${crop.height}px;transform:scale(${scale});transform-origin:0 0;">${contentXhtml}</div>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<foreignObject x="0" y="0" width="${w}" height="${h}">${frame}</foreignObject></svg>`
  );
}

/** Puts the root's clone at the crop's offset, and takes the stage's own box look away so only the pizza shows. */
function placeRoot(clone: Element, crop: Rect): void {
  const style = clone.getAttribute("style") ?? "";
  clone.setAttribute(
    "style",
    `${style}position:absolute;left:${-crop.x}px;top:${-crop.y}px;right:auto;bottom:auto;margin:0;transform:none;` +
      `background:transparent;box-shadow:none;border-color:transparent;outline:none;`,
  );
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Rasterises `root` cut to `crop` (root coordinates) at `scale`. */
export async function captureElement(root: Element, crop: Rect, scale: number, exclude: string = CAPTURE_EXCLUDE_SELECTOR): Promise<CaptureResult> {
  const { clone, images } = cloneForCapture(root, exclude);
  await inlineImageSources(images);
  placeRoot(clone, crop);
  const xhtml = new XMLSerializer().serializeToString(clone);
  const svg = buildCaptureSvg(xhtml, crop, scale);
  const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  if (!img) return { ok: false, reason: "load-failed" };
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(crop.width * scale));
  canvas.height = Math.max(1, Math.round(crop.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return { ok: false, reason: "no-2d" };
  // WebKit may draw a foreignObject picture before the images inside it have decoded: draw, give it two frames, then draw again.
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  await nextFrame();
  await nextFrame();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  } catch {
    return { ok: false, reason: "unreadable" };
  }
  let opaque = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) opaque += 1;
  if (opaque === 0) return { ok: false, reason: "blank" };
  return { ok: true, canvas };
}

function relativeRect(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
}

/** The baked pizza in `stage` (a `.pizza-stage`) as a square picture about `targetPx` wide. */
export async function capturePizzaImage(stage: Element, targetPx = 860): Promise<CaptureResult> {
  const parts = Array.from(stage.querySelectorAll(PIZZA_PART_SELECTOR)).map(relativeRect);
  const crop = pizzaCropRect(relativeRect(stage), parts);
  if (!crop) return { ok: false, reason: "no-pizza" };
  const scale = Math.max(1, Math.min(8, targetPx / crop.width));
  return captureElement(stage, crop, scale);
}
