import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[620px] w-full max-w-[430px] rounded-[26px] bg-white/[0.06]" />}>
      <LoginForm />
    </Suspense>
  );
}
