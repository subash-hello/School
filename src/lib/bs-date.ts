import NepaliDate from "nepali-date-converter";

export const BS_MONTHS = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
] as const;

export interface BsDateResult {
  year: number;
  month: number; // 1-12
  day: number; // 1-32
  monthName: string;
  formatted: string; // YYYY-MM-DD
  fullFormatted: string; // e.g. 12 Poush 2083
}

export interface AdDateResult {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  formatted: string; // YYYY-MM-DD
  date: Date;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Parse a YYYY-MM-DD string or Date object safely into local calendar Y/M/D
 * without timezone drift across UTC+05:45 (Nepal Standard Time).
 */
function parseAdYmd(input: Date | string): { year: number; month: number; day: number } {
  if (typeof input === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(input.trim());
    if (match) {
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
      };
    }
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid AD date string: ${input}`);
    }
    return {
      year: parsed.getFullYear(),
      month: parsed.getMonth() + 1,
      day: parsed.getDate(),
    };
  }
  return {
    year: input.getFullYear(),
    month: input.getMonth() + 1,
    day: input.getDate(),
  };
}

/**
 * Convert Gregorian (AD) date to Nepal Bikram Sambat (BS) date.
 */
export function adToBs(input: Date | string): BsDateResult {
  const { year, month, day } = parseAdYmd(input);
  // Construct Date at noon local time to completely prevent DST/UTC day boundary shift
  const safeDate = new Date(year, month - 1, day, 12, 0, 0);
  const nd = new NepaliDate(safeDate);
  const bsYear = nd.getYear();
  const bsMonth = nd.getMonth() + 1; // library returns 0-indexed month
  const bsDay = nd.getDate();
  const monthName = BS_MONTHS[bsMonth - 1] ?? "";

  return {
    year: bsYear,
    month: bsMonth,
    day: bsDay,
    monthName,
    formatted: `${bsYear}-${pad2(bsMonth)}-${pad2(bsDay)}`,
    fullFormatted: `${bsDay} ${monthName} ${bsYear}`,
  };
}

/**
 * Convert Nepal Bikram Sambat (BS) date to Gregorian (AD) date.
 * @param bsYear e.g. 2083
 * @param bsMonth 1-12 (1 = Baisakh, 12 = Chaitra)
 * @param bsDay 1-32
 */
export function bsToAd(bsYear: number, bsMonth: number, bsDay: number): AdDateResult {
  if (bsMonth < 1 || bsMonth > 12) {
    throw new Error(`Invalid BS month: ${bsMonth}`);
  }
  if (bsDay < 1 || bsDay > 32) {
    throw new Error(`Invalid BS day: ${bsDay}`);
  }
  const nd = new NepaliDate(bsYear, bsMonth - 1, bsDay);
  const adDate = nd.toJsDate();
  const year = adDate.getFullYear();
  const month = adDate.getMonth() + 1;
  const day = adDate.getDate();

  return {
    year,
    month,
    day,
    formatted: `${year}-${pad2(month)}-${pad2(day)}`,
    date: new Date(year, month - 1, day, 12, 0, 0),
  };
}

/**
 * Get current date in Asia/Kathmandu (Nepal Time, UTC+05:45) in both AD and BS.
 */
export function getNepalToday(): { ad: string; bs: BsDateResult } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const ad = formatter.format(new Date()); // YYYY-MM-DD in Kathmandu TZ
  return { ad, bs: adToBs(ad) };
}

/**
 * Format an AD date string/Date as dual BS / AD display string.
 */
export function formatDualDate(input: Date | string | null | undefined): string {
  if (!input) return "—";
  try {
    const { year, month, day } = parseAdYmd(input);
    const adStr = `${year}-${pad2(month)}-${pad2(day)}`;
    const bs = adToBs(adStr);
    return `${bs.formatted} BS (${adStr} AD)`;
  } catch {
    return String(input);
  }
}

/**
 * Format amount in NPR (Rs.) using Nepali / South Asian comma grouping (e.g. Rs. 1,25,000.00).
 */
export function formatNpr(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "Rs. 0.00";
  const isNegative = num < 0;
  const abs = Math.abs(num);
  const [intPart, decPart] = abs.toFixed(2).split(".");
  let formattedInt = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    formattedInt = `${rest},${lastThree}`;
  }
  return `${isNegative ? "-" : ""}Rs. ${formattedInt}.${decPart}`;
}
