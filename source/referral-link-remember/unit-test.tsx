// @vitest-environment happy-dom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { declineConsent, saveConsent } from "@sharadox/consent-web-library/consent";
import { ReferralLinkRemember } from "@sharadox/referral-web-library/referral-link-remember";
import { forgetReferralCode, readRememberedReferralCode } from "@sharadox/referral-web-library/referral-remember";
import type { ConsentConfiguration } from "@sharadox/consent-web-library/consent/type";

const configuration: ConsentConfiguration = {
  storageKey: "consent",
  version: 1,
  categories: [{ key: "required", required: true }, { key: "preferences" }],
};
const consent = { configuration, category: "preferences" };

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  forgetReferralCode();
  history.replaceState(null, "", "/");
});

test("remembers the link's code once the visitor allows it, and forgets it when they withdraw", async () => {
  history.replaceState(null, "", "/pt?referral=ana2027");
  render(<ReferralLinkRemember consent={consent} days={90} />);
  expect(readRememberedReferralCode()).toBeNull();
  await act(async () => saveConsent(configuration, { preferences: true }));
  expect(readRememberedReferralCode()).toBe("ANA2027");
  await act(async () => declineConsent(configuration));
  expect(readRememberedReferralCode()).toBeNull();
});

test("with consent already given, remembers at once; without a code in the address, keeps the one remembered", async () => {
  saveConsent(configuration, { preferences: true });
  history.replaceState(null, "", "/?ref=rui1234");
  const { unmount } = render(<ReferralLinkRemember consent={consent} days={90} parameter="ref" />);
  expect(readRememberedReferralCode()).toBe("RUI1234");
  unmount();
  history.replaceState(null, "", "/pt/contact");
  render(<ReferralLinkRemember consent={consent} days={90} />);
  expect(readRememberedReferralCode()).toBe("RUI1234");
  await act(async () => saveConsent(configuration, { preferences: true }));
  expect(readRememberedReferralCode()).toBe("RUI1234");
});
