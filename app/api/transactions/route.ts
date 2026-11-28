import { NextResponse } from "next/server";
import { z } from "zod";
import { listTransactionsForUser, requireUser, UnauthenticatedError } from "@/lib/dal";
import { apiError, authenticationRequiredResponse } from "@/lib/http";
import { CATEGORIES } from "@/lib/finance";

export const runtime = "nodejs";

const filtersSchema = z.object({
  period: z.enum(["this", "last", "all"]).default("all"),
  type: z.enum(["all", "INCOME", "EXPENSE"]).default("all"),
  category: z.enum(["all", ...CATEGORIES]).default("all"),
  query: z.string().max(120).default(""),
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const filters = filtersSchema.safeParse({
      period: url.searchParams.get("period") ?? "all",
      type: url.searchParams.get("type") ?? "all",
      category: url.searchParams.get("category") ?? "all",
      query: url.searchParams.get("q") ?? "",
    });
    if (!filters.success) {
      return NextResponse.json({ error: filters.error.issues[0]?.message ?? "Bộ lọc không hợp lệ." }, { status: 400 });
    }

    return NextResponse.json(await listTransactionsForUser(user.id, filters.data));
  } catch (error) {
    if (error instanceof UnauthenticatedError) return authenticationRequiredResponse();
    return apiError(error);
  }
}
