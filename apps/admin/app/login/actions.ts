"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/better-auth";

export async function signInWithGithub() {
  let url: string | undefined;
  try {
    const result = await auth.api.signInSocial({
      body: { provider: "github", callbackURL: "/", errorCallbackURL: "/login" },
      headers: await headers(),
    });
    url = result.url;
  } catch {
    // Handled below.
  }
  if (!url) redirect("/login?error=oauth");
  redirect(url);
}
