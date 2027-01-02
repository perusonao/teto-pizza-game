// Hermetic tests for iOS App Store / Google Play store submission readiness.
// Run: node --test scripts/store/store-readiness.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parsePngHeader, verifyStoreReadiness } from "./verify-store-readiness.mjs";

const rootDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("verifyStoreReadiness: all store readiness checks pass on repository", () => {
  const result = verifyStoreReadiness(rootDir);
  const failures = result.checks.filter((c) => !c.ok);
  assert.deepEqual(failures, [], `Failed checks: ${failures.map((f) => `${f.id}: ${f.message}`).join("; ")}`);
  assert.equal(result.ok, true);
  assert.ok(result.checks.length >= 9);
});

test("parsePngHeader: distinguishes opaque RGB (colorType 2) from RGBA (colorType 6)", () => {
  const makeHeader = (width, height, colorType) => {
    const buf = Buffer.alloc(26);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
    buf.writeUInt32BE(13, 8);
    buf.write("IHDR", 12, "ascii");
    buf.writeUInt32BE(width, 16);
    buf.writeUInt32BE(height, 20);
    buf[24] = 8;
    buf[25] = colorType;
    return buf;
  };

  const rgb = parsePngHeader(makeHeader(1024, 1024, 2));
  assert.deepEqual(rgb, { width: 1024, height: 1024, bitDepth: 8, colorType: 2, hasAlpha: false });

  const rgba = parsePngHeader(makeHeader(1024, 1024, 6));
  assert.deepEqual(rgba, { width: 1024, height: 1024, bitDepth: 8, colorType: 6, hasAlpha: true });

  assert.equal(parsePngHeader(Buffer.from("not a png")), null);
});
