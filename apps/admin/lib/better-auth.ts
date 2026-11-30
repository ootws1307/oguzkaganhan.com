import { db, schema } from "@repo/db/server";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

/** The only GitHub account that may use the panel (ootws1307). */
export const OWNER_GITHUB_ID = "123778747";

/**
 * Sign-in only, never sign-up. The owner's user and GitHub account rows are
 * created by a migration; GitHub matches them by account id. Any other GitHub
 * account finds no row, and creating one is refused below, so it gets neither
 * a user nor a session.
 */
function createAuth() {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    socialProviders: {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID as string,
        clientSecret: process.env.GITHUB_CLIENT_SECRET as string,
        disableImplicitSignUp: true,
        disableSignUp: true,
      },
    },
    account: {
      // A same-email GitHub account must never attach itself to the owner.
      accountLinking: { enabled: false },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    databaseHooks: {
      user: {
        create: {
          before: async () => {
            throw new APIError("FORBIDDEN", { message: "Sign-ups are closed." });
          },
        },
      },
    },
    onAPIError: { errorURL: "/login" },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
    },
    telemetry: { enabled: false },
    plugins: [nextCookies()],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

/** Built on first use, so `next build` never needs a database. */
export function getAuth() {
  instance ??= createAuth();
  return instance;
}
