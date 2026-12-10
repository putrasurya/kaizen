import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { getDb } from "./lib/db";
import { upsertUser } from "./lib/sync-repo";

// Google sign-in with Auth.js. Sessions are signed cookies (JWT), so checking
// one doesn't need the database; the users table is filled in on sign-in.
// Env: AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt", maxAge: 90 * 24 * 60 * 60 },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.provider === "google") {
        token.uid = `google:${account.providerAccountId}`;
        await upsertUser(getDb(), { id: token.uid, email: profile?.email ?? token.email ?? null, name: profile?.name ?? token.name ?? null });
      }
      return token;
    },
    session({ session, token }) {
      if (token.uid) session.user.id = token.uid;
      return session;
    },
  },
});
