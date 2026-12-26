import { afterEach, describe, expect, it, vi } from "vitest";
import { type AsyncKeyValueBackend } from "./nativeStorage";
import { initNativeStorage } from "./nativeStorageBoot";
import { getDefaultStorage, setDefaultStorageOverride } from "./persistence";

function makeMemoryBackend(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  const setSpy = vi.fn(async (key: string, value: string) => {
    store.set(key, value);
  });
  const backend: AsyncKeyValueBackend = {
    keys: async () => [...store.keys()],
    get: async (key) => store.get(key) ?? null,
    set: setSpy,
    remove: async (key) => {
      store.delete(key);
    },
  };
  return { backend, setSpy };
}

function dispatchHidden(): void {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

afterEach(() => {
  setDefaultStorageOverride(undefined);
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
});

describe("initNativeStorage lifecycle listener cleanup (#571)", () => {
  it("detaches the previous visibilitychange listener when initNativeStorage is called again", async () => {
    const first = makeMemoryBackend();
    first.setSpy.mockRejectedValueOnce(new Error("transient-1")).mockRejectedValueOnce(new Error("transient-2"));
    await initNativeStorage(first.backend);
    const firstStorage = getDefaultStorage();
    expect(firstStorage).not.toBeNull();
    firstStorage!.setItem("k", "v1");
    await vi.waitFor(() => expect(first.setSpy).toHaveBeenCalledTimes(2));

    // Re-initialize with a second backend; the first storage's listener must be removed
    const second = makeMemoryBackend();
    await initNativeStorage(second.backend);

    first.setSpy.mockClear();
    dispatchHidden();
    await Promise.resolve();
    await Promise.resolve();

    // If the old listener leaked, hiding the page retries the failed queue on `first.backend`.
    expect(first.setSpy).not.toHaveBeenCalled();
  });

  it("detaches the previous visibilitychange listener when a subsequent initNativeStorage fails", async () => {
    const first = makeMemoryBackend();
    first.setSpy.mockRejectedValueOnce(new Error("transient-1")).mockRejectedValueOnce(new Error("transient-2"));
    await initNativeStorage(first.backend);
    const firstStorage = getDefaultStorage();
    expect(firstStorage).not.toBeNull();
    firstStorage!.setItem("k", "v1");
    await vi.waitFor(() => expect(first.setSpy).toHaveBeenCalledTimes(2));

    const failingBackend: AsyncKeyValueBackend = {
      keys: async () => {
        throw new Error("read failed");
      },
      get: async () => null,
      set: async () => undefined,
      remove: async () => undefined,
    };
    await initNativeStorage(failingBackend);

    first.setSpy.mockClear();
    dispatchHidden();
    await Promise.resolve();
    await Promise.resolve();

    expect(first.setSpy).not.toHaveBeenCalled();
  });
});
