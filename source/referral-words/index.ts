import { formatMoney } from "@sharadox/money-web-library/money-format";
import { isPercentage } from "@sharadox/referral-web-library/referral-value";
import type { DateFieldWords } from "@sharadox/interface-web-library/date-field/type";
import type { NumberFieldWords } from "@sharadox/interface-web-library/number-field/type";
import type { ScreenRefusal } from "@sharadox/interface-web-library/screen-action/type";
import type { ReferralRefusalReason } from "@sharadox/referral-web-library/referral-refusal/type";
import type { ReferralLocale, ReferralText } from "@sharadox/referral-web-library/referral-words/type";
import type {
  CommissionPayoutState,
  CommissionState,
  ReferralCodeState,
  ReferralValue,
  ReferralWay,
} from "@sharadox/referral-web-library/referral/type";

/**
 * Every word of the referral screens, in English and European Portuguese: Title Case for labels, buttons and headings
 * (Portuguese with its small words in lowercase), sentences for the rest. Nothing here names a company.
 */
export const REFERRAL_WORDS = {
  common: {
    add: { en: "Add", pt: "Adicionar" },
    cancel: { en: "Cancel", pt: "Cancelar" },
    close: { en: "Close", pt: "Fechar" },
    edit: { en: "Edit", pt: "Editar" },
    save: { en: "Save", pt: "Guardar" },
    done: { en: "Done.", pt: "Feito." },
    failed: { en: "That didn't work. Please try again.", pt: "Não resultou. Tente novamente." },
    loading: { en: "Loading…", pt: "A carregar…" },
    saving: { en: "Saving…", pt: "A guardar…" },
    copy: { en: "Copy", pt: "Copiar" },
    copied: { en: "Copied.", pt: "Copiado." },
    invalidAmount: { en: "Type an amount, like 12.50.", pt: "Escreva um valor, como 12,50." },
    decrease: { en: "Decrease", pt: "Diminuir" },
    increase: { en: "Increase", pt: "Aumentar" },
  },
  way: {
    link: { en: "By Link", pt: "Por Ligação" },
    coupon: { en: "Typed as a Coupon", pt: "Escrito como Cupão" },
  },
  codeState: {
    active: { en: "Active", pt: "Ativo" },
    disabled: { en: "Disabled", pt: "Desativado" },
    expired: { en: "Expired", pt: "Expirado" },
  },
  commissionState: {
    pending: { en: "Not Yet Earned", pt: "Ainda Não Ganha" },
    earned: { en: "Earned", pt: "Ganha" },
    "in-payout": { en: "Being Paid", pt: "A Ser Paga" },
    paid: { en: "Paid", pt: "Paga" },
    canceled: { en: "Canceled", pt: "Cancelada" },
  },
  payoutState: {
    unpaid: { en: "Unpaid", pt: "Por Pagar" },
    paid: { en: "Paid", pt: "Paga" },
  },
  code: {
    codes: { en: "Referral Codes", pt: "Códigos de Recomendação" },
    codesText: {
      en: "Codes that people share with friends. When a friend uses one and their work is paid, the code's owner earns a commission.",
      pt: "Códigos que as pessoas partilham com amigos. Quando um amigo usa um e o seu trabalho é pago, o dono do código ganha uma comissão.",
    },
    code: { en: "Referral Code", pt: "Código de Recomendação" },
    add: { en: "Add Code", pt: "Adicionar Código" },
    added: { en: "Code added.", pt: "Código adicionado." },
    saved: { en: "Code saved.", pt: "Código guardado." },
    codeHint: {
      en: "4 to 20 letters and digits. Left empty, one is made.",
      pt: "De 4 a 20 letras e algarismos. Vazio, é criado um.",
    },
    referrer: { en: "Referrer", pt: "Quem Recomenda" },
    ways: { en: "How It Arrives", pt: "Como Chega" },
    discount: { en: "The Client Gets", pt: "O Cliente Recebe" },
    earning: { en: "The Referrer Earns", pt: "Quem Recomenda Ganha" },
    percentage: { en: "A Percentage", pt: "Uma Percentagem" },
    amount: { en: "A Fixed Amount", pt: "Um Valor Fixo" },
    off: { en: "{value} Off", pt: "{value} de Desconto" },
    earns: { en: "Earns {value}", pt: "Ganha {value}" },
    nothingOff: { en: "No Discount", pt: "Sem Desconto" },
    earnsNothing: { en: "Earns Nothing", pt: "Não Ganha Nada" },
    expiryDate: { en: "Last Day", pt: "Último Dia" },
    until: { en: "Until {day}", pt: "Até {day}" },
    useLimit: { en: "Use Limit", pt: "Limite de Utilizações" },
    uses: { en: "Up to {count} Uses", pt: "Até {count} Utilizações" },
    link: { en: "Link", pt: "Ligação" },
    disable: { en: "Disable", pt: "Desativar" },
    disabledText: { en: "Code disabled.", pt: "Código desativado." },
    enable: { en: "Enable", pt: "Ativar" },
    enabledText: { en: "Code enabled.", pt: "Código ativado." },
    noCodes: { en: "No Referral Codes", pt: "Sem Códigos de Recomendação" },
    noCodesText: { en: "Codes show here once added.", pt: "Os códigos aparecem aqui depois de adicionados." },
    apply: { en: "Apply", pt: "Aplicar" },
    applied: { en: "Code applied.", pt: "Código aplicado." },
    clear: { en: "Remove Code", pt: "Remover Código" },
    cleared: { en: "Code removed.", pt: "Código removido." },
    fieldHint: {
      en: "Someone recommended us? Type their code.",
      pt: "Alguém nos recomendou? Escreva o código.",
    },
  },
  commission: {
    commissions: { en: "Commissions", pt: "Comissões" },
    commissionsText: {
      en: "What each code's owner earned for the work their friends paid for. Choose the ones to pay and pay them together.",
      pt: "O que o dono de cada código ganhou pelo trabalho que os seus amigos pagaram. Escolha as que quer pagar e pague-as juntas.",
    },
    commission: { en: "Commission", pt: "Comissão" },
    base: { en: "From {value}", pt: "Sobre {value}" },
    noCommissions: { en: "No Commissions", pt: "Sem Comissões" },
    noCommissionsText: {
      en: "Commissions show here once a referred client accepts a quotation.",
      pt: "As comissões aparecem aqui quando um cliente recomendado aceita um orçamento.",
    },
    cancel: { en: "Cancel Commission", pt: "Cancelar Comissão" },
    keep: { en: "Keep Commission", pt: "Manter Comissão" },
    canceled: { en: "Commission canceled.", pt: "Comissão cancelada." },
    reason: { en: "Reason", pt: "Motivo" },
    select: { en: "Select", pt: "Selecionar" },
    payoutCreate: { en: "Pay Selected", pt: "Pagar Selecionadas" },
    payoutCreated: { en: "Payout made.", pt: "Pagamento criado." },
    payoutKind: { en: "Pay As", pt: "Pagar Como" },
  },
  payout: {
    payouts: { en: "Payouts", pt: "Pagamentos de Comissões" },
    payoutsText: {
      en: "Commissions paid out together in one transfer, with the document that goes with it.",
      pt: "Comissões pagas em conjunto numa só transferência, com o documento que a acompanha.",
    },
    payout: { en: "Payout", pt: "Pagamento de Comissões" },
    cash: { en: "Cash", pt: "Dinheiro" },
    credit: { en: "Credit", pt: "Crédito" },
    withholding: { en: "Withheld", pt: "Retido" },
    net: { en: "Paid Out", pt: "Pago" },
    document: { en: "Referrer's Document", pt: "Documento de Quem Recomenda" },
    documentNumber: { en: "Document Number", pt: "Número do Documento" },
    documentHint: {
      en: "The invoice-receipt they issued (ato isolado or recibo verde).",
      pt: "A fatura-recibo que emitiram (ato isolado ou recibo verde).",
    },
    documentFile: { en: "Document File", pt: "Ficheiro do Documento" },
    documentMissing: { en: "No Document Yet", pt: "Ainda sem Documento" },
    documentSet: { en: "Set Document", pt: "Definir Documento" },
    documentSaved: { en: "Document saved.", pt: "Documento guardado." },
    documentUploaded: { en: "File ready.", pt: "Ficheiro pronto." },
    documentOpen: { en: "Open Document", pt: "Abrir Documento" },
    pay: { en: "Mark Paid", pt: "Marcar como Pago" },
    paidText: { en: "Payout marked paid.", pt: "Pagamento marcado como pago." },
    delete: { en: "Delete Payout", pt: "Eliminar Pagamento" },
    deleted: { en: "Payout deleted.", pt: "Pagamento eliminado." },
    noPayouts: { en: "No Payouts", pt: "Sem Pagamentos" },
    noPayoutsText: { en: "Payouts show here once made.", pt: "Os pagamentos aparecem aqui depois de criados." },
  },
  own: {
    title: { en: "Your Referrals", pt: "As Suas Recomendações" },
    text: {
      en: "Share your code with friends. When a friend uses it and their work is paid, you earn a commission.",
      pt: "Partilhe o seu código com amigos. Quando um amigo o usa e o seu trabalho é pago, ganha uma comissão.",
    },
    code: { en: "Your Code", pt: "O Seu Código" },
    link: { en: "Your Link", pt: "A Sua Ligação" },
    gives: { en: "It Gives", pt: "Oferece" },
    earns: { en: "You Earn", pt: "Ganha" },
    pending: { en: "Not Yet Earned", pt: "Ainda Não Ganho" },
    earned: { en: "Earned", pt: "Ganho" },
    inPayout: { en: "Being Paid", pt: "A Ser Pago" },
    paid: { en: "Paid", pt: "Pago" },
    withheld: { en: "Tax Withheld", pt: "Imposto Retido" },
    noCode: { en: "No Referral Code Yet", pt: "Ainda sem Código de Recomendação" },
    noCodeText: {
      en: "Ask for a code to recommend us: your friends get a discount, and you earn on their work.",
      pt: "Peça um código para nos recomendar: os seus amigos têm desconto, e ganha com o trabalho deles.",
    },
    ask: { en: "Ask for a Code", pt: "Pedir um Código" },
    asked: { en: "Asked. We'll be in touch.", pt: "Pedido feito. Entraremos em contacto." },
  },
  date: {
    chooseDate: { en: "Choose a Date", pt: "Escolher uma Data" },
    previousMonth: { en: "Previous Month", pt: "Mês Anterior" },
    nextMonth: { en: "Next Month", pt: "Mês Seguinte" },
  },
  refusal: {
    "referral-code-missing": { en: "There is no such code.", pt: "Esse código não existe." },
    "commission-missing": { en: "That commission no longer exists.", pt: "Essa comissão já não existe." },
    "commission-payout-missing": { en: "That payout no longer exists.", pt: "Esse pagamento já não existe." },
    "code-invalid": { en: "Use 4 to 20 letters and digits.", pt: "Use de 4 a 20 letras e algarismos." },
    "code-taken": { en: "Another code is the same.", pt: "Outro código é igual." },
    "ways-invalid": { en: "Choose at least one way.", pt: "Escolha pelo menos uma forma." },
    "value-invalid": {
      en: "Type a percentage from 0% to 100%, or an amount of zero or more.",
      pt: "Escreva uma percentagem de 0% a 100%, ou um valor de zero ou mais.",
    },
    "amount-invalid": { en: "Type an amount of zero or more.", pt: "Escreva um valor de zero ou mais." },
    "date-invalid": { en: "Choose a real day.", pt: "Escolha um dia válido." },
    "use-limit-invalid": { en: "Type a whole number above zero.", pt: "Escreva um número inteiro acima de zero." },
    "reason-invalid": { en: "Say why, in up to 2,000 characters.", pt: "Diga porquê, em até 2000 caracteres." },
    "document-number-invalid": {
      en: "Type the document's number, in up to 100 characters.",
      pt: "Escreva o número do documento, em até 100 caracteres.",
    },
    "referral-code-disabled": { en: "This code can't be used now.", pt: "Este código não pode ser usado agora." },
    "referral-code-expired": { en: "This code has expired.", pt: "Este código expirou." },
    "referral-code-used-up": {
      en: "This code has been used as often as it may.",
      pt: "Este código já foi usado as vezes que podia.",
    },
    "referral-code-own": { en: "You can't use your own code.", pt: "Não pode usar o seu próprio código." },
    "referral-code-way-refused": { en: "This code can't be typed.", pt: "Este código não pode ser escrito." },
    "commission-earned": { en: "That commission is earned already.", pt: "Essa comissão já foi ganha." },
    "commission-canceled": { en: "That commission is canceled.", pt: "Essa comissão está cancelada." },
    "commission-in-payout": {
      en: "That commission is in a payout: delete the payout first.",
      pt: "Essa comissão está num pagamento: elimine o pagamento primeiro.",
    },
    "commission-not-earned": { en: "That commission isn't earned yet.", pt: "Essa comissão ainda não foi ganha." },
    "commission-other-referrer": {
      en: "Those commissions are of different referrers.",
      pt: "Essas comissões são de pessoas diferentes.",
    },
    "commissions-invalid": { en: "Choose the commissions to pay.", pt: "Escolha as comissões a pagar." },
    "payout-kind-refused": { en: "Payouts aren't made that way.", pt: "Os pagamentos não são feitos assim." },
    "payout-paid": { en: "That payout is paid already.", pt: "Esse pagamento já foi pago." },
    "payout-document-missing": {
      en: "Set the referrer's document first.",
      pt: "Defina primeiro o documento de quem recomenda.",
    },
  } satisfies Record<ReferralRefusalReason, ReferralText>,
} as const;

/** The language tags the screens format with (money, days, percentages). */
export const REFERRAL_LOCALE_TAGS: Record<ReferralLocale, string> = { en: "en-GB", pt: "pt-PT" };

/**
 * A text in a language, its `{placeholders}` filled.
 *
 * @example
 * say(REFERRAL_WORDS.code.off, "en", { value: "5%" }); // "5% Off"
 */
export function say(text: ReferralText, locale: ReferralLocale, values: Record<string, string> = {}): string {
  return text[locale].replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}

/**
 * The words of a refusal's reason (a referral function's, or the application's own when it passes `words`), or the
 * reason itself when there are none.
 *
 * @example
 * explainReferralRefusal({ reason: "referral-code-way-refused" }, "en"); // "This code can't be typed."
 */
export function explainReferralRefusal(
  refusal: ScreenRefusal,
  locale: ReferralLocale,
  words: Readonly<Record<string, ReferralText>> = {},
): string {
  const text = words[refusal.reason] ?? (REFERRAL_WORDS.refusal as Record<string, ReferralText>)[refusal.reason];
  return text ? text[locale] : refusal.reason;
}

/**
 * A value in words: a percentage ("5%", "12,5%") or an amount ("25,00 €").
 *
 * @example
 * formatReferralValue({ basisPoints: 1250 }, "pt"); // "12,5%"
 */
export function formatReferralValue(value: ReferralValue, locale: ReferralLocale): string {
  if (isPercentage(value)) {
    return new Intl.NumberFormat(REFERRAL_LOCALE_TAGS[locale], { style: "percent", maximumFractionDigits: 2 }).format(
      value.basisPoints / 10_000,
    );
  }
  return formatMoney(value.amount, REFERRAL_LOCALE_TAGS[locale]);
}

/**
 * What a code gives the client, in words ("5% Off", "No Discount").
 *
 * @example
 * discountWords({ amount: createMoney(2500, "EUR") }, "en"); // "€25.00 Off"
 */
export function discountWords(discount: ReferralValue, locale: ReferralLocale): string {
  const zero = isPercentage(discount) ? discount.basisPoints === 0 : discount.amount.amount === 0;
  return zero
    ? say(REFERRAL_WORDS.code.nothingOff, locale)
    : say(REFERRAL_WORDS.code.off, locale, { value: formatReferralValue(discount, locale) });
}

/**
 * What a code earns its referrer, in words ("Earns 5%", "Earns Nothing").
 *
 * @example
 * earningWords({ basisPoints: 500 }, "pt"); // "Ganha 5%"
 */
export function earningWords(earning: ReferralValue, locale: ReferralLocale): string {
  const zero = isPercentage(earning) ? earning.basisPoints === 0 : earning.amount.amount === 0;
  return zero
    ? say(REFERRAL_WORDS.code.earnsNothing, locale)
    : say(REFERRAL_WORDS.code.earns, locale, { value: formatReferralValue(earning, locale) });
}

/**
 * A way's words.
 *
 * @example
 * wayWords("coupon", "en"); // "Typed as a Coupon"
 */
export function wayWords(way: ReferralWay, locale: ReferralLocale): string {
  return REFERRAL_WORDS.way[way][locale];
}

/**
 * A code state's, a commission state's or a payout state's words.
 *
 * @example
 * stateWords("commission", "in-payout", "en"); // "Being Paid"
 */
export function stateWords(
  thing: "code" | "commission" | "payout",
  state: ReferralCodeState | CommissionState | CommissionPayoutState,
  locale: ReferralLocale,
): string {
  const group = {
    code: REFERRAL_WORDS.codeState,
    commission: REFERRAL_WORDS.commissionState,
    payout: REFERRAL_WORDS.payoutState,
  }[thing] as Record<string, ReferralText>;
  return group[state]![locale];
}

/**
 * A day (`yyyy-mm-dd`) in words.
 *
 * @example
 * formatDay("2027-12-31", "en"); // "31 Dec 2027"
 */
export function formatDay(day: string, locale: ReferralLocale): string {
  return new Intl.DateTimeFormat(REFERRAL_LOCALE_TAGS[locale], { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

/**
 * A date field's words.
 *
 * @example
 * <DateField words={dateFieldWords("pt")} … />
 */
export function dateFieldWords(locale: ReferralLocale): DateFieldWords {
  return {
    chooseDate: say(REFERRAL_WORDS.date.chooseDate, locale),
    previousMonth: say(REFERRAL_WORDS.date.previousMonth, locale),
    nextMonth: say(REFERRAL_WORDS.date.nextMonth, locale),
  };
}

/**
 * A number field's words.
 *
 * @example
 * <NumberField words={numberFieldWords("en")} … />
 */
export function numberFieldWords(locale: ReferralLocale): NumberFieldWords {
  return {
    decrease: say(REFERRAL_WORDS.common.decrease, locale),
    increase: say(REFERRAL_WORDS.common.increase, locale),
  };
}
