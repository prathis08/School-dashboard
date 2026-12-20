/**
 * Build up to two uppercase initials for a user avatar.
 * Prefers firstName + lastName (e.g. "Tom", "Holland" -> "TH"), then falls
 * back to a full/display name, then the email prefix, then "U".
 */
export const getInitials = ({ firstName, lastName, name, email } = {}) => {
  const first = String(firstName || "").trim();
  const last = String(lastName || "").trim();

  if (first || last) {
    const combined = `${first.charAt(0)}${last.charAt(0)}`
      .toUpperCase()
      .trim();
    if (combined) return combined;
  }

  const fullName = String(name || "").trim();
  if (fullName) {
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
    }
    return parts[0].charAt(0).toUpperCase();
  }

  const emailPrefix = String(email || "").trim();
  if (emailPrefix) {
    return emailPrefix.charAt(0).toUpperCase();
  }

  return "U";
};

export default getInitials;
