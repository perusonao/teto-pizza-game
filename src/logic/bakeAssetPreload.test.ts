import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BAKE_PRELOAD_IMAGE_SRCS,
  isBakeAssetPreloaded,
  preloadBakeAssets,
  resetBakeAssetPreloadForTests,
} from "./bakeAssetPreload";

interface FakeImage {
  src: string;
  decoding: string;
  complete: boolean;
  naturalWidth: number;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  decode?: () => Promise<void>;
}

describe("bakeAssetPreload (Issue #1101)", () => {
  let created: FakeImage[];
  let decodeResolvers: Array<() => void>;
  let decodeRejectors: Array<(reason?: unknown) => void>;

  beforeEach(() => {
    resetBakeAssetPreloadForTests();
    created = [];
    decodeResolvers = [];
    decodeRejectors = [];

    class MockImage implements FakeImage {
      src = "";
      decoding = "";
      complete = false;
      naturalWidth = 0;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      decode() {
        return new Promise<void>((resolve, reject) => {
          decodeResolvers.push(resolve);
          decodeRejectors.push(reject);
        });
      }
      constructor() {
        created.push(this);
      }
    }

    vi.stubGlobal("Image", MockImage);
  });

  afterEach(() => {
    resetBakeAssetPreloadForTests();
    vi.unstubAllGlobals();
  });

  it("preloads BAKE images idempotently and marks them ready after load + decode", async () => {
    const targetSrc = BAKE_PRELOAD_IMAGE_SRCS[0];
    expect(isBakeAssetPreloaded(targetSrc)).toBe(false);

    preloadBakeAssets();
    preloadBakeAssets(); // idempotent while loading

    expect(created).toHaveLength(BAKE_PRELOAD_IMAGE_SRCS.length);
    expect(created[0].src).toBe(targetSrc);
    expect(created[0].decoding).toBe("async");
    expect(isBakeAssetPreloaded(targetSrc)).toBe(false);

    created[0].onload?.();
    expect(decodeResolvers).toHaveLength(1);
    expect(isBakeAssetPreloaded(targetSrc)).toBe(false);

    decodeResolvers[0]();
    await Promise.resolve();
    expect(isBakeAssetPreloaded(targetSrc)).toBe(true);

    // Idempotent once ready: no duplicate fetch
    preloadBakeAssets();
    expect(created).toHaveLength(BAKE_PRELOAD_IMAGE_SRCS.length);
  });

  it("still marks ready when decode() rejects after onload (image already fetched)", async () => {
    const targetSrc = BAKE_PRELOAD_IMAGE_SRCS[0];
    preloadBakeAssets();
    created[0].onload?.();
    decodeRejectors[0](new Error("decode unsupported"));
    await Promise.resolve();
    await Promise.resolve();
    expect(isBakeAssetPreloaded(targetSrc)).toBe(true);
  });

  it("retries a previously failed preload on the next call", () => {
    const targetSrc = BAKE_PRELOAD_IMAGE_SRCS[0];
    preloadBakeAssets();
    expect(created).toHaveLength(1);

    created[0].onerror?.();
    expect(isBakeAssetPreloaded(targetSrc)).toBe(false);

    preloadBakeAssets();
    expect(created).toHaveLength(2);
    expect(created[1].src).toBe(targetSrc);
  });

  it("marks ready immediately when Image is already cached synchronously without decode()", () => {
    class CachedImage {
      src = "";
      decoding = "";
      complete = true;
      naturalWidth = 480;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
    }
    vi.stubGlobal("Image", CachedImage);

    const targetSrc = BAKE_PRELOAD_IMAGE_SRCS[0];
    preloadBakeAssets();
    expect(isBakeAssetPreloaded(targetSrc)).toBe(true);
  });

  it("is a safe no-op when global Image is unavailable", () => {
    vi.stubGlobal("Image", undefined);
    expect(() => preloadBakeAssets()).not.toThrow();
    expect(isBakeAssetPreloaded()).toBe(false);
  });
});
