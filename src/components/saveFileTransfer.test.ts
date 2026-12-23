import { afterEach, describe, expect, it, vi } from "vitest";
import { deliverExportFile } from "./saveFileTransfer";

describe("saveFileTransfer (deliverExportFile)", () => {
  const originalCanShare = Object.getOwnPropertyDescriptor(navigator, "canShare");
  const originalShare = Object.getOwnPropertyDescriptor(navigator, "share");

  afterEach(() => {
    if (originalCanShare) Object.defineProperty(navigator, "canShare", originalCanShare);
    else Reflect.deleteProperty(navigator, "canShare");
    if (originalShare) Object.defineProperty(navigator, "share", originalShare);
    else Reflect.deleteProperty(navigator, "share");
  });

  function stubNavigatorShare(canShare: unknown, share: unknown) {
    Object.defineProperty(navigator, "canShare", { value: canShare, configurable: true, writable: true });
    Object.defineProperty(navigator, "share", { value: share, configurable: true, writable: true });
  }

  it("appBuild: returns 'unavailable' when navigator.canShare throws instead of rejecting", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNavigatorShare(
      () => {
        throw new TypeError("unsupported share data");
      },
      share,
    );
    await expect(deliverExportFile('{"ok":true}', "save.json", true)).resolves.toBe("unavailable");
    expect(share).not.toHaveBeenCalled();
  });

  it("appBuild: returns 'unavailable' when navigator.canShare or navigator.share is not a function", async () => {
    stubNavigatorShare("not-a-function", vi.fn());
    await expect(deliverExportFile('{"ok":true}', "save.json", true)).resolves.toBe("unavailable");

    stubNavigatorShare(() => true, "not-a-function");
    await expect(deliverExportFile('{"ok":true}', "save.json", true)).resolves.toBe("unavailable");
  });

  it("appBuild: shares when supported, maps AbortError to 'cancelled' and other errors to 'unavailable'", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNavigatorShare(() => true, share);
    await expect(deliverExportFile('{"ok":true}', "save.json", true)).resolves.toBe("shared");
    expect(share).toHaveBeenCalledTimes(1);

    const abortErr = new Error("user cancelled");
    abortErr.name = "AbortError";
    stubNavigatorShare(() => true, vi.fn().mockRejectedValue(abortErr));
    await expect(deliverExportFile('{"ok":true}', "save.json", true)).resolves.toBe("cancelled");

    stubNavigatorShare(() => true, vi.fn().mockRejectedValue(new Error("boom")));
    await expect(deliverExportFile('{"ok":true}', "save.json", true)).resolves.toBe("unavailable");
  });
});
