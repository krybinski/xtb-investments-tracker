import { connection } from "next/server";
import { AccountSwitcher } from "@/components/dashboard/account-switcher";
import { getPortfolio } from "@/lib/portfolio/get-portfolio";

/** Loads the accounts for the header's selector. Rendered at request time, like the pages that read the database. */
export async function HeaderAccountSwitcher() {
  // Opt out of the static shell BEFORE getPortfolio(), so the database query does not run during `next build`.
  await connection();
  const portfolio = await getPortfolio();
  // The main (pass-through) account has no investments of its own, so it is not on the list.
  const accounts = portfolio.accounts.filter((a) =>
    portfolio.cycles.some((c) => c.accountId === a.id),
  );
  if (accounts.length === 0) return null;
  return <AccountSwitcher accounts={accounts} />;
}
