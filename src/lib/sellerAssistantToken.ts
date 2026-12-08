import jwt from "jsonwebtoken";

/**
 * Short-lived tokens for the seller assistant service (NEXT_PUBLIC_SELLER_ASSISTANT_URL, the
 * Python service on port 8006).
 *
 * The browser calls that service directly and it cannot read the NextAuth cookie, so
 * GET /api/seller-assistant/token turns the session into this signed token. The service trusts
 * only these claims to decide which seller is calling. It uses its own secret and audience, so a
 * chat token can't be used here and the other way round.
 */
export const SELLER_ASSISTANT_TOKEN_TTL_SECONDS = 10 * 60;

export type SellerAssistantClaims =
  | { sub: string; role: "seller"; seller_id: string }
  | { sub: string; role: "admin" };

export function isSellerAssistantConfigured(): boolean {
  return Boolean(process.env.SELLER_ASSISTANT_JWT_SECRET);
}

export function mintSellerAssistantToken(claims: SellerAssistantClaims): string {
  const secret = process.env.SELLER_ASSISTANT_JWT_SECRET;
  if (!secret) throw new Error("SELLER_ASSISTANT_JWT_SECRET is not set");
  return jwt.sign(claims, secret, {
    algorithm: "HS256",
    expiresIn: SELLER_ASSISTANT_TOKEN_TTL_SECONDS,
    issuer: process.env.SELLER_ASSISTANT_JWT_ISSUER || "deligo",
    audience: process.env.SELLER_ASSISTANT_JWT_AUDIENCE || "deligo-seller-assistant",
  });
}
