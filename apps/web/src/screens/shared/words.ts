import { ApiError } from "@/lib/api/client";
import { refusalSentence } from "@/lib/api/refusals";

export { REFUSAL_WORDS, refusalCode, refusalSentence } from "@/lib/api/refusals";

/**
 * What went wrong, in words a person at the till can act on. The API client's
 * own messages for a dropped connection name the server address and CORS; they
 * never reach the screen. Server messages for a refused action are kept: they
 * say why (a booking clash, a closed shift).
 */

export function errorWords(e: unknown, fallback = "That did not go through. Try again."): string {
  const said = refusalSentence(e);
  if (said) return said;
  if (e instanceof ApiError) {
    if (e.code === "NETWORK_ERROR") return "The connection dropped. Check the network, then try again.";
    if (e.code === "REQUEST_TIMEOUT") return "It took too long to answer. Try again.";
    if (e.isAuthError) return "Your session has ended. Sign in again.";
    if (e.isForbidden) return "This account cannot do that.";
    return e.message || fallback;
  }
  return e instanceof Error && e.message ? e.message : fallback;
}

/**
 * T14 (review round 2): a bill or receipt number as a person says it. The server numbers them
 * "BIL-000002" and "ORD-000027"; the screen shows "2" and "27". The paper keeps the full number.
 */
export function shortNumber(n: string | null | undefined): string {
  return (n ?? "").replace(/^[A-Z]+-0*(?=\d)/, "");
}
