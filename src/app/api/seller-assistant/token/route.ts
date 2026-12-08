import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth-options";
import { dbConnect } from "@/lib/db";
import SellerProfile from "@/models/SellerProfiles.models";
import { serviceUrl } from "@/lib/serviceAuth";
import {
  SELLER_ASSISTANT_TOKEN_TTL_SECONDS,
  type SellerAssistantClaims,
  isSellerAssistantConfigured,
  mintSellerAssistantToken,
} from "@/lib/sellerAssistantToken";

/**
 * GET /api/seller-assistant/token
 *
 * Identity handoff for the seller assistant service: a 10-minute token built from the
 * NextAuth session, for sellers (with their SellerProfile id) and admins only. Listing drafts,
 * price checks and questions all run in that Python service.
 */
export async function GET() {
  const serviceBase = serviceUrl(process.env.NEXT_PUBLIC_SELLER_ASSISTANT_URL, "http://localhost:8006");
  if (!isSellerAssistantConfigured() || !serviceBase) {
    return NextResponse.json({ error: "The seller assistant is not configured" }, { status: 503 });
  }

  const session = (await getServerSession(authOptions as never)) as Session | null;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let claims: SellerAssistantClaims;
  if (session.user.role === "admin") {
    claims = { sub: session.user.id, role: "admin" };
  } else if (session.user.role === "seller") {
    await dbConnect();
    const profile = await SellerProfile.findOne({ userId: session.user.id }).select("_id").lean();
    if (!profile) {
      return NextResponse.json({ error: "Seller profile not found" }, { status: 404 });
    }
    claims = { sub: session.user.id, role: "seller", seller_id: String((profile as { _id: unknown })._id) };
  } else {
    return NextResponse.json({ error: "Sellers only" }, { status: 403 });
  }

  return NextResponse.json(
    {
      token: mintSellerAssistantToken(claims),
      expires_in: SELLER_ASSISTANT_TOKEN_TTL_SECONDS,
      role: claims.role,
      service_url: serviceBase,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
