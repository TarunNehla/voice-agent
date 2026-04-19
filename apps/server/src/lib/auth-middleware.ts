import type { Context, MiddlewareHandler } from "hono";
import { auth } from "./auth";

export type AuthState = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

export type AuthVariables = {
  user: AuthState["user"];
  session: AuthState["session"];
};

export async function getAuthState(headers: Headers): Promise<AuthState | null> {
  return auth.api.getSession({ headers });
}

export const requireAuth: MiddlewareHandler<{ Variables: AuthVariables }> = async (c, next) => {
  const authState = await getAuthState(c.req.raw.headers);

  if (!authState) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  c.set("user", authState.user);
  c.set("session", authState.session);
  await next();
};

export function getUser(c: Context<{ Variables: AuthVariables }>) {
  return c.get("user");
}
