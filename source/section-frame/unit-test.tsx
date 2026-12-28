// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SectionFrame } from "@sharadox/referral-web-library/section-frame";

afterEach(cleanup);

test("a heading with its actions, then the cards, with no card around them", () => {
  const { container } = render(
    <SectionFrame
      title="Referral Codes"
      description="Codes people share with friends."
      action={<button type="button">Add Code</button>}
    >
      <ul>
        <li>ANA2027</li>
      </ul>
    </SectionFrame>,
  );
  const heading = screen.getByRole("heading", { level: 3, name: "Referral Codes" });
  // Under the heading, what the section holds; beside both, its actions.
  expect(heading.nextElementSibling!.textContent).toBe("Codes people share with friends.");
  expect(heading.parentElement!.nextElementSibling).toBe(screen.getByRole("button", { name: "Add Code" }));
  expect(screen.getByRole("list")).toBeTruthy();
  expect(container.querySelector(".card")).toBeNull();
});

test("without actions, only the heading and the cards", () => {
  render(
    <SectionFrame title="Payouts" description={undefined}>
      none
    </SectionFrame>,
  );
  expect(screen.getByRole("heading", { name: "Payouts" }).nextElementSibling).toBeNull();
  expect(screen.getByRole("heading", { name: "Payouts" }).parentElement!.nextElementSibling).toBeNull();
});

test("without a title (the page's section heading already says it), no heading, the actions still there", () => {
  render(
    <SectionFrame title={undefined} description={undefined} action={<button type="button">Pay Selected</button>}>
      none
    </SectionFrame>,
  );
  expect(screen.queryByRole("heading")).toBeNull();
  expect(screen.getByRole("button", { name: "Pay Selected" })).toBeTruthy();
});
