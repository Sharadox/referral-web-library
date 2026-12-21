// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { createMoney } from "@sharadox/money-web-library/money";
import { YourReferralSection } from "@sharadox/referral-web-library/your-referral-section";
import type { YourReferralSectionProperties } from "@sharadox/referral-web-library/your-referral-section/type";
import type { ReferralCode, ReferrerSummary } from "@sharadox/referral-web-library/referral/type";

afterEach(cleanup);

const euros = (cents: number) => createMoney(cents, "EUR");
const code: ReferralCode = {
  id: "c1",
  referrerPartyId: "p1",
  code: "ANA2027",
  ways: ["link", "coupon"],
  discount: { basisPoints: 500 },
  earning: { amount: euros(2500) },
  expiryDate: "2027-12-31",
  useLimit: null,
  state: "active",
  createdAt: new Date("2027-01-05T10:00:00Z"),
  disabledAt: null,
};
const summary: ReferrerSummary = {
  referrerPartyId: "p1",
  pending: euros(100),
  earned: euros(200),
  inPayout: euros(300),
  paid: euros(400),
  paidInCash: euros(400),
  paidAsCredit: euros(0),
  withheld: euros(92),
};
const section = (properties: Partial<YourReferralSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <YourReferralSection locale="en" codes={[code]} summary={summary} {...properties} />
  </ToastProvider>
);

test("shows the referrer's codes with their link and copy buttons, and their totals", () => {
  render(section({ linkAddress: (one) => `https://example.com/?referral=${one.code}` }));
  for (const text of ["ANA2027", "https://example.com/?referral=ANA2027", "5% Off", "Earns €25.00", "31 Dec 2027"]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  for (const text of ["€1.00", "€2.00", "€3.00", "€4.00", "€0.92"]) expect(screen.getByText(text)).toBeTruthy();
  expect(screen.getAllByRole("button", { name: "Copy" })).toHaveLength(2);
});

test("a link-only code has no code copy; a coupon-only one no link; inactive ones hide", () => {
  render(
    section({
      codes: [
        { ...code, ways: ["link"], expiryDate: null },
        { ...code, id: "c2", code: "RUI1234", ways: ["coupon"] },
        { ...code, id: "c3", code: "OLD12345", state: "expired" },
      ],
      linkAddress: (one) => `https://example.com/?referral=${one.code}`,
    }),
  );
  expect(screen.queryByText("OLD12345")).toBeNull();
  expect(screen.queryByText("https://example.com/?referral=RUI1234")).toBeNull();
  expect(screen.getAllByRole("button", { name: "Copy" })).toHaveLength(2);
});

test("while on their way, skeletons the size of each value", async () => {
  render(section({ codes: new Promise(() => {}), summary: new Promise(() => {}) }));
  expect(screen.getAllByRole("status", { name: "Loading…" }).length).toBe(6);
  cleanup();
  await act(async () => render(section({ codes: Promise.resolve([code]), summary: Promise.resolve(summary) })));
  expect(screen.getByText("€4.00")).toBeTruthy();
});

test("without a code, Ask for a Code asks once, and again when refused", async () => {
  const onAsk = vi.fn(async () => ({ reason: "unknown" }));
  render(section({ codes: [], onAsk, locale: "pt" }));
  expect(screen.getByText("Ainda sem Código de Recomendação")).toBeTruthy();
  const ask = () => screen.getByRole("button", { name: "Pedir um Código" }) as HTMLButtonElement;
  await act(async () => fireEvent.click(ask()));
  expect(ask().disabled).toBe(false);
  onAsk.mockResolvedValueOnce(null as never);
  await act(async () => fireEvent.click(ask()));
  expect(screen.getByText("Pedido feito. Entraremos em contacto.")).toBeTruthy();
  expect(ask().disabled).toBe(true);
  cleanup();
  render(section({ codes: [] }));
  expect(screen.queryByRole("button", { name: "Ask for a Code" })).toBeNull();
});
