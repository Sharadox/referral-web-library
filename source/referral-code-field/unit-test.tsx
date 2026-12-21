// @vitest-environment happy-dom
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ReferralCodeField } from "@sharadox/referral-web-library/referral-code-field";
import type { ReferralCodeFieldProperties } from "@sharadox/referral-web-library/referral-code-field/type";

afterEach(() => {
  cleanup();
  document.cookie = "referral=; Max-Age=0; Path=/";
  document.cookie = "other=; Max-Age=0; Path=/";
});

const field = (properties: Partial<ReferralCodeFieldProperties>) =>
  render(
    <form aria-label="Contact">
      <ReferralCodeField
        locale="en"
        onApply={vi.fn(async (code) => ({ code, discount: { basisPoints: 500 } }))}
        {...properties}
      />
    </form>,
  );
const input = () => screen.getByRole("textbox", { name: "Referral Code" }) as HTMLInputElement;
const hidden = () => document.querySelector("input[type=hidden]") as HTMLInputElement;

test("applies a typed code, shows what it gives, carries it in the form, and removes it", async () => {
  const onChange = vi.fn();
  const onApply = vi.fn(async (code: string) => ({ code, discount: { basisPoints: 500 } }));
  field({ onApply, onChange, remembered: false });
  expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(input(), { target: { value: " ana2027 " } });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Apply" })));
  expect(onApply).toHaveBeenCalledWith("ANA2027");
  expect(screen.getByText("5% Off")).toBeTruthy();
  expect(hidden().name).toBe("referralCode");
  expect(hidden().value).toBe("ANA2027");
  expect(onChange).toHaveBeenCalledWith({ code: "ANA2027", discount: { basisPoints: 500 } });
  fireEvent.click(screen.getByRole("button", { name: "Remove Code" }));
  expect(hidden().value).toBe("");
  expect(input().value).toBe("");
  expect(onChange).toHaveBeenLastCalledWith(null);
});

test("Enter applies; a refusal or a failure says why, and typing clears it", async () => {
  const onApply = vi
    .fn<ReferralCodeFieldProperties["onApply"]>()
    .mockResolvedValueOnce({ reason: "referral-code-expired" })
    .mockRejectedValueOnce(new Error("offline"));
  field({ onApply, remembered: false, name: "coupon" });
  fireEvent.change(input(), { target: { value: "OLD1" } });
  fireEvent.keyDown(input(), { key: "a" });
  await act(async () => fireEvent.keyDown(input(), { key: "Enter" }));
  expect(screen.getByText("This code has expired.")).toBeTruthy();
  await act(async () => fireEvent.keyDown(input(), { key: "Enter" }));
  expect(screen.getByText("That didn't work. Please try again.")).toBeTruthy();
  fireEvent.change(input(), { target: { value: "" } });
  expect(screen.queryByText("That didn't work. Please try again.")).toBeNull();
  await act(async () => fireEvent.keyDown(input(), { key: "Enter" }));
  expect(onApply).toHaveBeenCalledTimes(2);
  expect(hidden().name).toBe("coupon");
});

test("applies the code remembered from a link at once, or the one given", async () => {
  document.cookie = "referral=RUI1234; Path=/";
  await act(async () => field({}));
  expect(hidden().value).toBe("RUI1234");
  cleanup();
  document.cookie = "other=MARIA2027; Path=/";
  await act(async () => field({ remembered: { name: "other" }, locale: "pt" }));
  expect(hidden().value).toBe("MARIA2027");
  cleanup();
  await act(async () => field({ defaultCode: "ANA2027" }));
  expect(hidden().value).toBe("ANA2027");
  cleanup();
  document.cookie = "referral=; Max-Age=0; Path=/";
  const onApply = vi.fn();
  await act(async () => field({ onApply }));
  expect(onApply).not.toHaveBeenCalled();
});

test("the code to start from is applied once, even when React runs effects twice", async () => {
  const onApply = vi.fn(async (code: string) => ({ code, discount: { basisPoints: 0 } }));
  await act(async () =>
    render(
      <StrictMode>
        <ReferralCodeField locale="en" onApply={onApply} defaultCode="ANA2027" />
      </StrictMode>,
    ),
  );
  expect(onApply).toHaveBeenCalledTimes(1);
  expect(screen.getByText("No Discount")).toBeTruthy();
});
