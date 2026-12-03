import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ScoreBreakdownPanel } from "./ScoreBreakdownPanel";

afterEach(cleanup);

describe("ScoreBreakdownPanel (skeleton)", () => {
  it("renders heading, subtitle, and given axis rows", () => {
    render(
      <ScoreBreakdownPanel
        bars={[
          { key: "sauce", labelJa: "ソース", value: 72 },
          { key: "ingredients", labelJa: "具材の数", value: 83 },
          { key: "placement", labelJa: "並べ方", value: 53 },
          { key: "bake", labelJa: "焼き", value: 100 },
        ]}
      />,
    );
    expect(screen.getByRole("region", { name: "点数の内訳" })).toBeInTheDocument();
    expect(screen.getByText("各 100 点満点")).toBeInTheDocument();
    expect(screen.getByText("ソース")).toBeInTheDocument();
    expect(screen.getByText("72")).toBeInTheDocument();
  });

  it("renders nothing when bars is empty", () => {
    const { container } = render(<ScoreBreakdownPanel bars={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
