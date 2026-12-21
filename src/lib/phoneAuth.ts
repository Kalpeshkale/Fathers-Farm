/**
 * Mobile-number + PIN login helpers.
 *
 * Farmers log in with their 10-digit mobile number and a 6-digit PIN.
 * Internally this maps to a Supabase Auth email/password account so all
 * existing auth, RLS and sync code keeps working without an SMS provider:
 *   mobile 9876543210  ->  m9876543210@fathersfarm.app
 *   PIN    123456      ->  derived password (never the raw PIN)
 *
 * IMPORTANT: Supabase "Confirm email" must be OFF for this to work,
 * otherwise sign-up waits for an email confirmation that can never
 * arrive at the synthetic address.
 */

/** Keep only digits, drop a leading 91 / 0 country/trunk prefix. */
export function normalizeMobile(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function isValidMobile(input: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeMobile(input));
}

export function isValidPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

export function mobileToAuthEmail(mobile: string): string {
  return `m${normalizeMobile(mobile)}@fathersfarm.app`;
}

/**
 * Derive the Supabase password from mobile + PIN. The prefix means the
 * stored password is never just the 6-digit PIN. Do not change this
 * formula later, or every existing farmer login will break.
 */
export function pinToAuthPassword(mobile: string, pin: string): string {
  return `ff-${normalizeMobile(mobile)}-${pin}`;
}

/** Mobile number to show in the UI for a signed-in session. */
export function sessionMobileLabel(session: {
  user?: { email?: string | null; user_metadata?: Record<string, unknown> };
} | null): string | null {
  const metaPhone = session?.user?.user_metadata?.phone;
  if (typeof metaPhone === 'string' && metaPhone) return metaPhone;
  const email = session?.user?.email ?? '';
  const match = email.match(/^m(\d{10})@fathersfarm\.app$/);
  return match ? match[1] : email || null;
}
