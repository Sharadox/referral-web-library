import { auditMigration } from "@sharadox/database-web-library/audit-migration";
import { checkIdentifier } from "@sharadox/database-web-library/identifier";
import type { Migration } from "@sharadox/database-web-library/migration/type";
import { createTypeCheck } from "@sharadox/database-web-library/type-check-create";
import { typeCountMigration } from "@sharadox/database-web-library/type-count-migration";
import { createTypeTable } from "@sharadox/database-web-library/type-table-create";
import type {
  ReferralMigrationOptions,
  ReferralOutsideReference,
} from "@sharadox/referral-web-library/referral-migration/type";

/** The table that records which referral migrations a database has applied, in the referrals' schema. */
export const REFERRAL_MIGRATION_TABLE = "referral_migration";

/** Every table the referral migrations make (besides the migration records). */
export const REFERRAL_TABLES = [
  "referral_code",
  "referral_code_link",
  "referral_code_coupon",
  "referral_code_discount_percentage",
  "referral_code_discount_amount",
  "referral_code_earning_percentage",
  "referral_code_earning_amount",
  "referral_code_expiry",
  "referral_code_use_limit",
  "referral_code_disabled",
  "commission",
  "commission_earning_percentage",
  "commission_earning_amount",
  "commission_earned",
  "commission_canceled",
  "commission_payout",
  "commission_payout_cash",
  "commission_payout_credit",
  "commission_payout_document",
  "commission_payout_paid",
  "commission_payout_line",
] as const;

/**
 * The columns naming another library's things by id, without a foreign key, so this library depends on no other
 * domain library: an application composing them (the platform's link migrations) adds the keys, each `RESTRICT`: a
 * referrer can't go while they have codes or payouts, and a payout's document file is kept while the payout names it.
 */
export const REFERRAL_OUTSIDE_REFERENCES: readonly ReferralOutsideReference[] = [
  { table: "referral_code", column: "referrer_party_id", references: "party", onDelete: "restrict" },
  { table: "commission_payout", column: "referrer_party_id", references: "party", onDelete: "restrict" },
  { table: "commission_payout_document", column: "file_id", references: "file", onDelete: "restrict" },
];

/** An id column, the same in every table. */
const ID = "id uuid primary key default uuidv7() check (uuid_extract_version(id) = 7)";

/** A text a person typed, trimmed, from 1 to `maximum` characters. */
const typed = (table: string, column: string, maximum: number) =>
  `${column} text not null constraint ${table}_${column}_check check (${column} = btrim(${column}) and char_length(${column}) between 1 and ${maximum})`;

/** A table of the schema with an id, its own columns and the audit columns. */
const table = (name: string, columns: string) => `
      create table ${name} (
        ${ID},
        ${columns}
      );
      select audit_columns('${name}');`;

/** A table holding a value for one thing (unique: once per thing; it goes with the thing). */
const valueTable = (name: string, thing: string, columns: string) =>
  table(name, `${thing}_id uuid not null unique references ${thing} (id) on delete cascade,\n        ${columns}`);

/** A percentage in basis points, from 0 to 10,000. */
const basisPoints = (name: string) =>
  `basis_points integer not null constraint ${name}_basis_points_check check (basis_points between 0 and 10000)`;

/** Whole cents, zero or more. */
const amount = (name: string, column = "amount") =>
  `${column} bigint not null constraint ${name}_${column}_check check (${column} >= 0)`;

/** A trigger function that raises `message` (a check violation) when `condition` holds. */
const refuse = (name: string, condition: string, message: string, returned = "new") => `
      create function ${name}() returns trigger
      language plpgsql set search_path = {schema} as $$
      begin
        if ${condition} then
          raise exception '${message}' using errcode = '23514';
        end if;
        return ${returned};
      end $$;`;

/** The first migration: every table, check and function of the referrals. */
function referralMigration(schema: string, actorTable: string): string {
  return `
      create schema if not exists ${schema};
      ${auditMigration({ schema, actorTable })}
      ${typeCountMigration(schema)}

      -- A referrer's code: how it may arrive, what it gives the client and what it earns the referrer.
      ${table(
        "referral_code",
        `referrer_party_id uuid not null,
        code text not null constraint referral_code_code_check check (code ~ '^[A-Z0-9]{4,20}$')`,
      )}
      create unique index referral_code_code_key on referral_code (lower(code));
      create index referral_code_referrer on referral_code (referrer_party_id);
      ${createTypeTable("referral_code_link", "referral_code")}
      ${createTypeTable("referral_code_coupon", "referral_code")}
      ${createTypeCheck("referral_code", ["referral_code_link", "referral_code_coupon"], "at-least-one", {
        name: "referral_code_way",
      })}
      ${valueTable("referral_code_discount_percentage", "referral_code", basisPoints("referral_code_discount_percentage"))}
      ${valueTable("referral_code_discount_amount", "referral_code", amount("referral_code_discount_amount"))}
      ${createTypeCheck(
        "referral_code",
        ["referral_code_discount_percentage", "referral_code_discount_amount"],
        "exactly-one",
        { name: "referral_code_discount" },
      )}
      ${valueTable("referral_code_earning_percentage", "referral_code", basisPoints("referral_code_earning_percentage"))}
      ${valueTable("referral_code_earning_amount", "referral_code", amount("referral_code_earning_amount"))}
      ${createTypeCheck(
        "referral_code",
        ["referral_code_earning_percentage", "referral_code_earning_amount"],
        "exactly-one",
        { name: "referral_code_earning" },
      )}
      ${valueTable("referral_code_expiry", "referral_code", "date date not null")}
      ${valueTable(
        "referral_code_use_limit",
        "referral_code",
        "count integer not null constraint referral_code_use_limit_count_check check (count > 0)",
      )}
      ${createTypeTable("referral_code_disabled", "referral_code")}

      -- The referrer's earning on one referral, with the code's earning as it was when made.
      ${table(
        "commission",
        `referral_code_id uuid not null references referral_code (id) on delete restrict,
        ${amount("commission")},
        ${amount("commission", "base_amount")},
        constraint commission_amount_base_check check (amount <= base_amount)`,
      )}
      create index commission_referral_code on commission (referral_code_id);
      ${valueTable("commission_earning_percentage", "commission", basisPoints("commission_earning_percentage"))}
      ${valueTable("commission_earning_amount", "commission", amount("commission_earning_amount"))}
      ${createTypeCheck("commission", ["commission_earning_percentage", "commission_earning_amount"], "exactly-one", {
        name: "commission_earning",
      })}
      ${createTypeTable("commission_earned", "commission")}
      ${valueTable("commission_canceled", "commission", typed("commission_canceled", "reason_text", 2000))}

      -- Earned commissions paid to their referrer in one go: in cash against their document, or as credit.
      ${table(
        "commission_payout",
        `referrer_party_id uuid not null,
        amount bigint not null constraint commission_payout_amount_check check (amount > 0)`,
      )}
      create index commission_payout_referrer on commission_payout (referrer_party_id);
      ${valueTable("commission_payout_cash", "commission_payout", amount("commission_payout_cash", "withholding_amount"))}
      ${createTypeTable("commission_payout_credit", "commission_payout")}
      ${createTypeCheck("commission_payout", ["commission_payout_cash", "commission_payout_credit"], "exactly-one")}
      ${valueTable(
        "commission_payout_document",
        "commission_payout",
        `${typed("commission_payout_document", "document_number", 100)},
        file_id uuid not null`,
      )}
      ${createTypeTable("commission_payout_paid", "commission_payout")}
      ${table(
        "commission_payout_line",
        `commission_payout_id uuid not null references commission_payout (id) on delete cascade,
        commission_id uuid not null unique references commission (id) on delete cascade`,
      )}
      create index commission_payout_line_payout on commission_payout_line (commission_payout_id);

      -- An earned or canceled commission is settled: its amounts stay.
      ${refuse(
        "commission_settled_check",
        `(new.amount, new.base_amount) is distinct from (old.amount, old.base_amount) and (
          exists (select 1 from commission_earned where commission_id = old.id)
          or exists (select 1 from commission_canceled where commission_id = old.id))`,
        "an earned or canceled commission keeps its amount",
      )}
      create trigger commission_settled_check before update on commission
        for each row execute function commission_settled_check();

      ${refuse(
        "commission_earned_check",
        "exists (select 1 from commission_canceled where commission_id = new.commission_id)",
        "a canceled commission is never earned",
      )}
      create trigger commission_earned_check before insert on commission_earned
        for each row execute function commission_earned_check();

      ${refuse(
        "commission_canceled_check",
        "exists (select 1 from commission_payout_line where commission_id = new.commission_id)",
        "a commission in a payout is never canceled",
      )}
      create trigger commission_canceled_check before insert on commission_canceled
        for each row execute function commission_canceled_check();

      -- A payout pays its own referrer's earned commissions.
      create function commission_payout_line_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      begin
        if not exists (select 1 from commission_earned where commission_id = new.commission_id)
          or exists (select 1 from commission_canceled where commission_id = new.commission_id) then
          raise exception 'a payout pays earned commissions only' using errcode = '23514';
        end if;
        if (select code.referrer_party_id from commission
            join referral_code code on code.id = commission.referral_code_id where commission.id = new.commission_id)
          <> (select referrer_party_id from commission_payout where id = new.commission_payout_id) then
          raise exception 'a payout pays its own referrer''s commissions' using errcode = '23514';
        end if;
        return new;
      end $$;
      create trigger commission_payout_line_check before insert or update on commission_payout_line
        for each row execute function commission_payout_line_check();

      ${refuse(
        "commission_payout_cash_check",
        "new.withholding_amount > (select amount from commission_payout where id = new.commission_payout_id)",
        "cash withholds no more than it pays",
      )}
      create trigger commission_payout_cash_check before insert or update on commission_payout_cash
        for each row execute function commission_payout_cash_check();

      -- A payout's amount is its commissions' total, checked at commit.
      create function commission_payout_total_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      declare
        target uuid;
      begin
        if tg_table_name = 'commission_payout' then target := new.id;
        elsif tg_op = 'DELETE' then target := old.commission_payout_id;
        else target := new.commission_payout_id;
        end if;
        if exists (select 1 from commission_payout where id = target)
          and (select amount from commission_payout where id = target)
            <> (select coalesce(sum(commission.amount), 0) from commission_payout_line line
              join commission on commission.id = line.commission_id where line.commission_payout_id = target) then
          raise exception 'a payout''s amount is its commissions'' total' using errcode = '23514';
        end if;
        return null;
      end $$;
      create constraint trigger commission_payout_total_check after insert or update on commission_payout
        deferrable initially deferred for each row execute function commission_payout_total_check();
      create constraint trigger commission_payout_total_check after insert or update or delete
        on commission_payout_line
        deferrable initially deferred for each row execute function commission_payout_total_check();

      ${refuse(
        "commission_payout_paid_check",
        `(select kind.id from commission_payout_cash kind where kind.commission_payout_id = new.commission_payout_id)
          is not null and not exists (select 1 from commission_payout_document
            where commission_payout_id = new.commission_payout_id)`,
        "cash is paid only with the referrer''s document",
      )}
      create trigger commission_payout_paid_check before insert on commission_payout_paid
        for each row execute function commission_payout_paid_check();

      -- A paid payout never changes: its amount, kind, document, commissions and the fact itself stay.
      create function commission_payout_fixed_check() returns trigger
      language plpgsql set search_path = ${schema} as $$
      declare
        target uuid;
      begin
        if tg_table_name = 'commission_payout' then target := old.id;
        elsif tg_table_name = 'commission_payout_paid' then target := old.commission_payout_id;
        elsif tg_op = 'INSERT' then target := new.commission_payout_id;
        else target := old.commission_payout_id;
        end if;
        if tg_table_name = 'commission_payout_paid'
          or exists (select 1 from commission_payout_paid where commission_payout_id = target) then
          raise exception 'a paid payout never changes' using errcode = '23514';
        end if;
        return coalesce(new, old);
      end $$;
      create trigger commission_payout_fixed_check before update or delete on commission_payout
        for each row execute function commission_payout_fixed_check();
      create trigger commission_payout_fixed_check before delete on commission_payout_paid
        for each row execute function commission_payout_fixed_check();
      ${["commission_payout_cash", "commission_payout_credit", "commission_payout_document", "commission_payout_line"]
        .map(
          (name) => `
      create trigger commission_payout_fixed_check before insert or update or delete on ${name}
        for each row execute function commission_payout_fixed_check();`,
        )
        .join("")}
`.replaceAll("{schema}", schema);
}

/**
 * The second migration: an earned commission may still be adjusted (a refund lowered the work's money) until it is in
 * a payout; a canceled one, or one in a payout (paid or not), keeps its amounts.
 */
function commissionAdjustMigration(schema: string): string {
  return refuse(
    "commission_settled_check",
    `(new.amount, new.base_amount) is distinct from (old.amount, old.base_amount) and (
          exists (select 1 from commission_canceled where commission_id = old.id)
          or exists (select 1 from commission_payout_line where commission_id = old.id))`,
    "a canceled commission, or one in a payout, keeps its amount",
  )
    .replace("create function", "create or replace function")
    .replaceAll("{schema}", schema);
}

/**
 * referral-web-library's migrations, forward only, for `migrate` (or `migrateReferral`, which runs them in the right
 * schema): the referral tables in `schema`, then earned commissions adjustable until paid out (`0002-commission-adjust`), (`platform` unless told) with the audit columns referencing `actorTable`
 * (`account.application_account`), the actor setting being `<schema>.actor`. The same options must be given every
 * time, or the migrations read as changed.
 *
 * @example
 * await migrate(database, createReferralMigrations(), { table: REFERRAL_MIGRATION_TABLE });
 */
export function createReferralMigrations({
  schema = "platform",
  actorTable = "account.application_account",
}: ReferralMigrationOptions = {}): Migration[] {
  checkIdentifier(schema, "schema");
  checkIdentifier(actorTable, "table", { qualified: true });
  return [
    { name: "0001-referral", sql: referralMigration(schema, actorTable) },
    { name: "0002-commission-adjust", sql: commissionAdjustMigration(schema) },
  ];
}
