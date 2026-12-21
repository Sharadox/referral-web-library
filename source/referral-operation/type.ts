import type { Kysely } from "kysely";
import type { z } from "zod";
import type { ReferralDatabase } from "@sharadox/referral-web-library/referral-database/type";

/** The four ways of an Action in the account system. */
export type ReferralOperationWay = "create" | "read" | "write" | "delete";

/**
 * One operation an API (and an agent) can call, declared once: its name (`<object>-<verb>`, served at
 * `/api/<object>/<verb>`), the way of the Action it needs (the application picks the Action: `referral` for staff, a
 * referrer's `own-referral`, scoped to their Parties), what it does, its input and output schemas, and what runs it
 * with the parsed input.
 */
export interface ReferralOperation<Input extends z.ZodType = z.ZodType, Output extends z.ZodType = z.ZodType> {
  name: string;
  way: ReferralOperationWay;
  description: string;
  input: Input;
  output: Output;
  run: (database: Kysely<ReferralDatabase>, input: z.infer<Input>) => Promise<z.infer<Output>>;
}
