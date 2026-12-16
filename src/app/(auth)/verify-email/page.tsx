import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailClient } from "@/components/auth/verify-email-client";

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false, follow: true },
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; email?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <AuthShell
      title="Verify your email"
      description="Email verification keeps your account and order history secure. Links expire after a short period."
      footer={
        <p>
          Already verified?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <VerifyEmailClient token={token} />
    </AuthShell>
  );
}
