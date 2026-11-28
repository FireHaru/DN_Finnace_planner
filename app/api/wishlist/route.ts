import { NextResponse } from "next/server";
import { listWishlistForUser, requireUser, UnauthenticatedError } from "@/lib/dal";
import { apiError, authenticationRequiredResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json(await listWishlistForUser(user.id));
  } catch (error) {
    if (error instanceof UnauthenticatedError) return authenticationRequiredResponse();
    return apiError(error);
  }
}
