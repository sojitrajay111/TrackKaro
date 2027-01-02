import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthGuard } from "@/components/dashboard/auth-guard";

export const metadata: Metadata = { title: "Admin · TrackKaro", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AuthGuard>{children}</AuthGuard>;
}
