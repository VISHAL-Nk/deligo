import jwt from "jsonwebtoken";

/**
 * Short-lived tokens for the demand service's MCP endpoint (`<DEMAND_SERVER_URL>/mcp`).
 *
 * The demand service trusts only the claims in this token to decide whose products
 * a caller may see, so it is minted server-side from the NextAuth session, never
 * from anything the browser sends. Sign with the same DEMAND_JWT_SECRET the demand
 * service has.
 */
export const DEMAND_TOKEN_TTL_SECONDS = 15 * 60;

export type DemandTokenClaims = {
  sub: string; // User _id
  role: "seller" | "admin";
  seller_id?: string; // SellerProfile _id, required for sellers
};

export function isDemandTokenConfigured(): boolean {
  return Boolean(process.env.DEMAND_JWT_SECRET);
}

export function mintDemandToken(claims: DemandTokenClaims): string {
  const secret = process.env.DEMAND_JWT_SECRET;
  if (!secret) throw new Error("DEMAND_JWT_SECRET is not set");
  if (claims.role === "seller" && !claims.seller_id) {
    throw new Error("Seller tokens need a seller_id");
  }
  return jwt.sign(claims, secret, {
    algorithm: "HS256",
    expiresIn: DEMAND_TOKEN_TTL_SECONDS,
    issuer: process.env.DEMAND_JWT_ISSUER || "deligo",
    audience: process.env.DEMAND_JWT_AUDIENCE || "deligo-demand",
  });
}
