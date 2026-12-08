import jwt from "jsonwebtoken";

/**
 * Short-lived tokens for the chatbot server (NEXT_PUBLIC_CHATBOT_URL, the Python service).
 *
 * The chatbot is a separate backend that the browser calls directly. It cannot read the
 * NextAuth cookie, so GET /api/chat/token turns the session into this signed token, and the
 * chatbot trusts only these claims to decide who the user is (whose orders it may show, and
 * whether seller tools are available). Sign with the same CHAT_JWT_SECRET the chatbot has.
 */
export const CHAT_TOKEN_TTL_SECONDS = 10 * 60;

export type ChatRole = "guest" | "customer" | "seller" | "admin" | "delivery" | "support";

export type ChatTokenClaims = {
  sub: string; // User _id, or "guest_<random>" for visitors who are not signed in
  role: ChatRole;
  seller_id?: string; // SellerProfile _id, required for sellers
};

export function isChatTokenConfigured(): boolean {
  return Boolean(process.env.CHAT_JWT_SECRET);
}

export function mintChatToken(claims: ChatTokenClaims): string {
  const secret = process.env.CHAT_JWT_SECRET;
  if (!secret) throw new Error("CHAT_JWT_SECRET is not set");
  if (claims.role === "seller" && !claims.seller_id) {
    throw new Error("Seller tokens need a seller_id");
  }
  return jwt.sign(claims, secret, {
    algorithm: "HS256",
    expiresIn: CHAT_TOKEN_TTL_SECONDS,
    issuer: process.env.CHAT_JWT_ISSUER || "deligo",
    audience: process.env.CHAT_JWT_AUDIENCE || "deligo-chatbot",
  });
}
