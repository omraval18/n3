import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/get-session";
import { redirect } from "next/navigation";

export default async function SignUpPage() {
  const session = await getSession();

  if (session) {
    redirect("/dashboard");
  }

  return <AuthForm mode="sign-up" />;
}
