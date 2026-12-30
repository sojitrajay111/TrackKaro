/** UPI helpers, same rules as the app (`TrackKaro/src/lib/upi.ts`) and the backend's UpdateProfileDto. */
const UPI_ID = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9]+$/;

export const isValidUpiId = (id: string) => UPI_ID.test(id.trim());

/** `upi://pay` link that opens the person's UPI app with the payee and amount filled in. */
export function buildUpiPayLink(p: { upiId: string; payeeName: string; amount: number; note?: string }): string {
  const params = [
    // UPI apps expect a plain "@" in the payee address.
    `pa=${encodeURIComponent(p.upiId.trim()).replace("%40", "@")}`,
    `pn=${encodeURIComponent(p.payeeName.trim())}`,
    `am=${p.amount.toFixed(2)}`,
    "cu=INR",
  ];
  // Some UPI apps reject long or symbol-heavy notes.
  const note = p.note?.replace(/[^\p{L}\p{M}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 50);
  if (note) params.push(`tn=${encodeURIComponent(note)}`);
  return `upi://pay?${params.join("&")}`;
}

const keyFor = (userId: string) => `tk.upi-ids:${userId}`;

function readAll(userId: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(keyFor(userId)) || "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

/**
 * The UPI ID last typed for one person, kept in this browser and per account, never shared.
 * `payeeKey` must identify one person: `member:<group member id>` or `khata:<name>`.
 */
export const readSavedUpiId = (userId: string, payeeKey: string) => readAll(userId)[payeeKey] ?? "";

export function saveUpiId(userId: string, payeeKey: string, upiId: string) {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify({ ...readAll(userId), [payeeKey]: upiId }));
  } catch {
    // storage blocked: it just won't be remembered
  }
}
