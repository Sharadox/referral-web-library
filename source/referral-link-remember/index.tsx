"use client";
import { useEffect } from "react";
import { CONSENT_CHANGE_EVENT, hasConsent } from "@sharadox/consent-web-library/consent";
import { readReferralCodeFromAddress } from "@sharadox/referral-web-library/referral-link";
import { forgetReferralCode, rememberReferralCode } from "@sharadox/referral-web-library/referral-remember";
import type { ReferralLinkRememberProperties } from "@sharadox/referral-web-library/referral-link-remember/type";

/**
 * Remembers the code a visitor's address carries (`?referral=ANA2027`), on every site of the company, once they allow
 * the cookie's consent category: at once if they already did, or as soon as they answer (consent-web-library's
 * `CONSENT_CHANGE_EVENT`). If they withdraw it, the remembered code is forgotten. It draws nothing: put it once in
 * the root layout of the main site and the platform.
 *
 * @example
 * <ReferralLinkRemember consent={{ configuration: CONSENT, category: "preferences" }} days={90} domain="luispiresdecor.com" />
 */
export function ReferralLinkRemember({ parameter, ...options }: ReferralLinkRememberProperties) {
  const { consent, days, domain, name } = options;
  useEffect(() => {
    const code = readReferralCodeFromAddress(window.location.href, parameter);
    const remember = { consent, days, domain, name };
    const answer = () => {
      if (!hasConsent(consent.configuration, consent.category)) forgetReferralCode({ domain, name });
      else if (code) rememberReferralCode(code, remember);
    };
    if (code) rememberReferralCode(code, remember);
    window.addEventListener(CONSENT_CHANGE_EVENT, answer);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, answer);
  }, [parameter, consent, days, domain, name]);
  return null;
}
