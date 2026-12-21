// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { createMoney } from "@sharadox/money-web-library/money";
import { CommissionCard } from "@sharadox/referral-web-library/commission-card";
import type { CommissionCardProperties } from "@sharadox/referral-web-library/commission-card/type";
import type { Commission } from "@sharadox/referral-web-library/referral/type";

afterEach(cleanup);

const euros = (cents: number) => createMoney(cents, "EUR");
const commission: Commission = {
  id: "m1",
  referralCodeId: "c1",
  referrerPartyId: "p1",
  code: "ANA2027",
  earning: { basisPoints: 500 },
  baseAmount: euros(68_376),
  amount: euros(3419),
  state: "earned",
  commissionPayoutId: null,
  createdAt: new Date("2027-01-05T10:00:00Z"),
  earnedAt: new Date("2027-01-10T10:00:00Z"),
  canceledAt: null,
  canceledReason: null,
};
const card = (properties: Partial<CommissionCardProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <CommissionCard locale="en" commission={commission} {...properties} />
  </ToastProvider>
);
const dialog = () => screen.getAllByRole("dialog", { name: "Cancel Commission" })[0]!;

test("shows its amount, earning, base and referrer, and nothing to do for a reader", () => {
  render(card({ referrerName: "Ana Sofia" }));
  expect(screen.getByRole("heading", { name: "Commission · ANA2027" })).toBeTruthy();
  expect(screen.getByText("€34.19")).toBeTruthy();
  expect(screen.getByText("Earns 5% · From €683.76 · Ana Sofia")).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  cleanup();
  render(card({ commission: { ...commission, state: "canceled", canceledReason: "Refunded." }, title: "Job 1024" }));
  expect(screen.getByRole("heading", { name: "Job 1024" })).toBeTruthy();
  expect(screen.getByText("Refunded.")).toBeTruthy();
});

test("an earned one is selectable; canceling shows at once and goes back when refused", async () => {
  const onSelect = vi.fn();
  const onCancel = vi.fn(async () => ({ reason: "commission-in-payout" }));
  render(card({ onSelect, onCancel }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Select" }));
  expect(onSelect).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel Commission" })[0]!);
  fireEvent.change(dialog().querySelector("textarea")!, { target: { value: " Refunded. " } });
  await act(async () => fireEvent.submit(dialog().querySelector("form")!));
  expect(onCancel).toHaveBeenCalledWith("Refunded.");
  expect(screen.getByText("That commission is in a payout: delete the payout first.")).toBeTruthy();
  expect(screen.getByText("Earned")).toBeTruthy();
  onCancel.mockResolvedValueOnce(null as never);
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel Commission" })[0]!);
  fireEvent.change(dialog().querySelector("textarea")!, { target: { value: "Canceled." } });
  await act(async () => fireEvent.submit(dialog().querySelector("form")!));
  expect(screen.getByText("Commission canceled.")).toBeTruthy();
  expect(screen.getByText("Canceled")).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
});

test("a pending one can be canceled but not selected; Keep closes the dialog", () => {
  render(card({ commission: { ...commission, state: "pending" }, onSelect: vi.fn(), onCancel: vi.fn(), locale: "pt" }));
  expect(screen.getByText("Ainda Não Ganha")).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: "Cancelar Comissão" })[0]!);
  fireEvent.click(screen.getByRole("button", { name: "Manter Comissão" }));
});
