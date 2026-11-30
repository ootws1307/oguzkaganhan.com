import { NextResponse } from "next/server";
import { getAuth } from "@/lib/better-auth";

export async function POST(request: Request) {
  await getAuth().api.signOut({ headers: request.headers });
  const response = NextResponse.redirect(new URL("/login", request.url), { status: 303 });
  return response;
}
