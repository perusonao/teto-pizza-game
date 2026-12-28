import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WeeklyRewardDialog } from "./WeeklyRewardDialog";

afterEach(cleanup);

describe("WeeklyRewardDialog", () => {
  it("shows one row per paid week (newest first), the total and one button", () => {
    const onClose = vi.fn();
    render(
      <WeeklyRewardDialog
        credited={[
          { periodId: "weekly_2027-W05", rank: 1, pitz: 500 },
          { periodId: "weekly_2027-W04", rank: 4, pitz: 100 },
        ]}
        totalPitz={600}
        onClose={onClose}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: /先週のランチラッシュ結果/ });
    expect(dialog).toBeTruthy();
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.getAttribute("data-period-id"))).toEqual(["weekly_2027-W05", "weekly_2027-W04"]);
    expect(rows[0].textContent).toContain("2/01〜07");
    expect(rows[0].textContent).toContain("1位");
    expect(rows[0].textContent).toContain("+500 Pitz");
    expect(rows[1].textContent).toContain("4位");
    expect(screen.getByTestId("weekly-reward-total").textContent).toContain("+600");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "受け取る" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a tap outside the panel does not close it; the button is focused", () => {
    const onClose = vi.fn();
    render(<WeeklyRewardDialog credited={[{ periodId: "weekly_2027-W05", rank: 2, pitz: 300 }]} totalPitz={300} onClose={onClose} />);
    fireEvent.click(screen.getByTestId("weekly-reward-dialog"));
    expect(onClose).not.toHaveBeenCalled();
    expect(document.activeElement?.textContent).toBe("受け取る");
    expect(screen.getByTestId("weekly-reward-dialog").getAttribute("data-modal-kind")).toBe("info");
  });

  it("closes on Escape, like the other info dialogs", () => {
    const onClose = vi.fn();
    render(<WeeklyRewardDialog credited={[{ periodId: "weekly_2027-W05", rank: 2, pitz: 300 }]} totalPitz={300} onClose={onClose} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("says no name and promises nothing it does not do (the Pitz are already in)", () => {
    render(<WeeklyRewardDialog credited={[{ periodId: "weekly_2027-W05", rank: 3, pitz: 200 }]} totalPitz={200} onClose={() => {}} />);
    expect(screen.getByText(/自動で所持金に入りました/)).toBeTruthy();
    expect(screen.queryByText(/ななしピザ職人/)).toBeNull();
  });
});
