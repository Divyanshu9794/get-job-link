export const ADMIN_EMAILS = ["sdivyanshu352@gmail.com", "getjoblink647@gmail.com"];
export const ADMIN_EMAIL = ADMIN_EMAILS[0];

export function isAdminEmail(email) {
  if (!email) return false;
  return ADMIN_EMAILS.some((ae) => ae.toLowerCase() === email.trim().toLowerCase());
}
