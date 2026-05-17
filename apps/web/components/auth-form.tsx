"use client";

import { authClient } from "@repo/auth/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";

type AuthMode = "sign-in" | "sign-up";

type AuthFormProps = {
  mode: AuthMode;
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(formData: FormData) {
    setIsPending(true);
    setError(null);

    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "");

    const result =
      mode === "sign-up"
        ? await authClient.signUp.email({
            email,
            password,
            name
          })
        : await authClient.signIn.email({
            email,
            password
          });

    if (result.error) {
      setError(result.error.message ?? "Authentication failed.");
      setIsPending(false);
      return;
    }

    startTransition(() => {
      router.push("/dashboard");
      router.refresh();
    });
  }

  const isSignUp = mode === "sign-up";

  return (
    <div className="auth-shell">
      <div className="auth-panel">
        <div className="auth-copy">
          <p className="eyebrow">N3 storage</p>
          <h1>{isSignUp ? "Create your workspace" : "Sign in to N3"}</h1>
          <p>
            {isSignUp
              ? "Create an account to manage buckets, API keys, and object uploads."
              : "Use your account to access the storage dashboard and manage API keys."}
          </p>
        </div>

        <form
          className="auth-form"
          action={(formData) => {
            void handleSubmit(formData);
          }}
        >
          {isSignUp ? (
            <label className="field">
              <span>Name</span>
              <input name="name" type="text" placeholder="Ada Lovelace" required />
            </label>
          ) : null}

          <label className="field">
            <span>Email</span>
            <input name="email" type="email" placeholder="ada@example.com" required />
          </label>

          <label className="field">
            <span>Password</span>
            <input name="password" type="password" placeholder="••••••••" required />
          </label>

          {error ? <p className="form-error">{error}</p> : null}

          <button className="primary-button" type="submit" disabled={isPending}>
            {isPending ? "Working..." : isSignUp ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="auth-footer">
          {isSignUp ? "Already have an account?" : "Need an account?"}{" "}
          <Link href={isSignUp ? "/sign-in" : "/sign-up"}>
            {isSignUp ? "Sign in" : "Create one"}
          </Link>
        </p>
      </div>
    </div>
  );
}
