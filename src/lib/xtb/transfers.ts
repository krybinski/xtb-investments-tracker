// Money moved between the main account and IKE/IKZE. XTB names such operations after the retirement account:
// "IKE deposit", "IKZE deposit" and, when the account is closed or partly paid out, "IKZE return full" / "… partial".

import type { RetirementAccount } from "@/lib/domain";

export interface AccountTransfer {
  /** The retirement account the money goes to or comes from. */
  product: RetirementAccount;
  isReturn: boolean;
  /** A full return closes the account. */
  isFull: boolean;
}

/** The same pattern as a Postgres regular expression, for returns only. */
export const RETURN_PATTERN = "^ikz?e return( (full|partial))?$";
/** The same pattern as a Postgres regular expression, for every transfer. */
export const TRANSFER_PATTERN = "^ikz?e (deposit|return( (full|partial))?)$";

export function parseTransfer(rawType: string): AccountTransfer | null {
  const match = /^(ikz?e) (deposit|return(?: (full|partial))?)$/i.exec(rawType.trim());
  if (!match) return null;
  return {
    product: match[1].toUpperCase() as RetirementAccount,
    isReturn: match[2].toLowerCase() !== "deposit",
    isFull: match[3]?.toLowerCase() === "full",
  };
}
