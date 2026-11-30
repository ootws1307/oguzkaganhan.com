"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/better-auth";

export async function signInWithGithub() {
  let url: string | undefined;
  const requestHeaders = await headers();
  try {
    const result = await getAuth().api.signInSocial({
      body: { provider: "github", callbackURL: "/", errorCallbackURL: "/login" },
      headers: requestHeaders,
    });
    url = result.url;
  } catch (error) {
    console.error("GitHub sign-in could not start:", error);
  }
  if (!url) redirect("/login?error=oauth");
  redirect(url);
}
