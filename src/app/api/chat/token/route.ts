import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth-options";
import { dbConnect } from "@/lib/db";
import SellerProfile from "@/models/SellerProfiles.models";
import { serviceUrl } from "@/lib/serviceAuth";
import {
  CHAT_TOKEN_TTL_SECONDS,
  type ChatTokenClaims,
  isChatTokenConfigured,
  mintChatToken,
} from "@/lib/chatToken";

const GUEST_COOKIE = "deligo_chat_guest";
const GUEST_ID = /^[a-f0-9-]{36}$/;

/**
 * GET /api/chat/token
 *
 * Identity handoff for the chatbot server: returns a 10-minute token built from the NextAuth
 * session (or a guest token for visitors). This is the only chat code left in Next.js; the
 * chat itself (AI, tools, history, permissions) runs in the Python chatbot server.
 */
export async function GET() {
  const serviceBase = serviceUrl(process.env.NEXT_PUBLIC_CHATBOT_URL, "http://localhost:8005");
  if (!isChatTokenConfigured() || !serviceBase) {
    return NextResponse.json({ error: "Chat is not configured" }, { status: 503 });
  }

  const session = (await getServerSession(authOptions as never)) as Session | null;
  let claims: ChatTokenClaims;
  let newGuestId: string | null = null;

  if (session?.user?.id) {
    const role = session.user.role;
    claims = { sub: session.user.id, role: role === "seller" ? "customer" : role };
    if (role === "seller") {
      await dbConnect();
      const profile = await SellerProfile.findOne({ userId: session.user.id }).select("_id").lean();
      if (profile) {
        claims = { sub: session.user.id, role: "seller", seller_id: String((profile as { _id: unknown })._id) };
      }
    }
  } else {
    const jar = await cookies();
    let guestId = jar.get(GUEST_COOKIE)?.value;
    if (!guestId || !GUEST_ID.test(guestId)) {
      guestId = randomUUID();
      newGuestId = guestId;
    }
    claims = { sub: `guest_${guestId}`, role: "guest" };
  }

  const res = NextResponse.json(
    {
      token: mintChatToken(claims),
      expires_in: CHAT_TOKEN_TTL_SECONDS,
      role: claims.role,
      chatbot_url: serviceBase,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  if (newGuestId) {
    res.cookies.set(GUEST_COOKIE, newGuestId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
    });
  }
  return res;
}
