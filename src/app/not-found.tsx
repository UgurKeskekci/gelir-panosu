import Link from "next/link";

import { Container } from "@/components/layout/container";

export default function NotFound() {
  return (
    <Container className="flex min-h-dvh flex-col items-start justify-center gap-4">
      <p className="text-sm opacity-60">404</p>
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <Link href="/" className="underline underline-offset-4">
        Back to home
      </Link>
    </Container>
  );
}
