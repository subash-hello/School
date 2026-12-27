import assert from "node:assert/strict";
import { adToBs, bsToAd, formatNpr } from "./bs-date.ts";

// Verified reference dates from official Nepal Patro (Bikram Sambat calendar)
const KNOWN_DATES: Array<{ ad: string; bs: string; label: string }> = [
  { ad: "2024-04-13", bs: "2081-01-01", label: "Nepali New Year 2081 Baisakh 1" },
  { ad: "2025-04-14", bs: "2082-01-01", label: "Nepali New Year 2082 Baisakh 1" },
  { ad: "2026-04-14", bs: "2083-01-01", label: "Nepali New Year 2083 Baisakh 1" },
  { ad: "2027-04-14", bs: "2084-01-01", label: "Nepali New Year 2084 Baisakh 1" },
  { ad: "2025-09-19", bs: "2082-06-03", label: "Constitution Day 2082 Ashwin 3" },
  { ad: "2026-02-19", bs: "2082-11-07", label: "Democracy Day 2082 Falgun 7" },
  { ad: "2026-12-27", bs: "2083-09-12", label: "Current reference date Poush 12, 2083" },
];

for (const tc of KNOWN_DATES) {
  const actualBs = adToBs(tc.ad);
  assert.equal(
    actualBs.formatted,
    tc.bs,
    `AD->BS mismatch for ${tc.label}: expected ${tc.bs}, got ${actualBs.formatted}`
  );

  const [y, m, d] = tc.bs.split("-").map(Number);
  const actualAd = bsToAd(y, m, d);
  assert.equal(
    actualAd.formatted,
    tc.ad,
    `BS->AD mismatch for ${tc.label}: expected ${tc.ad}, got ${actualAd.formatted}`
  );
  console.log(`PASS: ${tc.label} -> ${tc.ad} AD <-> ${tc.bs} BS (${actualBs.fullFormatted})`);
}

assert.equal(formatNpr(125000), "Rs. 1,25,000.00");
assert.equal(formatNpr(1234567.5), "Rs. 12,34,567.50");
assert.equal(formatNpr(500), "Rs. 500.00");
console.log("PASS: NPR currency formatting");
console.log("All Nepal BS/AD date & currency tests passed!");
