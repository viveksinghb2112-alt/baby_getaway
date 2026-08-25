import { cookies } from "next/headers";
import { getUserByEmail, getUserById } from "@/lib/repo";
import { seedIfEmpty } from "@/lib/seed";
import type { User } from "@/lib/types";

const COOKIE = "ecosystem_session";

export async function currentUser(): Promise<User | null> {
  seedIfEmpty();
  const store = await cookies();
  const userId = store.get(COOKIE)?.value;
  if (!userId) return null;
  return getUserById(userId) ?? null;
}

export async function login(email: string, password: string): Promise<User | null> {
  seedIfEmpty();
  const user = getUserByEmail(email);
  if (!user || user.password !== password) return null;
  const store = await cookies();
  store.set(COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export async function logout() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}
