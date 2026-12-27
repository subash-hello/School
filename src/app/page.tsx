import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth";

export default async function HomePage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect("/login");
  }
  redirect(ctx.profile.role === "parent" ? "/portal" : "/dashboard");
}
