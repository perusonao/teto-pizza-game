/**
 * M-13 (M2 design §5.1-8; M2-3 / M2-4): waiting for the save to be confirmed where it lives, before the game shows or does something
 * that assumes it (the promotion's celebration; the reload after an import).
 */
import { getDefaultStorage, type StorageLike } from "./persistence";

/**
 * Waits until the save is confirmed where it lives. The browser's storage is synchronous (already confirmed); the
 * app's native storage confirms with `flush()`. `failed`: the native store did not confirm it yet (the adapter keeps retrying);
 * the caller says so instead of going on as if it were stored.
 */
export async function confirmSaveDurable(storage: StorageLike | null = getDefaultStorage()): Promise<"ok" | "failed"> {
  const flush = (storage as { flush?: unknown } | null)?.flush;
  if (typeof flush !== "function") return "ok";
  try {
    await (flush as () => Promise<void>).call(storage);
    return "ok";
  } catch {
    return "failed";
  }
}
