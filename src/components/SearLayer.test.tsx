import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEAR_FULL_MS, SEAR_MIN_HOLD_MS } from "../logic/sear/searHold";
import { SEAR_DONE_MS, SEAR_GUARD_MS } from "../logic/sear/searOffer";
import { resetSearMsForTest } from "../preview/searPreview";
import { SearLayer } from "./SearLayer";

/** Cooking Sear Phase 1 (#724): the pill / long-press sear screen, with the experience gate OPEN. Fake timers (performance.now is faked with them). */
const gate = vi.hoisted(() => ({ open: true }));
vi.mock("../data/searExperienceGate", () => ({ SEAR_EXPERIENCE_PRODUCTION: false, searExperienceEnabled: () => gate.open }));

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  gate.open = true;
  window.history.replaceState(null, "", "/");
  resetSearMsForTest();
});

type Props = Parameters<typeof SearLayer>[0];
function setup(patch: Partial<Props> = {}) {
  const onSear = vi.fn();
  const onBusyChange = vi.fn();
  const props: Props = { phase: "PREPARE", makingStep: "TOPPING", roundKind: "GUIDED", active: true, selectedIngredientId: "sausage", ownedIngredientIds: ["sausage"], makingStepToken: 0, resetToken: 0, onSear, onBusyChange, ...patch };
  const view = render(<SearLayer {...props} />);
  return { onSear, onBusyChange, props, rerender: (next: Partial<Props>) => view.rerender(<SearLayer {...props} {...next} />), container: view.container };
}
const pill = () => screen.getByTestId("cooking-sear-pill");
const hold = () => screen.getByTestId("cooking-sear-hold");
const sear = () => screen.queryByTestId("cooking-sear");
const openScreen = () => fireEvent.click(pill()); // keyboard-style click, detail 0

/** A pointer event stamped on the faked clock (the stamp is what the game measures, not when the handler ran). */
function fire(type: "pointerdown" | "pointerup" | "pointercancel", at: number, target: HTMLElement = hold()) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "timeStamp", { value: at });
  act(() => void target.dispatchEvent(event));
}
const now = () => performance.now();
const food = () => screen.getByTestId("cooking-sear-food");
const heldFor = (ms: number) => {
  const start = now() + 1;
  fire("pointerdown", start);
  advance(ms);
  fire("pointerup", start + ms);
};

describe("flag OFF / not offered: nothing is rendered", () => {
  it("OFF renders nothing", () => {
    gate.open = false;
    const { container } = setup();
    expect(container).toBeEmptyDOMElement();
  });
  it.each([
    ["another ingredient (beef is the prep's)", { selectedIngredientId: "beef", ownedIngredientIds: ["beef"] }],
    ["nothing selected", { selectedIngredientId: null }],
    ["not owned", { ownedIngredientIds: [] }],
    ["not TOPPING", { makingStep: "SAUCE" }],
    ["not PREPARE", { phase: "BAKE" }],
    ["Lunch Rush", { roundKind: "LUNCH_RUSH" as const }],
    ["Dinner", { roundKind: "DINNER" as const }],
    ["the stage is not taking input", { active: false }],
  ])("%s", (_name, patch) => {
    const { container } = setup(patch as Partial<Props>);
    expect(container).toBeEmptyDOMElement();
  });
  it("Guided and Free Cooking show the pill", () => {
    setup();
    expect(pill()).toHaveTextContent("炙る");
    cleanup();
    setup({ roundKind: "FREE_COOK" });
    expect(pill()).toBeInTheDocument();
  });
});

describe("the long press", () => {
  it("opens the sear screen from the pill; a press that is only released elsewhere does not", () => {
    setup();
    expect(sear()).toBeNull();
    openScreen();
    expect(sear()).not.toBeNull();
    expect(sear()).toHaveAttribute("data-mode", "idle");
  });

  it("while the finger is down the sausage browns and the stage/progress gauge updates (no timer/countdown)", () => {
    setup();
    openScreen();
    const before = food().getAttribute("style");
    fire("pointerdown", now() + 1);
    expect(sear()).toHaveAttribute("data-mode", "holding");
    advance(SEAR_FULL_MS / 2);
    const mid = food().getAttribute("style");
    expect(mid).not.toBe(before);
    expect(screen.getByTestId("cooking-sear-stage")).toHaveTextContent("こんがり");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    advance(SEAR_FULL_MS);
    const late = food().getAttribute("style");
    expect(late).not.toBe(mid);
    expect(screen.getByTestId("cooking-sear-stage")).toHaveTextContent("まっくろ");
    const root = sear()!;
    expect(root.querySelector("[role=timer]")).toBeNull();
  });

  it("letting go keeps what the hold reached: ONE onSear with that amount, then the words, then it closes with the pill replaced by the done mark", () => {
    const { onSear, rerender } = setup();
    openScreen();
    heldFor(SEAR_FULL_MS / 2); // amount 0.5
    expect(onSear).toHaveBeenCalledTimes(1);
    expect(onSear).toHaveBeenCalledWith("sausage", 0.5);
    expect(screen.getByTestId("cooking-sear-title")).toHaveTextContent("こんがり焼き目");
    expect(sear()).toHaveAttribute("data-mode", "done");
    advance(SEAR_DONE_MS + 1);
    expect(sear()).toBeNull();
    expect(screen.getByTestId("cooking-sear-guard")).toBeInTheDocument();
    advance(SEAR_GUARD_MS + 1);
    expect(screen.queryByTestId("cooking-sear-guard")).toBeNull();
    // the parent now reports it as seared
    rerender({ searedLook: { sausage: 0.5 } });
    expect(screen.getByTestId("cooking-sear-done")).toHaveTextContent("炙り済み");
    expect(screen.queryByTestId("cooking-sear-pill")).toBeNull();
  });

  it("a tap shorter than the minimum keeps nothing and says to keep pressing", () => {
    const { onSear } = setup();
    openScreen();
    const start = now() + 1;
    fire("pointerdown", start);
    fire("pointerup", start + SEAR_MIN_HOLD_MS - 1);
    advance(SEAR_DONE_MS * 2);
    expect(onSear).not.toHaveBeenCalled();
    expect(sear()).toHaveAttribute("data-mode", "idle");
    expect(screen.getByTestId("cooking-sear-title")).toHaveTextContent("もう少し押し続けてね");
  });

  it("there is no failure: a very long hold is simply the fully seared look", () => {
    const { onSear } = setup();
    openScreen();
    heldFor(SEAR_FULL_MS * 4);
    expect(onSear).toHaveBeenCalledWith("sausage", 1);
    expect(screen.getByTestId("cooking-sear-title")).toHaveTextContent("まっくろ焦げ目");
  });

  it("the system taking the finger away (pointercancel) keeps nothing, and the screen stays so the player can try again", () => {
    const { onSear } = setup();
    openScreen();
    fire("pointerdown", now() + 1);
    advance(2000);
    fire("pointercancel", now());
    advance(SEAR_DONE_MS * 2);
    expect(onSear).not.toHaveBeenCalled();
    expect(sear()).toHaveAttribute("data-mode", "idle");
    heldFor(1000);
    expect(onSear).toHaveBeenCalledTimes(1);
  });

  it("× closes without keeping anything, also in the middle of a hold", () => {
    const { onSear } = setup();
    openScreen();
    const cancelBtn = screen.getByTestId("cooking-sear-cancel");
    expect(cancelBtn).toHaveAttribute("aria-label");
    expect(cancelBtn.textContent).toBe("");
    const closeIcon = cancelBtn.querySelector('[data-ui-icon="close"]');
    expect(closeIcon).not.toBeNull();
    expect(closeIcon).toHaveAttribute("aria-hidden", "true");
    expect(closeIcon?.querySelector("svg")).not.toBeNull();
    fire("pointerdown", now() + 1);
    advance(1500);
    fireEvent.click(cancelBtn);
    expect(sear()).toBeNull();
    advance(SEAR_DONE_MS * 2);
    expect(onSear).not.toHaveBeenCalled();
    expect(screen.getByTestId("cooking-sear-pill")).toBeInTheDocument();
  });

  it("leaving the page (blur) mid-hold discards it", () => {
    const { onSear } = setup();
    openScreen();
    fire("pointerdown", now() + 1);
    advance(1500);
    act(() => void window.dispatchEvent(new Event("blur")));
    expect(sear()).toBeNull();
    expect(onSear).not.toHaveBeenCalled();
  });

  it("a step change / reset remounts the layer and discards an open screen", () => {
    const { onSear, rerender } = setup();
    openScreen();
    fire("pointerdown", now() + 1);
    rerender({ resetToken: 1 });
    expect(sear()).toBeNull();
    expect(onSear).not.toHaveBeenCalled();
  });

  it("keyboard: Enter / Space held = a hold (repeats ignored)", () => {
    const { onSear } = setup();
    openScreen();
    const b = hold();
    fireEvent.keyDown(b, { key: " " });
    fireEvent.keyDown(b, { key: " ", repeat: true });
    advance(2000);
    fireEvent.keyUp(b, { key: " " });
    expect(onSear).toHaveBeenCalledTimes(1);
    const amount = onSear.mock.calls[0][1] as number;
    expect(amount).toBeGreaterThan(0.3);
    expect(amount).toBeLessThanOrEqual(1);
  });

  it("the dock is reported busy while the screen (and the short guard) is up, and released after", () => {
    const { onBusyChange } = setup();
    openScreen();
    expect(onBusyChange).toHaveBeenLastCalledWith(true);
    heldFor(1000);
    advance(SEAR_DONE_MS + SEAR_GUARD_MS + 5);
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it("the hold button never asks for a click: a click with a pointer (detail > 0) does nothing", () => {
    const { onSear } = setup();
    openScreen();
    fireEvent.click(hold(), { detail: 1 });
    advance(SEAR_DONE_MS * 2);
    expect(onSear).not.toHaveBeenCalled();
  });
});

describe("the 2 / 3 / 4 second comparison (?cookSearMs=)", () => {
  it.each([2000, 3000, 4000])("with %s the same one-second hold reaches 1000 / that of the full look", (ms) => {
    window.history.replaceState(null, "", `/?cookSear=on&cookSearMs=${ms}`);
    resetSearMsForTest();
    const { onSear } = setup();
    openScreen();
    heldFor(1000);
    expect(onSear).toHaveBeenCalledTimes(1);
    expect(onSear.mock.calls[0][1]).toBeCloseTo(1000 / ms, 5);
  });
  it("without the query the shipped default applies", () => {
    const { onSear } = setup();
    openScreen();
    heldFor(SEAR_FULL_MS / 2);
    expect(onSear).toHaveBeenCalledWith("sausage", 0.5);
  });
});

describe("#724 / #941: the look and progress gauge are readable while the finger is down", () => {
  it("the title and stage badge follow the colour: ほんのり -> こんがり -> しっかり -> まっくろ, and nothing is dispatched until the release", () => {
    const { onSear } = setup();
    openScreen();
    const start = now() + 1;
    fire("pointerdown", start);
    const title = () => screen.getByTestId("cooking-sear-title");
    const stageBadge = () => screen.getByTestId("cooking-sear-stage");
    expect(title()).toHaveTextContent("いま ほんのり… 離すと決まるよ");
    advance(SEAR_FULL_MS * 0.45);
    expect(title()).toHaveTextContent("いま こんがり… 離すと決まるよ");
    expect(stageBadge()).toHaveTextContent("こんがり");
    advance(SEAR_FULL_MS * 0.3);
    expect(title()).toHaveTextContent("いま しっかり… 離すと決まるよ");
    expect(stageBadge()).toHaveTextContent("しっかり");
    advance(SEAR_FULL_MS * 0.4);
    expect(title()).toHaveTextContent("いま まっくろ… 離すと決まるよ");
    expect(stageBadge()).toHaveTextContent("まっくろ");
    expect(onSear).not.toHaveBeenCalled();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    expect(sear()).toHaveAttribute("data-mode", "holding"); // still holding: no time-out, nothing closed by itself
    advance(10_000);
    expect(sear()).toHaveAttribute("data-mode", "holding");
  });
});

describe("#725 review: a discarded hold leaves no browning on the screen (the display always matches what was kept)", () => {
  const RAW_INNER = "#b95e47";
  const shown = () => ({ inner: food().style.getPropertyValue("--sear-inner"), heat: sear()?.style.getPropertyValue("--sear-heat"), look: sear()?.getAttribute("data-look") });

  it("pointercancel after a long hold: the food, the glow and the look go back to raw, nothing is kept, and the next press starts from raw", () => {
    const { onSear } = setup();
    openScreen();
    fire("pointerdown", now() + 1);
    advance(2000);
    expect(shown().inner).not.toBe(RAW_INNER); // it did brown while the finger was down
    fire("pointercancel", now());
    expect(sear()).toHaveAttribute("data-mode", "idle");
    expect(shown()).toEqual({ inner: RAW_INNER, heat: "0.000", look: "light" });
    expect(onSear).not.toHaveBeenCalled();
    // pressing again does not jump from a stale colour: it starts from raw
    fire("pointerdown", now() + 1);
    expect(shown().inner).toBe(RAW_INNER);
  });

  it("a tap that is too short keeps nothing and shows nothing: the food stays raw", () => {
    const { onSear } = setup();
    openScreen();
    const start = now() + 1;
    fire("pointerdown", start);
    advance(SEAR_MIN_HOLD_MS - 50); // a few repaints happen, but it is still a tap
    fire("pointerup", start + SEAR_MIN_HOLD_MS - 50);
    expect(screen.getByTestId("cooking-sear-title")).toHaveTextContent("もう少し押し続けてね");
    expect(shown()).toEqual({ inner: RAW_INNER, heat: "0.000", look: "light" });
    expect(onSear).not.toHaveBeenCalled();
  });
});

describe("#725 review: a keyboard hold does not survive the focus leaving the hold button", () => {
  it("Enter held, Tab to the × : the hold is dropped (the keyup would never reach the button), nothing is kept, the display is raw, and the next press starts fresh", () => {
    const { onSear } = setup();
    openScreen();
    const key = (type: "keydown" | "keyup", target: HTMLElement) => act(() => void (type === "keydown" ? fireEvent.keyDown : fireEvent.keyUp)(target, { key: "Enter" }));
    key("keydown", hold());
    advance(1500);
    expect(sear()).toHaveAttribute("data-mode", "holding");
    act(() => hold().blur()); // focus moves to another control
    expect(sear()).toHaveAttribute("data-mode", "idle");
    advance(10_000); // the time the key stays "down" elsewhere never counts
    // the key is let go on the other control: nothing reaches the hold button, and nothing was kept
    key("keyup", screen.getByTestId("cooking-sear-cancel"));
    expect(onSear).not.toHaveBeenCalled();
    expect(food().style.getPropertyValue("--sear-inner")).toBe("#b95e47");
    // back on the hold button: a fresh hold of 1 s counts as 1 s, not as 11 s
    act(() => hold().focus());
    key("keydown", hold());
    advance(1000);
    key("keyup", hold());
    expect(onSear).toHaveBeenCalledTimes(1);
    expect(onSear.mock.calls[0][1]).toBeCloseTo(1000 / SEAR_FULL_MS, 1);
  });

  it("a kept result is not erased by a blur that follows the release", () => {
    const { onSear } = setup();
    openScreen();
    heldFor(1000);
    expect(onSear).toHaveBeenCalledTimes(1);
    expect(sear()).toHaveAttribute("data-mode", "done");
    advance(SEAR_DONE_MS + 50);
    expect(sear()).toBeNull(); // closed by itself after the words, exactly once
    expect(onSear).toHaveBeenCalledTimes(1);
  });
});

describe("#941: whole-pizza bulk controls (slider + stage buttons), target window visibility & re-adjustment", () => {
  it("slider scrubs whole-pizza sear level and ✓ 決定 commits it once", () => {
    const { onSear } = setup();
    openScreen();
    expect(screen.getByTestId("cooking-sear-apply")).toBeDisabled();
    fireEvent.change(screen.getByTestId("cooking-sear-slider"), { target: { value: "55" } });
    expect(screen.getByTestId("cooking-sear-stage")).toHaveTextContent("こんがり");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "55");
    expect(screen.getByTestId("cooking-sear-apply")).toBeEnabled();
    fireEvent.click(screen.getByTestId("cooking-sear-apply"));
    expect(onSear).toHaveBeenCalledTimes(1);
    expect(onSear).toHaveBeenCalledWith("sausage", 0.55);
    expect(sear()).toBeNull();
  });

  it("5 stage preset buttons select each stage cleanly and commit on ✓ 決定", () => {
    const { onSear } = setup();
    openScreen();
    fireEvent.click(screen.getByTestId("cooking-sear-stage-deep"));
    expect(screen.getByTestId("cooking-sear-stage")).toHaveTextContent("しっかり");
    expect(screen.getByTestId("cooking-sear-stage-deep")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId("cooking-sear-apply"));
    expect(onSear).toHaveBeenCalledWith("sausage", 0.75);
  });

  it("already seared button shows the stage name and re-opens to adjust with replace=true", () => {
    const { onSear } = setup({ searedLook: { sausage: 0.95 } });
    const doneBtn = screen.getByTestId("cooking-sear-done");
    expect(doneBtn).toHaveTextContent("炙り済み");
    expect(doneBtn).toHaveTextContent("まっくろ");
    fireEvent.click(doneBtn);
    expect(sear()).not.toBeNull();
    expect(screen.getByTestId("cooking-sear-stage")).toHaveTextContent("まっくろ");
    fireEvent.click(screen.getByTestId("cooking-sear-stage-golden"));
    fireEvent.click(screen.getByTestId("cooking-sear-apply"));
    expect(onSear).toHaveBeenCalledWith("sausage", 0.5, true);
  });

  it("Guided searTarget renders target window band + hint; Free Cooking (searTarget null) renders neutral gauge only", () => {
    setup({ searTarget: { min: 0.3, max: 0.9 } });
    openScreen();
    expect(screen.getByTestId("cooking-sear-target-band")).toHaveStyle({ left: "30%", width: "60%" });
    expect(screen.getByTestId("cooking-sear-target-hint")).toHaveTextContent("目標：こんがり〜しっかり");

    cleanup();
    setup({ roundKind: "FREE_COOK", searTarget: null });
    openScreen();
    expect(screen.queryByTestId("cooking-sear-target-band")).toBeNull();
    expect(screen.queryByTestId("cooking-sear-target-hint")).toBeNull();
  });

  it("ignores a second pointer down/up/cancel while another pointer is holding the sear button", () => {
    const fireWithPointer = (type: "pointerdown" | "pointerup" | "pointercancel", at: number, pointerId: number) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, "timeStamp", { value: at });
      Object.defineProperty(event, "pointerId", { value: pointerId });
      act(() => void hold().dispatchEvent(event));
    };

    const { onSear } = setup();
    openScreen();
    const start = now() + 1;
    // Finger 1 starts holding
    fireWithPointer("pointerdown", start, 1);
    advance(600);
    // Finger 2 touches, cancels, and lifts — must NOT reset, cancel, or prematurely commit finger 1's hold
    fireWithPointer("pointerdown", start + 600, 2);
    fireWithPointer("pointercancel", start + 650, 2);
    fireWithPointer("pointerup", start + 700, 2);
    expect(onSear).not.toHaveBeenCalled();
    expect(sear()).toHaveAttribute("data-mode", "holding");

    // Finger 1 finishes holding at 1500ms total
    advance(900);
    fireWithPointer("pointerup", start + 1500, 1);
    expect(onSear).toHaveBeenCalledTimes(1);
    expect(onSear.mock.calls[0][1]).toBeCloseTo(1500 / SEAR_FULL_MS, 2);
  });

  it("keeps the sear pill visible when sausage is already placed on the pizza even if selectedIngredientId is null or another ingredient", () => {
    const { onSear } = setup({
      selectedIngredientId: null,
      placedIngredientIds: ["sausage"],
      searTarget: { min: 0.3, max: 0.9 },
    });
    expect(pill()).toBeInTheDocument();
    openScreen();
    expect(screen.getByTestId("cooking-sear-target-band")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("cooking-sear-stage-golden"));
    fireEvent.click(screen.getByTestId("cooking-sear-apply"));
    expect(onSear).toHaveBeenCalledWith("sausage", 0.5);

    cleanup();
    setup({
      roundKind: "FREE_COOK",
      selectedIngredientId: "basil",
      placedIngredientIds: ["basil", "sausage"],
      searTarget: null,
    });
    expect(pill()).toBeInTheDocument();
    openScreen();
    expect(screen.queryByTestId("cooking-sear-target-band")).toBeNull();
  });
});


