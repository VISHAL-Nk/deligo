import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth-options";
import { dbConnect } from "@/lib/db";
import SellerProfile from "@/models/SellerProfiles.models";
import { serviceUrl } from "@/lib/serviceAuth";
import {
  DEMAND_TOKEN_TTL_SECONDS,
  isDemandTokenConfigured,
  mintDemandToken,
} from "@/lib/demandToken";

const DEMAND_SERVER_URL = serviceUrl(process.env.DEMAND_SERVER_URL, "http://localhost:8004");

/**
 * GET /api/demand/mcp-token
 *
 * Returns a 15-minute token that lets an MCP client (the chatbot, the seller
 * assistant, or the MCP Inspector) call the demand service's tools as the
 * signed-in seller. Sellers are pinned to their own SellerProfile; admins see all.
 */
export async function GET() {
  const session = (await getServerSession(authOptions as never)) as Session | null;
  if (!session || (session.user.role !== "seller" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isDemandTokenConfigured() || !DEMAND_SERVER_URL) {
    return NextResponse.json({ error: "Demand MCP is not configured" }, { status: 503 });
  }

  let sellerId: string | undefined;
  if (session.user.role === "seller") {
    await dbConnect();
    const sellerProfile = await SellerProfile.findOne({ userId: session.user.id }).select("_id").lean();
    if (!sellerProfile) {
      return NextResponse.json({ error: "Seller profile not found" }, { status: 404 });
    }
    sellerId = String((sellerProfile as { _id: unknown })._id);
  }

  const token = mintDemandToken({
    sub: session.user.id,
    role: session.user.role as "seller" | "admin",
    seller_id: sellerId,
  });

  return NextResponse.json(
    {
      token,
      token_type: "Bearer",
      expires_in: DEMAND_TOKEN_TTL_SECONDS,
      mcp_url: `${DEMAND_SERVER_URL}/mcp`,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
