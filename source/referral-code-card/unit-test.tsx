// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { createMoney } from "@sharadox/money-web-library/money";
import { ReferralCodeCard } from "@sharadox/referral-web-library/referral-code-card";
import type { ReferralCodeCardProperties } from "@sharadox/referral-web-library/referral-code-card/type";
import type { ReferralCode } from "@sharadox/referral-web-library/referral/type";

afterEach(cleanup);

const code: ReferralCode = {
  id: "c1",
  referrerPartyId: "p1",
  code: "ANA2027",
  ways: ["link", "coupon"],
  discount: { basisPoints: 500 },
  earning: { amount: createMoney(2500, "EUR") },
  expiryDate: "2027-12-31",
  useLimit: 10,
  state: "active",
  createdAt: new Date("2027-01-05T10:00:00Z"),
  disabledAt: null,
};
const card = (properties: Partial<ReferralCodeCardProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <ReferralCodeCard locale="en" currency="EUR" today="2027-01-05" code={code} {...properties} />
  </ToastProvider>
);

test("shows the code, what it gives and earns, its limits and the link with copy buttons", () => {
  render(card({ referrerName: "Ana Sofia", linkAddress: "https://example.com/?referral=ANA2027" }));
  expect(screen.getByRole("heading", { name: "ANA2027" })).toBeTruthy();
  for (const text of [
    "Active",
    "Ana Sofia",
    "By Link · Typed as a Coupon",
    "5% Off",
    "Earns €25.00",
    "31 Dec 2027",
    "Up to 10 Uses",
  ]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  expect(screen.getByText("https://example.com/?referral=ANA2027")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: "Copy" })).toHaveLength(2);
  expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
});

test("a coupon-only code without limits shows no link", () => {
  render(
    card({ code: { ...code, ways: ["coupon"], expiryDate: null, useLimit: null }, linkAddress: "https://example.com" }),
  );
  expect(screen.queryByText("https://example.com")).toBeNull();
  expect(screen.queryByText("Last Day")).toBeNull();
  expect(screen.getAllByRole("button", { name: "Copy" })).toHaveLength(1);
});

test("Disable and Enable flip at once, and go back when refused", async () => {
  const onDisable = vi.fn(async () => ({ reason: "referral-code-missing" }));
  const { rerender } = render(card({ onDisable, onEnable: vi.fn() }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Disable" })));
  expect(screen.getByText("There is no such code.")).toBeTruthy();
  expect(screen.getByText("Active")).toBeTruthy();
  const onEnable = vi.fn(async () => null);
  rerender(card({ code: { ...code, state: "disabled", disabledAt: new Date() }, onDisable, onEnable }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Enable" })));
  expect(onEnable).toHaveBeenCalled();
  expect(screen.getByText("Code enabled.")).toBeTruthy();
  expect(screen.getByText("Active")).toBeTruthy();
});

test("Edit opens the form in place; Save shows the new values at once", async () => {
  let answer: (value: null) => void = () => {};
  const onSave = vi.fn(() => new Promise<null>((resolve) => (answer = resolve)));
  render(card({ onSave }));
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Referral Code" }), { target: { value: "ana2028" } });
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(screen.getByRole("heading", { name: "ANA2028" })).toBeTruthy();
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ code: "ana2028" }));
  await act(async () => answer(null));
  expect(screen.getByText("Code saved.")).toBeTruthy();
  cleanup();
  render(card({ onSave }));
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("form")).toBeNull();
});

test("an emptied code keeps its text while saving", async () => {
  const onSave = vi.fn(async () => null);
  render(card({ onSave }));
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Referral Code" }), { target: { value: " " } });
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(onSave).toHaveBeenCalledWith(expect.not.objectContaining({ code: expect.anything() }));
  expect(screen.getByRole("heading", { name: "ANA2027" })).toBeTruthy();
});

test("a refused edit keeps the form open as typed, the refusal on its field, and the code goes back", async () => {
  const onSave = vi.fn(async (): Promise<{ reason: string } | null> => ({ reason: "code-taken" }));
  render(card({ onSave }));
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Referral Code" }), { target: { value: "RUI1234" } });
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  const text = screen.getByRole("textbox", { name: "Referral Code" }) as HTMLInputElement;
  expect(text.value).toBe("RUI1234");
  expect(text.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByRole("heading", { name: "ANA2027" })).toBeTruthy();
  // A refusal about the dates or the limit shows on its own field.
  onSave.mockImplementation(async () => ({ reason: "use-limit-invalid" }));
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(text.getAttribute("aria-invalid")).toBeNull();
  expect(screen.getByRole("spinbutton", { name: "Use Limit" }).getAttribute("aria-invalid")).toBe("true");
  onSave.mockImplementation(async () => ({ reason: "date-invalid" }));
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(screen.getByLabelText("Last Day").getAttribute("aria-invalid")).toBe("true");
  onSave.mockImplementation(async () => null);
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(screen.queryByRole("form")).toBeNull();
  expect(screen.getByRole("heading", { name: "RUI1234" })).toBeTruthy();
});
