/**
 * Convert a full name into uppercase initials.
 * e.g. "Hom Nath Tiwari" -> "HNT", "Urbara singh bhandari" -> "USB"
 */
export function getInitials(name: string): string {
    const full = name.trim();
    if (!full) return "";
    return full
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .toUpperCase();
}
