import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GetMyProfileResult, SetDisplayNameResult } from "../firebase";

const getMyProfile = vi.fn<() => Promise<GetMyProfileResult>>();
const setDisplayName = vi.fn<(input: { displayName: string }) => Promise<SetDisplayNameResult>>();

vi.mock("../firebase", () => ({
  getMyProfile: () => getMyProfile(),
  setDisplayName: (input: { displayName: string }) => setDisplayName(input),
  FALLBACK_DISPLAY_NAME: "ななしピザ職人",
}));

afterEach(() => {
  cleanup();
  getMyProfile.mockReset();
  setDisplayName.mockReset();
});

async function renderOverlay() {
  const { SettingsOverlay } = await import("./SettingsOverlay");
  const onClose = vi.fn();
  const onResetGameData = vi.fn(() => true);
  render(<SettingsOverlay onClose={onClose} onResetGameData={onResetGameData} />);
  return { onClose, onResetGameData };
}

describe("SettingsOverlay -- プレイヤー名", () => {
  it("loading: preserves edits while waiting for the profile and defers saving", async () => {
    let resolveFetch!: (value: GetMyProfileResult) => void;
    getMyProfile.mockReturnValue(new Promise((resolve) => (resolveFetch = resolve)));
    await renderOverlay();
    expect(screen.getByText("プレイヤー名を読み込んでいます…")).toBeInTheDocument();
    const input = screen.getByLabelText("現在の名前");
    const save = screen.getByRole("button", { name: "保存" });
    await userEvent.type(input, "Teto");
    expect(save).toBeDisabled();
    resolveFetch({ status: "success", profile: { displayName: "Alice" } });
    await waitFor(() => expect(save).toBeEnabled());
    expect(input).toHaveValue("Teto");
  });

  it("#1221: Enter in the name field saves, but not while an IME conversion is being confirmed", async () => {
    getMyProfile.mockResolvedValue({ status: "success", profile: { displayName: "Alice" } });
    setDisplayName.mockResolvedValue({ status: "success", displayName: "Bob" });
    await renderOverlay();
    const input = screen.getByLabelText("現在の名前");
    await waitFor(() => expect(input).toHaveValue("Alice"));
    await userEvent.clear(input);
    await userEvent.type(input, "Bob");
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
    expect(setDisplayName).not.toHaveBeenCalled();
    await userEvent.type(input, "{Enter}");
    expect(setDisplayName).toHaveBeenCalledExactlyOnceWith({ displayName: "Bob" });
    expect(await screen.findByText(/保存しました/)).toBeInTheDocument();
  });

  it("#971: a profile read that never answers ends in the load-failed note and saving is allowed (not 読み込み中… with a dead save button)", async () => {
    vi.useFakeTimers();
    try {
      getMyProfile.mockReturnValue(new Promise(() => undefined));
      await renderOverlay();
      const save = screen.getByRole("button", { name: "保存" });
      expect(screen.getByText("プレイヤー名を読み込んでいます…")).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(9_999); });
      expect(save).toBeDisabled();
      await act(async () => { await vi.advanceTimersByTimeAsync(2); });
      expect(screen.queryByText("プレイヤー名を読み込んでいます…")).toBeNull();
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(save).toBeEnabled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("fallback: shows the fallback name as placeholder text when no profile exists", async () => {
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    await renderOverlay();
    await waitFor(() =>
      expect(screen.getByPlaceholderText("ななしピザ職人")).toBeInTheDocument(),
    );
    expect(screen.getByLabelText("現在の名前")).toHaveValue("");
  });

  it("existing name: pre-fills the input with the current profile's displayName", async () => {
    getMyProfile.mockResolvedValue({ status: "success", profile: { displayName: "Alice" } });
    await renderOverlay();
    await waitFor(() => expect(screen.getByLabelText("現在の名前")).toHaveValue("Alice"));
  });

  it("Firebase unavailable while the device is offline: shows an offline message instead of the input", async () => {
    const onLine = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    try {
      getMyProfile.mockResolvedValue({ status: "unavailable" });
      await renderOverlay();
      await waitFor(() =>
        expect(screen.getByText("オフラインのためプレイヤー名機能を利用できません。")).toBeInTheDocument(),
      );
      expect(screen.queryByLabelText("現在の名前")).not.toBeInTheDocument();
    } finally {
      onLine.mockRestore();
    }
  });

  it("regression: Firebase unavailable while the device is ONLINE must not claim offline (no red offline text)", async () => {
    const onLine = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
    try {
      getMyProfile.mockResolvedValue({ status: "unavailable" });
      await renderOverlay();
      await waitFor(() =>
        expect(screen.getByText("現在プレイヤー名機能を利用できません。")).toBeInTheDocument(),
      );
      expect(screen.queryByText("オフラインのためプレイヤー名機能を利用できません。")).not.toBeInTheDocument();
      expect(screen.getByText("現在プレイヤー名機能を利用できません。")).not.toHaveClass(
        "settings-overlay__profile-status",
      );
    } finally {
      onLine.mockRestore();
    }
  });

  it("save / success: saving a new name calls setDisplayName and shows the accepted name", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    setDisplayName.mockResolvedValue({ status: "success", displayName: "Alice" });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.type(input, "Alice");
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(screen.getByText("保存しました。")).toBeInTheDocument());
    expect(setDisplayName).toHaveBeenCalledWith({ displayName: "Alice" });
    expect(input).toHaveValue("Alice");
  });

  it("save button disables itself while a save is in flight (double-submit guard)", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    let resolveSave!: (value: SetDisplayNameResult) => void;
    setDisplayName.mockReturnValue(new Promise((resolve) => (resolveSave = resolve)));
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.type(input, "Alice");
    const saveButton = screen.getByRole("button", { name: "保存" });
    await user.click(saveButton);

    expect(screen.getByRole("button", { name: "保存中…" })).toBeDisabled();
    expect(setDisplayName).toHaveBeenCalledTimes(1);
    resolveSave({ status: "success", displayName: "Alice" });
    await waitFor(() => expect(screen.getByText("保存しました。")).toBeInTheDocument());
  });

  it("validation error (client-side pre-check): an empty name is rejected without calling setDisplayName", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: { displayName: "Alice" } });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.clear(input);
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(screen.getByText("名前を入力してください。")).toBeInTheDocument());
    expect(setDisplayName).not.toHaveBeenCalled();
  });

  it("validation error (client-side pre-check): a reserved name is rejected without calling setDisplayName", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.type(input, "あなた");
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(screen.getByText("その名前は使用できません。")).toBeInTheDocument());
    expect(setDisplayName).not.toHaveBeenCalled();
  });

  it("validation error (server-side): the server rejecting still surfaces a validation message", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    setDisplayName.mockResolvedValue({ status: "invalid-argument", message: "server said no" });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.type(input, "Alice");
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(screen.getByText("入力内容を確認してください。")).toBeInTheDocument());
  });

  it("cooldown: shows a cooldown message when the server rejects a too-soon rename", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: { displayName: "Alice" } });
    setDisplayName.mockResolvedValue({ status: "cooldown", message: "too soon" });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.clear(input);
    await user.type(input, "Bob");
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(
        screen.getByText("しばらく時間をおいてから変更してください（変更は60秒に1回までです）。"),
      ).toBeInTheDocument(),
    );
  });

  it("server error (any other failure status): shows a generic retry message", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    setDisplayName.mockResolvedValue({ status: "failed", message: "network down" });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.type(input, "Alice");
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(screen.getByText("保存に失敗しました。もう一度お試しください。")).toBeInTheDocument(),
    );
  });

  it("editing the input after a validation error clears the previous message", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() => expect(screen.getByText("名前を入力してください。")).toBeInTheDocument());

    await user.type(input, "A");
    expect(screen.queryByText("名前を入力してください。")).not.toBeInTheDocument();
  });

  it("a long (20 codepoint) name does not overflow / is accepted by client validation", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    setDisplayName.mockResolvedValue({ status: "success", displayName: "A".repeat(20) });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.type(input, "A".repeat(20));
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(screen.getByText("保存しました。")).toBeInTheDocument());
    expect(setDisplayName).toHaveBeenCalledWith({ displayName: "A".repeat(20) });
  });

  it("existing Full Game Reset flow remains functional alongside the new profile section", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    const { onResetGameData } = await renderOverlay();

    await user.click(screen.getByRole("button", { name: "ゲームデータをリセット" }));
    expect(
      screen.getByRole("heading", { name: "ゲームデータをリセットしますか？" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "最初からやり直す" }));
    expect(onResetGameData).toHaveBeenCalledTimes(1);
  });

  it("recovers immediately when getMyProfile rejects instead of hanging until timeout", async () => {
    getMyProfile.mockRejectedValue(new Error("profile read crash"));
    await renderOverlay();

    await waitFor(() =>
      expect(screen.getByText("名前の読み込みに失敗しました。")).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "保存" })).not.toBeDisabled();
  });

  it("releases the save lock and shows an error when setDisplayName rejects, allowing retry", async () => {
    const user = userEvent.setup();
    getMyProfile.mockResolvedValue({ status: "success", profile: null });
    setDisplayName
      .mockRejectedValueOnce(new Error("rpc crash"))
      .mockResolvedValueOnce({ status: "success", displayName: "Bob" });
    await renderOverlay();

    const input = await screen.findByLabelText("現在の名前");
    await user.type(input, "Bob");
    await user.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(screen.getByText("保存に失敗しました。もう一度お試しください。")).toBeInTheDocument(),
    );
    const saveBtn = screen.getByRole("button", { name: "保存" });
    expect(saveBtn).not.toBeDisabled();

    await user.click(saveBtn);
    await waitFor(() => expect(screen.getByText("保存しました。")).toBeInTheDocument());
    expect(setDisplayName).toHaveBeenCalledTimes(2);
  });
});

describe("SettingsOverlay -- 本編（本編購入 1.0 PR-4）", () => {
  async function renderWith(purchase: { owned: boolean; onOpen: () => void } | null) {
    getMyProfile.mockReturnValue(new Promise(() => {}));
    const { SettingsOverlay } = await import("./SettingsOverlay");
    render(<SettingsOverlay onClose={vi.fn()} onResetGameData={vi.fn(() => true)} purchase={purchase} />);
  }

  it("no section while the purchase feature is off (App passes nothing)", async () => {
    await renderWith(null);
    expect(screen.queryByTestId("settings-purchase-section")).toBeNull();
  });

  it("without the full game: 「本編を見る」 opens the purchase sheet", async () => {
    const onOpen = vi.fn();
    await renderWith({ owned: false, onOpen });
    await userEvent.click(screen.getByTestId("settings-purchase-open"));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("with the full game: a thank-you line, no button", async () => {
    await renderWith({ owned: true, onOpen: vi.fn() });
    expect(screen.getByTestId("settings-purchase-owned")).toHaveTextContent("本編を遊べます。");
    expect(screen.queryByTestId("settings-purchase-open")).toBeNull();
  });
});
