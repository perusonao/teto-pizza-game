import "./test/legacyProgression";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { STARTER_INGREDIENT_IDS } from "./data/ingredients";
import { BAKE_SPEED_PCT_PER_S } from "./logic/bakeProgress";
import { DOUGH_RADIUS } from "./logic/pizzaCoordinates";
import { SAVE_STORAGE_KEY } from "./state/persistence";

/**
 * Issue #939 regression suite: leaving an in-progress round via 🏠ホーム uses the in-app
 * LeaveHomeConfirmDialog across every step that previously called browser-native `window.confirm`
 * (SAUCE, CHEESE, TOPPING, BAKE, POST_BAKE/CUT, Lunch Rush). DOUGH stays unconfirmed, Dinner keeps
 * DinnerAbandonDialog, and `window.confirm` is never invoked anywhere.
 */

function seedMargheritaDiscovered() {
  window.localStorage.setItem(
    SAVE_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: 2,
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 85, bestStars: 3, timesMade: 1 }],
      pitzBalance: 500,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS],
      inventory: { "tomato-sauce": 20, mozzarella: 20, basil: 20 },
    }),
  );
}

function mockDoughRect() {
  const dough = document.querySelector(".pizza-dough") as HTMLElement;
  vi.spyOn(dough, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    width: 300,
    height: 300,
    right: 300,
    bottom: 300,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  return dough;
}

function completeDoughStep() {
  const dough = mockDoughRect();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const xPercent = 50 + Math.cos(angle) * DOUGH_RADIUS;
    const yPercent = 50 + Math.sin(angle) * DOUGH_RADIUS;
    const clientX = (xPercent / 100) * 300;
    const clientY = (yPercent / 100) * 300;
    fireEvent.pointerDown(dough, { pointerId: i + 1, isPrimary: true, pointerType: "touch", clientX, clientY });
    fireEvent.pointerUp(dough, { pointerId: i + 1, isPrimary: true, pointerType: "touch", clientX, clientY });
  }
}

async function paintSauce(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /トマトソース/ }));
  const dough = mockDoughRect();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const clientX = ((50 + Math.cos(angle) * 25) / 100) * 300;
    const clientY = ((50 + Math.sin(angle) * 25) / 100) * 300;
    fireEvent.pointerDown(dough, { pointerId: 100 + i, isPrimary: true, pointerType: "touch", clientX, clientY });
    fireEvent.pointerUp(dough, { pointerId: 100 + i, isPrimary: true, pointerType: "touch", clientX, clientY });
  }
}

async function tapPizza(user: ReturnType<typeof userEvent.setup>, chipName: RegExp, xPercent: number, yPercent: number) {
  await user.click(screen.getByRole("button", { name: chipName }));
  const dough = mockDoughRect();
  const clientX = (xPercent / 100) * 300;
  const clientY = (yPercent / 100) * 300;
  fireEvent.pointerDown(dough, { pointerId: 200, isPrimary: true, pointerType: "touch", clientX, clientY });
  fireEvent.pointerUp(dough, { pointerId: 200, isPrimary: true, pointerType: "touch", clientX, clientY });
}

function controlBakeNeedle() {
  let now = 0;
  let rafCallback: FrameRequestCallback | null = null;
  return {
    stub() {
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
        rafCallback = callback;
        return 1;
      });
      vi.stubGlobal("cancelAnimationFrame", () => {});
      vi.stubGlobal("performance", { now: () => now });
    },
    advanceMs(ms: number) {
      let remaining = ms;
      while (remaining > 0) {
        const step = Math.min(50, remaining);
        remaining -= step;
        now += step;
        const cb = rafCallback;
        rafCallback = null;
        act(() => {
          cb?.(now);
        });
      }
    },
    driveTo(targetPosition: number) {
      this.advanceMs((targetPosition / BAKE_SPEED_PCT_PER_S) * 1000);
    },
    unstub() {
      vi.unstubAllGlobals();
    },
  };
}

async function startMargherita(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /ピザを作る/ }));
  await user.click(screen.getByRole("button", { name: /^マルゲリータ、/ }));
  await user.click(screen.getByRole("button", { name: /このピザを作る/ }));
  expect(document.querySelector(".game-screen")).toBeInTheDocument();
}

beforeEach(() => {
  window.localStorage.clear();
  seedMargheritaDiscovered();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Issue #939: in-app LeaveHomeConfirmDialog across every cooking step", () => {
  it("DOUGH returns to HOME immediately without a modal or window.confirm (untouched and shaped)", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    render(<App />);

    await startMargherita(user);
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(document.querySelector(".home-screen")).toBeInTheDocument();

    await startMargherita(user);
    completeDoughStep();
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("SAUCE (untouched and painted), CHEESE, TOPPING, and BAKE show the unbaked modal, allow cancel, and leave on confirm", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    render(<App />);

    await startMargherita(user);
    completeDoughStep();
    await user.click(screen.getByRole("button", { name: /^次へ/ })); // -> SAUCE

    // SAUCE untouched: modal opens, 続ける keeps SAUCE
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    let dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("data-leave-kind", "unbaked");
    expect(dialog).toHaveTextContent("ピザ作りを中断してホームに戻りますか？");
    expect(dialog).toHaveTextContent("作りかけのピザは失われます。");
    await user.click(within(dialog).getByRole("button", { name: "続ける" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(document.querySelector(".game-screen")).toBeInTheDocument();

    // SAUCE painted: modal opens, Escape cancels cleanly
    await paintSauce(user);
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("data-leave-kind", "unbaked");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    // CHEESE: modal opens and cancels
    await user.click(screen.getByRole("button", { name: /^次へ/ })); // -> CHEESE
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("data-leave-kind", "unbaked");
    await user.click(within(dialog).getByRole("button", { name: "続ける" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await tapPizza(user, /モッツァレラ/, 40, 50);
    await tapPizza(user, /モッツァレラ/, 60, 50);
    await tapPizza(user, /モッツァレラ/, 50, 30);

    // TOPPING: modal opens and cancels
    await user.click(screen.getByRole("button", { name: /^次へ/ })); // -> TOPPING
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("data-leave-kind", "unbaked");
    await user.click(within(dialog).getByRole("button", { name: "続ける" }));
    expect(screen.getByRole("button", { name: /焼く/ })).toBeInTheDocument();

    // BAKE: modal pauses the bake needle, 続ける resumes without jumping, ホームに戻る leaves
    const needle = controlBakeNeedle();
    needle.stub();
    try {
      await user.click(screen.getByRole("button", { name: /焼く/ }));
      needle.driveTo(30);
      const leftBefore = parseFloat((document.querySelector(".bake-gauge__needle") as HTMLElement).style.left);
      expect(leftBefore).toBeCloseTo(30, 0);

      await user.click(screen.getByRole("button", { name: /ホーム/ }));
      dialog = screen.getByRole("alertdialog");
      expect(dialog).toHaveAttribute("data-leave-kind", "unbaked");
      needle.advanceMs(5_000);
      const leftWhileOpen = parseFloat((document.querySelector(".bake-gauge__needle") as HTMLElement).style.left);
      expect(leftWhileOpen).toBe(leftBefore);

      await user.click(within(dialog).getByRole("button", { name: "続ける" }));
      needle.advanceMs(50);
      const leftJustAfter = parseFloat((document.querySelector(".bake-gauge__needle") as HTMLElement).style.left);
      expect(leftJustAfter - leftBefore).toBeLessThan(3);

      await user.click(screen.getByRole("button", { name: /ホーム/ }));
      await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "ホームに戻る" }));
    } finally {
      needle.unstub();
    }

    expect(document.querySelector(".home-screen")).toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("SAUCE confirm leaves immediately to HOME and discards the order cleanly", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    render(<App />);

    await startMargherita(user);
    completeDoughStep();
    await user.click(screen.getByRole("button", { name: /^次へ/ })); // -> SAUCE
    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    const dialog = screen.getByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "ホームに戻る" }));
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("POST_BAKE/CUT shows the R8 baked copy and settles the round when confirmed", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    render(<App />);

    await startMargherita(user);
    completeDoughStep();
    await user.click(screen.getByRole("button", { name: /^次へ/ }));
    await paintSauce(user);
    await user.click(screen.getByRole("button", { name: /^次へ/ }));
    await tapPizza(user, /モッツァレラ/, 40, 50);
    await tapPizza(user, /モッツァレラ/, 60, 50);
    await tapPizza(user, /モッツァレラ/, 50, 30);
    await user.click(screen.getByRole("button", { name: /^次へ/ }));
    await tapPizza(user, /バジル/, 45, 55);
    await tapPizza(user, /バジル/, 55, 45);

    const needle = controlBakeNeedle();
    needle.stub();
    try {
      await user.click(screen.getByRole("button", { name: /焼く/ }));
      needle.driveTo(70);
      await user.click(screen.getByRole("button", { name: "取り出す！" }));
    } finally {
      needle.unstub();
    }
    expect(screen.getByRole("button", { name: /切り終わる/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("data-leave-kind", "baked");
    expect(dialog).toHaveTextContent("ホームに戻りますか？");
    expect(dialog).toHaveTextContent(
      "焼き上がったピザは、いまの状態でそのまま完成としてピザ図鑑に登録されます（残りの工程は行われません）。",
    );
    await user.click(within(dialog).getByRole("button", { name: "ホームに戻る" }));
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
    expect(document.querySelector('[data-round-notice="settled"]')).toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("Lunch Rush PLAYING shows the unbaked modal, 続ける stays in run, ホームに戻る exits to HOME", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");
    render(<App />);

    await user.click(screen.getByRole("button", { name: /ランチラッシュ/ }));
    await user.click(screen.getByRole("button", { name: "スタート" }));
    await user.click(screen.getByRole("button", { name: "ピザを作る！" }));

    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAttribute("data-leave-kind", "unbaked");
    await user.click(within(dialog).getByRole("button", { name: "続ける" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(document.querySelector(".game-screen")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /ホーム/ }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "ホームに戻る" }));
    expect(document.querySelector(".home-screen")).toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
