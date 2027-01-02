import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { RegularsBookScreen } from "./RegularsBookScreen";
import { regularsBookView } from "../state/regularsBook";
import { EMPTY_REGULARS_SAVE, type RegularsSaveState } from "../state/save/regularsSave";

afterEach(cleanup);

/** 常連帳の詳細シート「ようす／おはなし」（常連の物語案、Owner 決定 2027-01-02）。 */
const SAVE: RegularsSaveState = {
  ...EMPTY_REGULARS_SAVE,
  byCustomer: {
    fumi: { sat: 130, served: 60, ms: [1, 2, 3, 4], req: 0, reqAt: 0 },
    kenji: { sat: 45, served: 14, ms: [1, 2], req: 0, reqAt: 0 },
  },
};

function renderBook(fullGame: boolean, onOpenPurchase?: () => void) {
  const view = regularsBookView(SAVE, { playerStage: 1, menuRecipeIds: ["margherita", "grandma-pizza"], fullGame });
  render(<RegularsBookScreen view={view} pitzBalance={0} onBack={vi.fn()} onOpenPurchase={onOpenPurchase} />);
}

function openStory(key: string) {
  fireEvent.click(document.querySelector(`[data-testid="regulars-book-cell"][data-customer-key="${key}"]`)!);
  const sheet = screen.getByTestId("regulars-book-detail");
  expect(within(sheet).getByTestId("regulars-book-taste")).toBeInTheDocument();
  fireEvent.click(within(sheet).getByTestId("regulars-book-tab-story"));
  return sheet;
}

describe("RegularsBookScreen おはなし", () => {
  it("opens on ようす; おはなし swaps the body and shows the scenes that are reached", () => {
    renderBook(true);
    const sheet = openStory("kenji");
    expect(within(sheet).queryByTestId("regulars-book-taste")).toBeNull();
    const lines = within(sheet).getAllByTestId("regulars-book-story-line");
    expect(lines.map((l) => l.getAttribute("data-open"))).toEqual(["true", "true", "true", "false", "false"]);
    expect(lines[2]).toHaveTextContent("ツナとたまねぎ");
    expect(lines[3]).toHaveTextContent("？？？");
    expect(lines[3]).toHaveTextContent("「お得意さま」になると読めます");
    expect(within(sheet).getByTestId("regulars-book-tab-story")).toHaveTextContent("おはなし 3/6");
    fireEvent.click(within(sheet).getByTestId("regulars-book-tab-status"));
    expect(within(sheet).getByTestId("regulars-book-taste")).toBeInTheDocument();
  });

  it("shows the epilogue with the pizza's name once it is open", () => {
    renderBook(true);
    const epilogue = within(openStory("fumi")).getByTestId("regulars-book-story-epilogue");
    expect(epilogue).toHaveAttribute("data-state", "open");
    expect(epilogue).toHaveTextContent("思い出のピザ：グランマピザ");
  });

  it("without the full game, the epilogue waits for 本編 and opens the purchase sheet on tap", () => {
    const onOpenPurchase = vi.fn();
    renderBook(false, onOpenPurchase);
    const epilogue = within(openStory("fumi")).getByTestId("regulars-book-story-epilogue");
    expect(epilogue).toHaveAttribute("data-state", "needsFullGame");
    fireEvent.click(within(epilogue).getByTestId("regulars-book-story-purchase"));
    expect(onOpenPurchase).toHaveBeenCalledTimes(1);
  });

  it("without a purchase handler the 本編 hint is plain text", () => {
    renderBook(false);
    const epilogue = within(openStory("fumi")).getByTestId("regulars-book-story-epilogue");
    expect(epilogue).toHaveTextContent("本編のメニューで読めます");
    expect(within(epilogue).queryByTestId("regulars-book-story-purchase")).toBeNull();
  });
});
