"use client";

import { ErrorContent } from "@/components/storefront/error-content";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="flex-1">
      <ErrorContent error={error} reset={reset} />
    </main>
  );
}
