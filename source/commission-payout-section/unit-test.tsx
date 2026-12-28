// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { createMoney } from "@sharadox/money-web-library/money";
import { CommissionPayoutSection } from "@sharadox/referral-web-library/commission-payout-section";
import type { CommissionPayoutSectionProperties } from "@sharadox/referral-web-library/commission-payout-section/type";
import type { CommissionPayout } from "@sharadox/referral-web-library/referral/type";

afterEach(cleanup);

const payout: CommissionPayout = {
  id: "o1",
  referrerPartyId: "p1",
  amount: createMoney(1000, "EUR"),
  kind: { type: "credit" },
  document: { documentNumber: "FR 1", fileId: "f1" },
  state: "unpaid",
  commissionIds: ["m1"],
  createdAt: new Date("2027-01-05T10:00:00Z"),
  paidAt: null,
};
const section = (properties: Partial<CommissionPayoutSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <CommissionPayoutSection locale="en" payouts={[payout]} {...properties} />
  </ToastProvider>
);

test("while on their way, a skeleton; none says so", async () => {
  render(section({ payouts: new Promise(() => {}) }));
  expect(screen.getByRole("status", { name: "Loading…" })).toBeTruthy();
  cleanup();
  await act(async () => render(section({ payouts: Promise.resolve([]) })));
  expect(screen.getByText("No Payouts")).toBeTruthy();
});

test("one card per payout, its actions given the payout", async () => {
  const onPay = vi.fn(async () => null);
  const onDelete = vi.fn(async () => null);
  const onDocumentSet = vi.fn(async () => null);
  render(
    section({
      payoutTitle: () => "January",
      referrerName: () => "Ana",
      documentAddress: (one) => `/file/${one.document!.fileId}.pdf`,
      renderDocumentUpload: (_, uploaded) => (
        <button type="button" onClick={() => uploaded("f2")}>
          Upload
        </button>
      ),
      onPay,
      onDelete,
      onDocumentSet,
    }),
  );
  expect(screen.getByRole("heading", { name: "January" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open Document" }).getAttribute("href")).toBe("/file/f1.pdf");
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Delete Payout" })));
  expect(onDelete).toHaveBeenCalledWith(payout);
  fireEvent.click(screen.getAllByRole("button", { name: "Set Document" })[0]!);
  fireEvent.click(screen.getByRole("button", { name: "Upload" }));
  const dialog = screen.getAllByRole("dialog", { name: "Set Document" })[0]!;
  await act(async () => fireEvent.submit(dialog.querySelector("form")!));
  expect(onDocumentSet).toHaveBeenCalledWith(payout, { documentNumber: "FR 1", fileId: "f2" });
  cleanup();
  render(section({ onPay }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Mark Paid" })));
  expect(onPay).toHaveBeenCalledWith(payout);
});

test("the section is a heading and its cards, never a card holding cards", () => {
  const { container } = render(section({}));
  expect(screen.getByRole("heading", { level: 3, name: "Payouts" })).toBeTruthy();
  expect(container.querySelectorAll(".card").length).toBeGreaterThan(0);
  expect(container.querySelectorAll(".card .card").length).toBe(0);
});

test("hideTitle: under a section heading that already says it, no heading of its own", async () => {
  await act(async () => render(section({ hideTitle: true })));
  expect(screen.queryByRole("heading", { name: "Payouts" })).toBeNull();
});
