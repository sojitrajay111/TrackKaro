import type { BillReminder, CategoryBudget, CategoryName, Deal, Transaction } from "@/store/types";
import { fmtINR } from "@/lib/form";

// Estimates, so whole rupees (same wording as the app).
const inr = (n: number) => fmtINR(Math.round(n));

/** Which spending category a purchase would land in (same mapping as the app). */
function expenseCategoryFor(dealCategory?: string): CategoryName {
  const l = (dealCategory || "").toLowerCase();
  if (l.includes("food") || l.includes("dining") || l.includes("restaurant")) return "Food";
  if (l.includes("travel") || l.includes("flight") || l.includes("hotel")) return "Travel";
  if (l.includes("bill") || l.includes("recharge")) return "Bills";
  if (l.includes("entertainment") || l.includes("movie") || l.includes("ott")) return "Entertainment";
  if (l.includes("grocer") || l.includes("kirana")) return "Groceries";
  if (l.includes("health") || l.includes("medicine")) return "Health";
  return "Shopping";
}

/**
 * "Can I afford this deal?" from the user's real data. Same rules as the app
 * (`TrackKaro/src/lib/deal-affordability.ts`), so both give the same answer.
 */
export function getDealAffordability(deal: Deal, transactions: Transaction[], budgets: CategoryBudget[], reminders: BillReminder[]) {
  const price = deal.finalPrice || deal.currentPrice;
  const cat = expenseCategoryFor(deal.category);
  const now = new Date();
  const monthKey = (back: number) => {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const ym = monthKey(0);
  const today = `${ym}-${String(now.getDate()).padStart(2, "0")}`;
  let spent = 0;
  let income = 0;
  let expense = 0;
  const byMonth = new Map<string, number>();
  for (const t of transactions) {
    if (t.type === "income") income += t.amount;
    else {
      expense += t.amount;
      const month = t.date?.slice(0, 7);
      if (month) byMonth.set(month, (byMonth.get(month) ?? 0) + t.amount);
      if (t.category === cat && t.date?.startsWith(ym)) spent += t.amount;
    }
  }
  const limit = budgets.find((b) => b.category === cat && b.limit > 0)?.limit;
  const left = limit != null ? Math.max(0, limit - spent) : null;
  const balance = income - expense;
  const bills = reminders
    .filter((r) => r.status === "pending" && r.dueDate >= today && r.dueDate.startsWith(ym))
    .reduce((s, r) => s + r.amount, 0);
  // Usual monthly spending: the last 3 calendar months that have any expense.
  const past = [1, 2, 3].map((back) => byMonth.get(monthKey(back)) ?? 0).filter((n) => n > 0);
  const usual = past.length ? past.reduce((a, b) => a + b, 0) / past.length : 0;

  let wait = false;
  let reason: string;
  if (deal.purchaseCheck) {
    wait = deal.purchaseCheck.status === "WAIT";
    reason = deal.purchaseCheck.reason;
  } else if (left != null && price > left) {
    wait = true;
    reason = left > 0 ? `This is more than the ${inr(left)} left in your ${cat} budget this month.` : `Your ${cat} budget for this month is already used up.`;
  } else if (income > 0 && price + bills > balance) {
    wait = true;
    reason = bills > 0 ? `With ${inr(bills)} of bills still due this month, this would take you past your balance.` : "This costs more than your current balance.";
  } else if (left != null) {
    reason = `Fits in your ${cat} budget. ${inr(left - price)} would still be left this month.`;
  } else if (income <= 0) {
    // Without recorded income the balance is unknown, not ₹0, so go by usual spending.
    const pct = usual > 0 ? Math.round((price / usual) * 100) : 0;
    wait = pct > 15;
    reason = usual > 0 ? `That's ${pct}% of what you usually spend in a month. Set a ${cat} budget for a clearer answer.` : `Add your income or a ${cat} budget for a real check.`;
  } else {
    reason = `You have no ${cat} budget set; this is ${Math.round((price / Math.max(balance, 1)) * 100)}% of your balance.`;
  }
  return { cat, spent, limit, left, balance, wait, reason };
}
