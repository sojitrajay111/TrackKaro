/** Friend split maths, the same as the app's `TrackKaro/src/lib/friend-split.ts`. */
export type FriendShare = { personName: string; amount: number };

/**
 * Equal split between me and my friends, in paise. Friends pay a rounded-down share and I keep
 * whatever paise are left, so the shares always add up to the bill.
 */
export function equalFriendShares(
  total: number,
  names: string[],
): { friends: FriendShare[]; myShare: number } {
  const totalPaise = Math.round(total * 100);
  const each = Math.floor(totalPaise / (names.length + 1));
  return {
    friends: names.map((personName) => ({ personName, amount: each / 100 })),
    myShare: (totalPaise - each * names.length) / 100,
  };
}

/** Exact amounts typed per friend; my share is the rest (negative when they add up to too much). */
export function exactFriendShares(
  total: number,
  names: string[],
  typed: Record<string, string>,
): { friends: FriendShare[]; myShare: number } {
  const friends = names.map((personName) => ({
    personName,
    amount: Math.round((parseFloat(typed[personName] ?? '') || 0) * 100) / 100,
  }));
  const used = friends.reduce((sum, f) => sum + Math.round(f.amount * 100), 0);
  return { friends, myShare: (Math.round(total * 100) - used) / 100 };
}
