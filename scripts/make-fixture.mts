// Regenerates src/lib/xtb/testing/anonymized.xlsx (made-up data in the xStation export layout).
// Run: pnpm tsx scripts/make-fixture.mts
import { writeFileSync } from "node:fs";
import { buildXtbWorkbook, fixtureSpec } from "../src/lib/xtb/testing/workbook";

writeFileSync("src/lib/xtb/testing/anonymized.xlsx", await buildXtbWorkbook(fixtureSpec()));
console.log("src/lib/xtb/testing/anonymized.xlsx written");
