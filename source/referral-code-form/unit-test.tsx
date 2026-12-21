// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { createMoney } from "@sharadox/money-web-library/money";
import { ReferralCodeForm } from "@sharadox/referral-web-library/referral-code-form";
import type { ReferralCodeFormProperties } from "@sharadox/referral-web-library/referral-code-form/type";
import type { ReferralCode } from "@sharadox/referral-web-library/referral/type";

afterEach(cleanup);

const euros = (cents: number) => createMoney(cents, "EUR");
const form = (properties: Partial<ReferralCodeFormProperties>) =>
  render(
    <ReferralCodeForm
      locale="en"
      currency="EUR"
      today="2027-01-05"
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
      {...properties}
    />,
  );
const submit = () => act(async () => fireEvent.submit(screen.getByRole("form")));
const option = async (label: string, choice: string) => {
  fireEvent.click(screen.getAllByRole("combobox", { name: label })[0]!);
  fireEvent.click(await screen.findByRole("option", { name: choice }));
};

test("a new code starts from the defaults and sends them, with no text (one is made)", async () => {
  const onSubmit = vi.fn();
  form({ onSubmit, defaults: { ways: ["coupon"], discount: { basisPoints: 500 }, earning: { amount: euros(2500) } } });
  expect((screen.getByRole("checkbox", { name: "By Link" }) as HTMLInputElement).checked).toBe(false);
  expect((screen.getByRole("checkbox", { name: "Typed as a Coupon" }) as HTMLInputElement).checked).toBe(true);
  await submit();
  expect(onSubmit).toHaveBeenCalledWith({
    ways: ["coupon"],
    discount: { basisPoints: 500 },
    earning: { amount: euros(2500) },
    expiryDate: null,
    useLimit: null,
  });
});

test("asks at least one way, and sends what is typed: text, kinds switched, a last day and a limit", async () => {
  const onSubmit = vi.fn();
  form({
    onSubmit,
    referrers: [
      { value: "p1", label: "Ana" },
      { value: "p2", label: "Rui" },
    ],
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "By Link" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Typed as a Coupon" }));
  await submit();
  expect(screen.getByRole("alert").textContent).toBe("Choose at least one way.");
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox", { name: "By Link" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Referral Code" }), { target: { value: " ana2027 " } });
  await option("The Client Gets", "A Fixed Amount");
  fireEvent.change(screen.getByLabelText("A Fixed Amount"), { target: { value: "25" } });
  fireEvent.blur(screen.getByLabelText("A Fixed Amount"));
  const earning = screen.getAllByLabelText("A Percentage").find((field) => field.tagName === "INPUT")!;
  fireEvent.change(earning, { target: { value: "12.5" } });
  fireEvent.blur(earning);
  const limit = screen.getByLabelText("Use Limit");
  fireEvent.change(limit, { target: { value: "3" } });
  fireEvent.blur(limit);
  await option("Referrer", "Rui");
  await submit();
  expect(onSubmit).toHaveBeenLastCalledWith({
    code: "ana2027",
    ways: ["link"],
    discount: { amount: euros(2500) },
    earning: { basisPoints: 1250 },
    expiryDate: null,
    useLimit: 3,
    referrerPartyId: "p2",
  });
});

test("an edited code starts from its own values; emptied values count as zero", async () => {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();
  const code: ReferralCode = {
    id: "c1",
    referrerPartyId: "p1",
    code: "RUI1234",
    ways: ["link", "coupon"],
    discount: { amount: euros(1000) },
    earning: { basisPoints: 500 },
    expiryDate: "2027-12-31",
    useLimit: 5,
    state: "active",
    createdAt: new Date(),
    disabledAt: null,
  };
  form({ onSubmit, onCancel, code, locale: "pt" });
  expect((screen.getByRole("textbox", { name: "Código de Recomendação" }) as HTMLInputElement).value).toBe("RUI1234");
  fireEvent.change(screen.getByLabelText("Um Valor Fixo"), { target: { value: "" } });
  fireEvent.blur(screen.getByLabelText("Um Valor Fixo"));
  const earning = screen.getAllByLabelText("Uma Percentagem").find((field) => field.tagName === "INPUT")!;
  fireEvent.change(earning, { target: { value: "" } });
  fireEvent.blur(earning);
  await submit();
  expect(onSubmit).toHaveBeenCalledWith(
    expect.objectContaining({
      code: "RUI1234",
      discount: { amount: euros(0) },
      earning: { basisPoints: 0 },
      expiryDate: "2027-12-31",
      useLimit: 5,
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(onCancel).toHaveBeenCalled();
});
