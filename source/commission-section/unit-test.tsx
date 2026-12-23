// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { createMoney } from "@sharadox/money-web-library/money";
import { CommissionSection } from "@sharadox/referral-web-library/commission-section";
import type { CommissionSectionProperties } from "@sharadox/referral-web-library/commission-section/type";
import type { Commission } from "@sharadox/referral-web-library/referral/type";

afterEach(cleanup);

const commission = (id: string, extra: Partial<Commission> = {}): Commission => ({
  id,
  referralCodeId: "c1",
  referrerPartyId: "p1",
  code: "ANA2027",
  earning: { basisPoints: 500 },
  baseAmount: createMoney(10_000, "EUR"),
  amount: createMoney(500, "EUR"),
  state: "earned",
  commissionPayoutId: null,
  createdAt: new Date("2027-01-05T10:00:00Z"),
  earnedAt: new Date("2027-01-06T10:00:00Z"),
  canceledAt: null,
  canceledReason: null,
  ...extra,
});
const section = (properties: Partial<CommissionSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <CommissionSection locale="en" commissions={[commission("1")]} {...properties} />
  </ToastProvider>
);
const box = (index: number) => screen.getAllByRole("checkbox", { name: "Select" })[index] as HTMLInputElement;

test("while on their way, a skeleton; none says so", async () => {
  render(section({ commissions: new Promise(() => {}) }));
  expect(screen.getByRole("status", { name: "Loading…" })).toBeTruthy();
  cleanup();
  await act(async () => render(section({ commissions: Promise.resolve([]) })));
  expect(screen.getByText("No Commissions")).toBeTruthy();
});

test("selects one referrer's earned commissions and pays them, shown at once, back if refused", async () => {
  const onPayoutCreate = vi.fn(async () => ({ reason: "commission-not-earned" }));
  render(
    section({
      commissions: [commission("1"), commission("2"), commission("3", { referrerPartyId: "p2" })],
      commissionTitle: (one) => `Job ${one.id}`,
      referrerName: (one) => one.referrerPartyId,
      onPayoutCreate,
      onCancel: vi.fn(),
    }),
  );
  const pay = screen.getByRole("button", { name: "Pay Selected" }) as HTMLButtonElement;
  expect(pay.disabled).toBe(true);
  fireEvent.click(box(0));
  fireEvent.click(box(1));
  expect(box(2).disabled).toBe(true);
  fireEvent.click(box(1));
  fireEvent.click(screen.getAllByRole("combobox", { name: "Pay As" })[0]!);
  fireEvent.click(await screen.findByRole("option", { name: "Credit" }));
  await act(async () => fireEvent.click(pay));
  expect(onPayoutCreate).toHaveBeenCalledWith(["1"], "credit");
  expect(screen.getByText("That commission isn't earned yet.")).toBeTruthy();
  expect(screen.getAllByText("Earned")).toHaveLength(3);
  onPayoutCreate.mockResolvedValueOnce(null as never);
  fireEvent.click(box(0));
  await act(async () => fireEvent.click(pay));
  expect(screen.getByText("Payout made.")).toBeTruthy();
  expect(screen.getByText("Being Paid")).toBeTruthy();
});

test("cancels through the card; one payout kind needs no choice; a reader gets no actions", async () => {
  const onCancel = vi.fn(async () => null);
  render(section({ onCancel, onPayoutCreate: vi.fn(), payoutKinds: ["cash"] }));
  expect(screen.queryByRole("combobox", { name: "Pay As" })).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel Commission" })[0]!);
  const dialog = screen.getAllByRole("dialog", { name: "Cancel Commission" })[0]!;
  fireEvent.change(dialog.querySelector("textarea")!, { target: { value: "No." } });
  await act(async () => fireEvent.submit(dialog.querySelector("form")!));
  expect(onCancel).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }), "No.");
  cleanup();
  render(section({}));
  expect(screen.queryByRole("button", { name: "Pay Selected" })).toBeNull();
});

test("the section is a heading and its cards, never a card holding cards", () => {
  const { container } = render(section({ onPayoutCreate: vi.fn() }));
  expect(screen.getByRole("heading", { level: 3, name: "Commissions" })).toBeTruthy();
  expect(container.querySelectorAll(".card").length).toBeGreaterThan(0);
  expect(container.querySelectorAll(".card .card").length).toBe(0);
});

test("hideTitle: under a section heading that already says it, no heading of its own", async () => {
  await act(async () => render(section({ hideTitle: true })));
  expect(screen.queryByRole("heading", { name: "Commissions" })).toBeNull();
});
