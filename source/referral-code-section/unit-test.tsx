// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ToastProvider } from "@sharadox/interface-web-library/toast";
import { ReferralCodeSection } from "@sharadox/referral-web-library/referral-code-section";
import type { ReferralCodeSectionProperties } from "@sharadox/referral-web-library/referral-code-section/type";
import type { ReferralCode } from "@sharadox/referral-web-library/referral/type";

afterEach(cleanup);

const code = (id: string, text: string): ReferralCode => ({
  id,
  referrerPartyId: "p1",
  code: text,
  ways: ["link", "coupon"],
  discount: { basisPoints: 500 },
  earning: { basisPoints: 500 },
  expiryDate: null,
  useLimit: null,
  state: "active",
  createdAt: new Date("2027-01-05T10:00:00Z"),
  disabledAt: null,
});
const section = (properties: Partial<ReferralCodeSectionProperties>) => (
  <ToastProvider label="Communications" dismissLabel="Dismiss">
    <ReferralCodeSection locale="en" currency="EUR" today="2027-01-05" codes={[code("1", "ANA2027")]} {...properties} />
  </ToastProvider>
);

test("while on their way, a skeleton and Add disabled; none says so", async () => {
  render(section({ codes: new Promise(() => {}), onCreate: vi.fn() }));
  expect(screen.getByRole("status", { name: "Loading…" })).toBeTruthy();
  expect((screen.getByRole("button", { name: "Add Code" }) as HTMLButtonElement).disabled).toBe(true);
  cleanup();
  await act(async () => render(section({ codes: Promise.resolve([]) })));
  expect(screen.getByText("No Referral Codes")).toBeTruthy();
});

test("one card per code, with its referrer, link and actions", async () => {
  const onSave = vi.fn(async () => null);
  const onDisable = vi.fn(async () => null);
  const onEnable = vi.fn(async () => null);
  const properties = {
    codes: [code("1", "ANA2027"), { ...code("2", "RUI1234"), state: "disabled" as const, disabledAt: new Date() }],
    referrerName: (one: ReferralCode) => (one.id === "1" ? "Ana" : "Rui"),
    linkAddress: (one: ReferralCode) => `https://example.com/?referral=${one.code}`,
    onSave,
    onDisable,
    onEnable,
  };
  render(section(properties));
  expect(screen.getByText("https://example.com/?referral=ANA2027")).toBeTruthy();
  expect(screen.getByText("Rui")).toBeTruthy();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Disable" })));
  expect(onDisable).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
  cleanup();
  render(section(properties));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Enable" })));
  expect(onEnable).toHaveBeenCalledWith(expect.objectContaining({ id: "2" }));
  cleanup();
  render(section(properties));
  fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[1]!);
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({ id: "2" }),
    expect.objectContaining({ code: "RUI1234" }),
  );
});

test("Add Code opens the form, and the new code is made by the server", async () => {
  const onCreate = vi.fn(async () => null);
  render(section({ onCreate, referrers: [{ value: "p9", label: "Maria" }], locale: "pt" }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar Código" }));
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ referrerPartyId: "p9", ways: ["link", "coupon"] }));
  expect(screen.getByText("Código adicionado.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Adicionar Código" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("form")).toBeNull();
});

test("a refused new code says why, and keeps its form open as typed with the refusal on its field", async () => {
  const onCreate = vi.fn(async (): Promise<{ reason: string } | null> => ({ reason: "code-taken" }));
  render(section({ onCreate }));
  fireEvent.click(screen.getByRole("button", { name: "Add Code" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Referral Code" }), { target: { value: "ANA2027" } });
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(screen.getAllByText("Another code is the same.").length).toBeGreaterThan(0);
  const text = screen.getByRole("textbox", { name: "Referral Code" }) as HTMLInputElement;
  expect(text.value).toBe("ANA2027");
  expect(text.getAttribute("aria-invalid")).toBe("true");
  onCreate.mockImplementation(async () => null);
  await act(async () => fireEvent.submit(screen.getByRole("form")));
  expect(screen.queryByRole("form")).toBeNull();
});

test("the section is a heading and its cards, never a card holding cards", () => {
  const { container } = render(section({ onCreate: vi.fn() }));
  expect(screen.getByRole("heading", { level: 3, name: "Referral Codes" })).toBeTruthy();
  expect(container.querySelectorAll(".card").length).toBeGreaterThan(0);
  expect(container.querySelectorAll(".card .card").length).toBe(0);
});
