/** Where the remembered code is kept: the cookie's name and the domain every site of the company shares. */
export interface ReferralCookieOptions {
  /** `referral` unless told. */
  name?: string;
  /** The company's domain (`luispiresdecor.com`), so the main site, the account and the platform read it; none: this host only. */
  domain?: string;
}
