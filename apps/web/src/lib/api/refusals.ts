import { ApiError } from "./client";

/**
 * RF S13: T13's refusals, each as a sentence and the way forward. Read by code, never shown as one.
 * The server's own message is kept where it carries a figure the sentence cannot (OVER_BALANCE).
 */
export const REFUSAL_WORDS: Readonly<Record<string, string>> = {
  DAY_CLOSED: "That business day is closed. Work on today's bills; a manager corrects a closed day.",
  REQUEST_STALE: "This request is out of date: the bill changed since it was asked. Ask again on the bill as it is now.",
  REFERENCE_USED: "That reference already paid another bill. Check the code on the guest's message and type it again.",
  BILL_ALREADY_PAID: "The bill is already paid, so this waiting payment would take it twice. Cancel the waiting one.",
  ALREADY_GIVEN: "This line is already given. Nothing more to do on it.",
  NO_TIP_ON_THIS_BILL: "A tip is taken once the bill is served. Mark it served, then add the tip.",
  REFUNDS_EXIST: "This bill already has a refund. Refund the rest instead of voiding the bill.",
  PAYMENT_NOT_REFUNDABLE: "That payment was already handed back or voided. Choose another payment.",
  TILL_COUNTED: "The till was counted meanwhile. A manager writes a correction now.",
  PAYMENT_PENDING: "A payment is waiting on this bill. Confirm it or change its method first.",
  IDEMPOTENCY_KEY_PAYLOAD_MISMATCH: "This was already sent with other details. Look at the bill before trying again.",
};

/** The refusal's code from the server's answer (`details.code`), or null. */
export function refusalCode(e: unknown): string | null {
  if (!(e instanceof ApiError)) return null;
  const c = (e.details as { code?: unknown } | undefined)?.code;
  return typeof c === "string" ? c : null;
}

/** The sentence for a T13 refusal, or null when the code is not one of them. */
export function refusalSentence(e: unknown): string | null {
  const c = refusalCode(e);
  if (!c) return null;
  if (c === "OVER_BALANCE") {
    const left = /has (\d+) left/.exec(e instanceof ApiError ? e.message : "")?.[1];
    return left ? `That is more than the bill has left: UGX ${Number(left).toLocaleString("en-GB")}. Take that amount or less.` : "That is more than the bill has left to pay. Take less.";
  }
  return REFUSAL_WORDS[c] ?? null;
}
