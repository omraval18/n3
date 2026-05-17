"use client";

import { authClient } from "@repo/auth/client";
import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";

export function SignOutButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleSignOut() {
    setIsPending(true);

    const result = await authClient.signOut();

    if (result.error) {
      setIsPending(false);
      return;
    }

    startTransition(() => {
      router.push("/sign-in");
      router.refresh();
    });
  }

  return (
    <button className="ghost-button" type="button" onClick={() => void handleSignOut()}>
      {isPending ? "Signing out..." : "Sign out"}
    </button>
  );
}
