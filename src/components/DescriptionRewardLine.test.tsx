import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DescriptionRewardLine } from "./DescriptionRewardLine";

afterEach(cleanup);

describe("DescriptionRewardLine (#945 Q7)", () => {
  it("says a description was added without naming the recipe", () => {
    render(<DescriptionRewardLine notice={{ source: "LUNCH_RUSH", kind: "description", recipeId: "funghi" }} />);
    const line = screen.getByTestId("result-description-reward");
    expect(line.textContent).toBe("お客さんが、あるピザの話をしてくれた。図鑑に説明文が追加された");
    expect(line.textContent).not.toContain("フンギ");
  });
  it("the empty-pool fallback names the research points", () => {
    render(<DescriptionRewardLine notice={{ source: "SPECIAL_ORDER", kind: "points", points: 3 }} />);
    expect(screen.getByTestId("result-description-reward").textContent).toContain("研究ポイント +3");
  });
  it("renders nothing without a notice", () => {
    const { container } = render(<DescriptionRewardLine notice={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
