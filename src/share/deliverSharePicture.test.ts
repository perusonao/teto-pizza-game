import { afterEach, describe, expect, it, vi } from "vitest";
import { deliverSharePicture } from "./deliverSharePicture";

const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("deliverSharePicture (share images PR-2)", () => {
  it("the browser build downloads the PNG under the given name", async () => {
    const createObjectURL = vi.fn(() => "blob:share");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    await expect(deliverSharePicture(png, "teto-pizza-result-20261214-1530.png", false)).resolves.toBe("downloaded");
    expect(createObjectURL).toHaveBeenCalledWith(png);
    expect(clicked).toHaveLength(1);
    expect(clicked[0].download).toBe("teto-pizza-result-20261214-1530.png");
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("the app build opens the share sheet with the PNG file", async () => {
    const share = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...navigator, canShare: () => true, share });
    await expect(deliverSharePicture(png, "a.png", true)).resolves.toBe("shared");
    const files = (share.mock.calls[0] as unknown as [{ files: File[] }])[0].files;
    expect(files[0].name).toBe("a.png");
    expect(files[0].type).toBe("image/png");
  });

  it("the app build: closing the share sheet is a cancel, a refusal is unavailable", async () => {
    vi.stubGlobal("navigator", { ...navigator, canShare: () => true, share: vi.fn(async () => Promise.reject(Object.assign(new Error("x"), { name: "AbortError" }))) });
    await expect(deliverSharePicture(png, "a.png", true)).resolves.toBe("cancelled");
    vi.stubGlobal("navigator", { ...navigator, canShare: () => true, share: vi.fn(async () => Promise.reject(new Error("no"))) });
    await expect(deliverSharePicture(png, "a.png", true)).resolves.toBe("unavailable");
    vi.stubGlobal("navigator", { ...navigator, canShare: () => false, share: vi.fn() });
    await expect(deliverSharePicture(png, "a.png", true)).resolves.toBe("unavailable");
  });

  it("the app build: a throwing or non-function canShare resolves to unavailable instead of rejecting", async () => {
    const share = vi.fn();
    vi.stubGlobal("navigator", {
      ...navigator,
      canShare: vi.fn(() => {
        throw new Error("canShare threw");
      }),
      share,
    });
    await expect(deliverSharePicture(png, "a.png", true)).resolves.toBe("unavailable");
    expect(share).not.toHaveBeenCalled();

    vi.stubGlobal("navigator", { ...navigator, canShare: true as unknown as Navigator["canShare"], share });
    await expect(deliverSharePicture(png, "a.png", true)).resolves.toBe("unavailable");
    expect(share).not.toHaveBeenCalled();
  });
});
