import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareEntryButton, SharePictureSheet } from "./SharePictureSheet";
import type { ShareTarget } from "../share/shareTarget";
import type { SharePicture } from "../share/shareImages";
import type { ShareCardInput } from "../share/shareCardModel";

const RESULT: ShareTarget = { kind: "result", recipeNameJa: "マルゲリータ", stars: 4, total: 82, defaultSpoilerFree: false };
const DISCOVERY: ShareTarget = { kind: "discovery", recipeNameJa: "マルゲリータ", stars: 4, total: 82, defaultSpoilerFree: true };

function fakePicture(input: ShareCardInput, pizzaOk = true): SharePicture {
  return {
    model: { kind: input.kind, spoilerFree: input.spoilerFree } as unknown as SharePicture["model"],
    canvas: document.createElement("canvas"),
    pizzaCapture: input.spoilerFree ? null : pizzaOk ? { ok: true, canvas: document.createElement("canvas") } : { ok: false, reason: "unreadable" },
  };
}

let urls = 0;
beforeEach(() => {
  urls = 0;
  URL.createObjectURL = vi.fn(() => `blob:pic-${++urls}`);
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const png = () => Promise.resolve(new Blob(["png"], { type: "image/png" }));

describe("SharePictureSheet (share images PR-2)", () => {
  it("makes the result picture showing everything first, then again spoiler-free when the switch is turned on", async () => {
    const make = vi.fn(async (input: ShareCardInput) => fakePicture(input));
    const stage = document.createElement("div");
    render(<SharePictureSheet target={RESULT} getStage={() => stage} onClose={() => {}} make={make} toPng={png} />);

    expect(screen.getByRole("dialog", { name: "結果のシェア画像" })).toBeInTheDocument();
    expect(screen.getByTestId("share-save")).toBeDisabled();
    const img = await screen.findByRole("img", { name: "シェア画像のプレビュー" });
    expect(img).toHaveAttribute("src", "blob:pic-1");
    expect(make).toHaveBeenLastCalledWith({ kind: "result", recipeNameJa: "マルゲリータ", stars: 4, total: 82, spoilerFree: false }, stage);

    const sw = screen.getByRole("switch", { name: "ネタバレなし" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(screen.getByRole("img", { name: "シェア画像のプレビュー" })).toHaveAttribute("src", "blob:pic-2"));
    expect(make).toHaveBeenLastCalledWith(expect.objectContaining({ spoilerFree: true }), stage);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:pic-1");
    expect(screen.getByText("ピザとレシピ名を伏せて、★と点数は残します")).toBeInTheDocument();
  });

  it("the discovery card starts spoiler-free", async () => {
    const make = vi.fn(async (input: ShareCardInput) => fakePicture(input));
    render(<SharePictureSheet target={DISCOVERY} getStage={() => null} onClose={() => {}} make={make} toPng={png} />);
    expect(screen.getByRole("dialog", { name: "発見カード" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "ネタバレなし" })).toHaveAttribute("aria-checked", "true");
    await screen.findByRole("img", { name: "シェア画像のプレビュー" });
    expect(make).toHaveBeenCalledWith({ kind: "discovery", recipeNameJa: "マルゲリータ", spoilerFree: true }, null);
  });

  it("saves the PNG under a dated name and says so", async () => {
    const deliver = vi.fn(async () => "downloaded" as const);
    render(
      <SharePictureSheet
        target={RESULT}
        getStage={() => null}
        onClose={() => {}}
        make={async (input) => fakePicture(input)}
        toPng={png}
        deliver={deliver}
        now={() => new Date(2026, 11, 14, 15, 30)}
      />,
    );
    await screen.findByRole("img", { name: "シェア画像のプレビュー" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "画像を保存" }));
    });
    expect(deliver).toHaveBeenCalledWith(expect.any(Blob), "teto-pizza-result-20261214-1530.png");
    expect(screen.getByTestId("share-save-status")).toHaveTextContent("画像を保存しました");
  });

  it("a cancelled share sheet says nothing; an unavailable one says it could not save", async () => {
    let outcome: "cancelled" | "unavailable" = "cancelled";
    render(<SharePictureSheet target={RESULT} getStage={() => null} onClose={() => {}} make={async (i) => fakePicture(i)} toPng={png} deliver={async () => outcome} />);
    await screen.findByRole("img", { name: "シェア画像のプレビュー" });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "画像を保存" })));
    expect(screen.getByTestId("share-save-status")).toHaveTextContent("");
    outcome = "unavailable";
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "画像を保存" })));
    expect(screen.getByTestId("share-save-status")).toHaveTextContent("この端末では保存できませんでした");
  });

  it("tells the player when the pizza could not be pictured, and when no picture could be made", async () => {
    const { unmount } = render(
      <SharePictureSheet target={RESULT} getStage={() => null} onClose={() => {}} make={async (i) => fakePicture(i, false)} toPng={png} />,
    );
    expect(await screen.findByTestId("share-pizza-missing")).toBeInTheDocument();
    unmount();
    render(<SharePictureSheet target={RESULT} getStage={() => null} onClose={() => {}} make={async () => null} toPng={png} />);
    expect(await screen.findByText("画像を作れませんでした")).toBeInTheDocument();
    expect(screen.getByTestId("share-save")).toBeDisabled();
  });

  it("closes from ×, Escape and the backdrop", async () => {
    const onClose = vi.fn();
    render(<SharePictureSheet target={RESULT} getStage={() => null} onClose={onClose} make={async (i) => fakePicture(i)} toPng={png} />);
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByTestId("share-sheet"));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

describe("ShareEntryButton", () => {
  it("is a named button", () => {
    const onClick = vi.fn();
    render(<ShareEntryButton onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "この結果のシェア画像を作る" }));
    expect(onClick).toHaveBeenCalled();
  });
});

describe("SharePictureSheet SNS share (share images PR-3)", () => {
  const make = async (input: ShareCardInput) => fakePicture(input);

  it("with the flag off (as until release) there is no 「SNSでシェア」, even where the share sheet could take it", async () => {
    render(<SharePictureSheet target={RESULT} getStage={() => null} onClose={() => {}} make={make} toPng={png} canShareSns={() => true} />);
    await screen.findByRole("img", { name: "シェア画像のプレビュー" });
    expect(screen.queryByTestId("share-sns")).toBeNull();
    expect(screen.getByRole("button", { name: "画像を保存" })).toBeInTheDocument();
  });

  it("with the flag on but no share sheet for a picture with words, there is no 「SNSでシェア」", async () => {
    render(<SharePictureSheet target={RESULT} getStage={() => null} onClose={() => {}} make={make} toPng={png} sns canShareSns={() => false} />);
    await screen.findByRole("img", { name: "シェア画像のプレビュー" });
    expect(screen.queryByTestId("share-sns")).toBeNull();
  });

  it("hands the picture and the post text for the switch position to the share sheet, and says so", async () => {
    const shareSns = vi.fn(async () => "shared" as const);
    render(
      <SharePictureSheet
        target={RESULT}
        getStage={() => null}
        onClose={() => {}}
        make={make}
        toPng={png}
        sns
        canShareSns={() => true}
        shareSns={shareSns}
        now={() => new Date(2026, 11, 14, 15, 30)}
      />,
    );
    await screen.findByRole("img", { name: "シェア画像のプレビュー" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "SNSでシェア" }));
    });
    expect(shareSns).toHaveBeenLastCalledWith(
      expect.any(Blob),
      "teto-pizza-result-20261214-1530.png",
      "てっちゃんのピザ屋さんで「マルゲリータ」を作ったよ ★★★★☆ 82点\n#てっちゃんのピザ屋さん",
    );
    expect(screen.getByTestId("share-save-status")).toHaveTextContent("共有シートに渡しました");

    fireEvent.click(screen.getByRole("switch", { name: "ネタバレなし" }));
    await waitFor(() => expect(screen.getByRole("img", { name: "シェア画像のプレビュー" })).toHaveAttribute("src", "blob:pic-2"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "SNSでシェア" }));
    });
    expect(shareSns).toHaveBeenLastCalledWith(expect.any(Blob), expect.any(String), "てっちゃんのピザ屋さんでピザを作ったよ ★★★★☆ 82点\n#てっちゃんのピザ屋さん");
  });

  it("a cancel leaves no message; a refusal says it could not share", async () => {
    let outcome: "cancelled" | "unavailable" = "cancelled";
    const shareSns = vi.fn(async () => outcome);
    render(<SharePictureSheet target={DISCOVERY} getStage={() => null} onClose={() => {}} make={make} toPng={png} sns canShareSns={() => true} shareSns={shareSns} />);
    await screen.findByRole("img", { name: "シェア画像のプレビュー" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "SNSでシェア" }));
    });
    expect(screen.getByTestId("share-save-status")).toHaveTextContent("");
    outcome = "unavailable";
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "SNSでシェア" }));
    });
    expect(screen.getByTestId("share-save-status")).toHaveTextContent("この端末ではシェアできませんでした");
  });

  it("ignores a stale save completion after toggling spoiler-free, guards rapid double-clicks, and recovers on rejection", async () => {
    let resolveFirst!: (outcome: "downloaded") => void;
    const deliver = vi
      .fn<(_png: Blob, _fileName: string) => Promise<"downloaded" | "unavailable">>()
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce("downloaded");

    render(<SharePictureSheet target={RESULT} getStage={() => null} onClose={() => {}} make={make} toPng={png} deliver={deliver} />);
    await screen.findByRole("img", { name: "シェア画像のプレビュー" });

    // Rapid double-click in the same tick must only trigger deliver once.
    const saveBtn = screen.getByTestId("share-save");
    fireEvent.click(saveBtn);
    fireEvent.click(saveBtn);
    expect(deliver).toHaveBeenCalledTimes(1);

    // Toggling spoiler-free resets saveState; the stale in-flight save resolving later must not overwrite it.
    fireEvent.click(screen.getByRole("switch", { name: "ネタバレなし" }));
    await waitFor(() => expect(screen.getByRole("img", { name: "シェア画像のプレビュー" })).toHaveAttribute("src", "blob:pic-2"));
    await act(async () => {
      resolveFirst("downloaded");
    });
    expect(screen.getByTestId("share-save-status")).toHaveAttribute("data-save-state", "idle");
    expect(screen.getByTestId("share-save-status")).toHaveTextContent("");

    // A rejected deliver must recover from "saving" to "unavailable" so the user can retry.
    await act(async () => {
      fireEvent.click(screen.getByTestId("share-save"));
    });
    expect(screen.getByTestId("share-save-status")).toHaveAttribute("data-save-state", "unavailable");
    expect(screen.getByTestId("share-save")).not.toBeDisabled();

    // Retry succeeds after recovery.
    await act(async () => {
      fireEvent.click(screen.getByTestId("share-save"));
    });
    expect(screen.getByTestId("share-save-status")).toHaveAttribute("data-save-state", "downloaded");
  });
});
