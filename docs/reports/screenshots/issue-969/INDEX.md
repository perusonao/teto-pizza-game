# Issue #969 — dialog overlap evidence

Viewport: 390×844 (Playwright `iphone-390x844`).

| State | Before | After |
|---|---|---|
| Hint | [`before/390x844-p1-03-hint-label.png`](before/390x844-p1-03-hint-label.png) | [`after/390x844-p1-03-hint-label.png`](after/390x844-p1-03-hint-label.png) |
| Trial notebook opened from Hint | [`before/390x844-p1-02-prepare-notebook.png`](before/390x844-p1-02-prepare-notebook.png) | [`after/390x844-p1-02-prepare-notebook.png`](after/390x844-p1-02-prepare-notebook.png) |

The after images show that opening the trial notebook replaces the Hint dialog instead of stacking
over it. The Hint dialog is also inset 12 px from the viewport bottom and sides.
