import { describe, expect, it, vi } from "vitest";
import { canShareSnsPost, SHARE_STORE_URL, shareSnsPost, snsPostText } from "./snsShare";
import { SNS_SHARE_ENABLED } from "./snsShareFlag";
import type { ShareTarget } from "./shareTarget";

const RESULT: ShareTarget = { kind: "result", recipeNameJa: "マルゲリータ", stars: 4, total: 82, defaultSpoilerFree: false };
const DISCOVERY: ShareTarget = { kind: "discovery", recipeNameJa: "ビスマルク", stars: 3, total: 70, defaultSpoilerFree: true };
const png = new Blob(["png"], { type: "image/png" });

describe("SNS share (share images PR-3)", () => {
  it("stays OFF until release, with no store URL yet", () => {
    expect(SNS_SHARE_ENABLED).toBe(false);
    expect(SHARE_STORE_URL).toBeNull();
  });

  it("the post text: what happened on line 1 (★ and points for a result), the hashtag on line 2", () => {
    expect(snsPostText(RESULT, false)).toBe("てっちゃんのピザ屋さんで「マルゲリータ」を作ったよ ★★★★☆ 82点\n#てっちゃんのピザ屋さん");
    expect(snsPostText(DISCOVERY, false)).toBe("てっちゃんのピザ屋さんで新しいピザ「ビスマルク」を発見！\n#てっちゃんのピザ屋さん");
  });

  it("spoiler-free never names the recipe; the result keeps its ★ and points", () => {
    const result = snsPostText(RESULT, true);
    expect(result).toBe("てっちゃんのピザ屋さんでピザを作ったよ ★★★★☆ 82点\n#てっちゃんのピザ屋さん");
    expect(result).not.toContain("マルゲリータ");
    const discovery = snsPostText(DISCOVERY, true);
    expect(discovery).toBe("てっちゃんのピザ屋さんで新しいピザを発見！\n#てっちゃんのピザ屋さん");
    expect(discovery).not.toContain("ビスマルク");
  });

  it("no total: ★ only; no hashtags: one line", () => {
    expect(snsPostText({ ...RESULT, total: null }, false, [])).toBe("てっちゃんのピザ屋さんで「マルゲリータ」を作ったよ ★★★★☆");
  });

  it("canShareSnsPost needs a share sheet that takes a picture with words", () => {
    expect(canShareSnsPost(undefined)).toBe(false);
    expect(canShareSnsPost({ share: vi.fn(), canShare: undefined as unknown as Navigator["canShare"] })).toBe(false);
    expect(canShareSnsPost({ share: vi.fn(), canShare: vi.fn(() => false) })).toBe(false);
    expect(canShareSnsPost({ share: vi.fn(), canShare: vi.fn(() => { throw new Error("x"); }) })).toBe(false);
    const canShare = vi.fn(() => true);
    expect(canShareSnsPost({ share: vi.fn(), canShare })).toBe(true);
    expect(canShare).toHaveBeenCalledWith({ files: [expect.any(File)], text: "x" });
  });

  it("shareSnsPost hands the PNG and the words (and the URL once there is one) to the share sheet", async () => {
    const share = vi.fn(async () => {});
    const canShare = vi.fn(() => true);
    expect(await shareSnsPost(png, "teto-pizza-result-20261214-1530.png", "words", null, { share, canShare })).toBe("shared");
    const data = (share.mock.calls[0] as unknown as [ShareData])[0];
    expect(data.text).toBe("words");
    expect(data.url).toBeUndefined();
    expect(data.files?.[0]).toBeInstanceOf(File);
    expect(data.files?.[0].name).toBe("teto-pizza-result-20261214-1530.png");
    expect(data.files?.[0].type).toBe("image/png");

    await shareSnsPost(png, "a.png", "words", "https://example.com/app", { share, canShare });
    expect((share.mock.calls[1] as unknown as [ShareData])[0].url).toBe("https://example.com/app");
  });

  it("cancel, refusal and no share sheet", async () => {
    const abort = Object.assign(new Error("cancel"), { name: "AbortError" });
    expect(await shareSnsPost(png, "a.png", "w", null, { share: vi.fn(async () => { throw abort; }), canShare: () => true })).toBe("cancelled");
    expect(await shareSnsPost(png, "a.png", "w", null, { share: vi.fn(async () => { throw new Error("no"); }), canShare: () => true })).toBe("unavailable");
    expect(await shareSnsPost(png, "a.png", "w", null, { share: vi.fn(), canShare: () => false })).toBe("unavailable");
    expect(await shareSnsPost(png, "a.png", "w", null, undefined)).toBe("unavailable");
  });
});
