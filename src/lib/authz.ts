import "server-only";
import { auth } from "@clerk/nextjs/server";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export class AuthorizationError extends Error {
  constructor(public readonly status: 401 | 403, message: string) {
    super(message);
  }
}

export async function requireUser() {
  const { userId } = await auth();
  if (!userId) throw new AuthorizationError(401, "UNAUTHORIZED");
  const user = await prisma.user.findUnique({
    where: { clerkId: userId }, select: { id: true, role: true },
  });
  if (!user) throw new AuthorizationError(403, "USER_NOT_FOUND");
  return user;
}

export async function requireRole(...roles: UserRole[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw new AuthorizationError(403, "FORBIDDEN");
  return user;
}

export function dashboardForRole(role: UserRole) {
  switch (role) {
    case "ADMIN": return "/dashboard/admin";
    case "DOCTOR": return "/dashboard/doctor";
    case "PATIENT": return "/dashboard";
  }
}

export async function requirePageRole(...roles: UserRole[]) {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof AuthorizationError) redirect("/");
    throw error;
  }
  if (!roles.includes(user.role)) redirect(dashboardForRole(user.role));
  return user;
}

export async function authorizeApi(...roles: UserRole[]) {
  try {
    await requireRole(...roles);
    return null;
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
