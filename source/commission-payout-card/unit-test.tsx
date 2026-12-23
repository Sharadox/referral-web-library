// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { createMoney } from "@sharadox/money-web-library/money";
import { CommissionPayoutCard } from "@sharadox/referral-web-library/commission-payout-card";
import type { CommissionPayoutCardProperties } from "@sharadox/referral-web-library/commission-payout-card/type";
import type { CommissionPayout } from "@sharadox/referral-web-library/referral/type";

// next/link prefetches what it links to; the prefetch setting each link was given is kept to be checked.
const linkPrefetch = vi.hoisted(() => new Map<string, unknown>());
vi.mock("next/link", async (importOriginal) => {
  const { default: Link } = await importOriginal<typeof import("next/link")>();
  return {
    default: (properties: Parameters<typeof Link>[0]) => {
      linkPrefetch.set(String(properties.href), properties.prefetch);
      return <Link {...properties} />;
    },
  };
});

afterEach(cleanup);

const euros = (cents: number) => createMoney(cents, "EUR");
const payout: CommissionPayout = {
  id: "o1",
  referrerPartyId: "p1",
  amount: euros(3919),
  kind: { type: "cash", withholding: euros(901), net: euros(3018) },
  document: null,
  state: "unpaid",
  commissionIds: ["m1", "m2"],
  createdAt: new Date("2027-01-05T10:00:00Z"),
  paidAt: null,
};
const card = (properties: Partial<CommissionPayoutCardProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <CommissionPayoutCard locale="en" payout={payout} {...properties} />
  </ToastProvider>
);
const dialog = () => screen.getAllByRole("dialog", { name: "Set Document" })[0]!;

test("shows cash with what is withheld and paid out; Mark Paid waits for the document", () => {
  render(card({ referrerName: "Ana", onPay: vi.fn(), onDocumentSet: vi.fn(), onDelete: vi.fn() }));
  for (const text of ["Unpaid", "Cash", "€39.19", "€9.01", "€30.18", "Ana", "No Document Yet"]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  expect((screen.getByRole("button", { name: "Mark Paid" }) as HTMLButtonElement).disabled).toBe(true);
});

test("Set Document takes the number and the uploaded file, shown at once", async () => {
  const onDocumentSet = vi.fn(async () => null);
  render(
    card({
      onDocumentSet,
      onPay: vi.fn(async () => null),
      renderDocumentUpload: (uploaded) => (
        <button type="button" onClick={() => uploaded("f1")}>
          Upload
        </button>
      ),
    }),
  );
  fireEvent.click(screen.getAllByRole("button", { name: "Set Document" })[0]!);
  const save = () => dialog().querySelector("button[type=submit]") as HTMLButtonElement;
  expect(save().disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(screen.getByText("File ready.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Document Number"), { target: { value: " FR 12 " } });
  await act(async () => fireEvent.submit(dialog().querySelector("form")!));
  expect(onDocumentSet).toHaveBeenCalledWith({ documentNumber: "FR 12", fileId: "f1" });
  expect(screen.getByText("FR 12")).toBeTruthy();
  expect(screen.getByText("Document saved.")).toBeTruthy();
});

test("with a document, Mark Paid pays at once, then the payout has no actions", async () => {
  const onPay = vi.fn(async () => null);
  const withDocument = { ...payout, document: { documentNumber: "FR 1", fileId: "f1" } };
  render(card({ payout: withDocument, onPay, documentAddress: "/file/f1.pdf", locale: "pt" }));
  expect(screen.getByRole("link", { name: "Abrir Documento" }).getAttribute("href")).toBe("/file/f1.pdf");
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Marcar como Pago" })));
  expect(onPay).toHaveBeenCalled();
  expect(screen.getByText("Paga")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Marcar como Pago" })).toBeNull();
});

test("the document is a stored file, so its link never prefetches it", () => {
  linkPrefetch.clear();
  const withDocument = { ...payout, document: { documentNumber: "FR 1", fileId: "f1" } };
  render(card({ payout: withDocument, documentAddress: "/file/f1.pdf" }));
  expect(screen.getByRole("link", { name: "Open Document" })).toBeTruthy();
  expect(linkPrefetch.get("/file/f1.pdf")).toBe(false);
});

test("credit is paid without a document; a refused pay goes back; Delete and Cancel", async () => {
  const onPay = vi.fn(async () => ({ reason: "payout-paid" }));
  const onDelete = vi.fn(async () => null);
  render(
    card({ payout: { ...payout, kind: { type: "credit" } }, onPay, onDelete, onDocumentSet: vi.fn(), title: "Ana's" }),
  );
  expect(screen.getByRole("heading", { name: "Ana's" })).toBeTruthy();
  expect(screen.queryByText("Withheld")).toBeNull();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Mark Paid" })));
  expect(screen.getByText("That payout is paid already.")).toBeTruthy();
  expect(screen.getByText("Unpaid")).toBeTruthy();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Delete Payout" })));
  expect(onDelete).toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole("button", { name: "Set Document" })[0]!);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
});

test("a document already set can be renumbered without a new file", async () => {
  const onDocumentSet = vi.fn(async () => null);
  render(card({ payout: { ...payout, document: { documentNumber: "FR 1", fileId: "f1" } }, onDocumentSet }));
  fireEvent.click(screen.getAllByRole("button", { name: "Set Document" })[0]!);
  fireEvent.change(screen.getByLabelText("Document Number"), { target: { value: "FR 2" } });
  await act(async () => fireEvent.submit(dialog().querySelector("form")!));
  expect(onDocumentSet).toHaveBeenCalledWith({ documentNumber: "FR 2", fileId: "f1" });
});

test("for the referrer, no actions at all", () => {
  render(card({}));
  expect(screen.queryByRole("button", { name: "Mark Paid" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Set Document" })).toBeNull();
});

test("a refused document keeps its form open as typed, the number's refusal on its field", async () => {
  const onDocumentSet = vi.fn(async (): Promise<{ reason: string } | null> => ({ reason: "document-number-invalid" }));
  render(
    card({
      onDocumentSet,
      renderDocumentUpload: (uploaded) => (
        <button type="button" onClick={() => uploaded("f1")}>
          Upload
        </button>
      ),
    }),
  );
  fireEvent.click(screen.getAllByRole("button", { name: "Set Document" })[0]!);
  fireEvent.click(screen.getByRole("button", { name: "Upload" }));
  fireEvent.change(screen.getByLabelText("Document Number"), { target: { value: "FR 12" } });
  await act(async () => fireEvent.submit(dialog().querySelector("form")!));
  const number = screen.getByLabelText("Document Number") as HTMLInputElement;
  expect(number.value).toBe("FR 12");
  expect(number.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByText("File ready.")).toBeTruthy();
  expect(screen.getByText("No Document Yet")).toBeTruthy();
  // Refused for something else, or failed: the form stays, nothing marked.
  onDocumentSet.mockImplementation(async () => ({ reason: "payout-paid" }));
  await act(async () => fireEvent.submit(dialog().querySelector("form")!));
  expect(number.getAttribute("aria-invalid")).toBeNull();
  onDocumentSet.mockImplementation(async () => {
    throw new Error("offline");
  });
  await act(async () => fireEvent.submit(dialog().querySelector("form")!));
  expect(number.getAttribute("aria-invalid")).toBeNull();
  onDocumentSet.mockImplementation(async () => null);
  expect((dialog() as HTMLDialogElement).open).toBe(true);
  await act(async () => fireEvent.submit(dialog().querySelector("form")!));
  expect(screen.getByText("Document saved.")).toBeTruthy();
  expect(screen.getByText("FR 12")).toBeTruthy();
  expect(dialog().hasAttribute("data-closing") || !(dialog() as HTMLDialogElement).open).toBe(true);
});
