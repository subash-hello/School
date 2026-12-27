import { z } from "zod";

export const PARENT_LOGIN_DOMAIN = "school.local";

/**
 * Normalize a Nepali phone number by stripping spaces, dashes, and optional +977 / 977 prefix.
 */
export function normalizeNepaliPhone(raw: string): string {
  const digits = raw.replace(/[\s\-()+]/g, "");
  if (digits.startsWith("977") && digits.length === 13) {
    return digits.slice(3);
  }
  return digits;
}

/**
 * Check if a string is a valid Nepali mobile number (98/97/96 + 8 digits) or landline (0XX-XXXXXX).
 */
export function isValidNepaliPhone(raw: string): boolean {
  const cleaned = normalizeNepaliPhone(raw);
  const isMobile = /^(98|97|96)\d{8}$/.test(cleaned);
  const isLandline = /^0\d{8,9}$/.test(cleaned);
  return isMobile || isLandline;
}

export function isValidNepaliMobile(raw: string): boolean {
  const cleaned = normalizeNepaliPhone(raw);
  return /^(98|97|96)\d{8}$/.test(cleaned);
}

/**
 * Convert parent/student phone number into internal Supabase Auth email (e.g. 9848000001@school.local).
 * Parents only type their phone number + password on the login form — avoids SMS cost & delivery issues.
 */
export function phoneToInternalEmail(phone: string): string {
  const cleaned = normalizeNepaliPhone(phone);
  if (!isValidNepaliMobile(cleaned)) {
    throw new Error("Enter a valid 10-digit Nepali mobile number (starting with 98, 97, or 96).");
  }
  return `${cleaned}@${PARENT_LOGIN_DOMAIN}`;
}

/**
 * Resolve login identifier:
 * - If it contains '@', treat as staff email.
 * - Otherwise treat as Nepali mobile number and map to <phone>@school.local.
 */
export function resolveLoginIdentifier(identifier: string): {
  email: string;
  isPhoneLogin: boolean;
} {
  const trimmed = identifier.trim();
  if (trimmed.includes("@")) {
    return { email: trimmed.toLowerCase(), isPhoneLogin: false };
  }
  return { email: phoneToInternalEmail(trimmed), isPhoneLogin: true };
}

export const nepaliPhoneSchema = z
  .string()
  .trim()
  .min(7, "Phone number is required")
  .refine(isValidNepaliPhone, "Enter a valid Nepali phone number (e.g. 9848012345 or 081-520000)");

export const nepaliMobileSchema = z
  .string()
  .trim()
  .refine(isValidNepaliMobile, "Enter a valid 10-digit Nepali mobile number (98/97/96XXXXXXXX)");

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin (Principal)",
  admin: "Admin / Office",
  teacher: "Teacher",
  accountant: "Accountant",
  parent: "Parent / Student",
};

export type UserRole = "super_admin" | "admin" | "teacher" | "accountant" | "parent";
