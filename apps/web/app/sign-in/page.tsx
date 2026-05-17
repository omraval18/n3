import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/get-session";
import { redirect } from "next/navigation";

export default async function SignInPage() {
  const session = await getSession();

  if (session) {
    redirect("/dashboard");
  }

  return <AuthForm mode="sign-in" />;
}
