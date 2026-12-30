import { fmtINR } from "@/lib/form";

/** WhatsApp text about a khata balance. `net` > 0: they owe me, and my UPI ID goes along if I have one. */
export function khataReminderMessage(name: string, net: number, myUpiId?: string): string {
  if (net > 0) {
    const how = myUpiId ? `You can pay me by UPI: ${myUpiId}.` : "Please settle via UPI when free.";
    return `Hi ${name}, gentle reminder that a balance of ${fmtINR(net)} is pending for your account on TrackKaro Khata. ${how} Thank you!`;
  }
  if (net < 0) {
    return `Hi ${name}, checking in regarding the pending balance of ${fmtINR(net)} I owe you on TrackKaro Khata. Please share your UPI ID so I can settle up!`;
  }
  return `Hi ${name}, our account on TrackKaro Khata is fully settled up! Thank you.`;
}
