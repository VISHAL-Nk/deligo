/**
 * Settings shared by the Next.js API routes that call the Python services
 * (search, recommendation, demand, chatbot, seller assistant).
 */

/**
 * Base URL of a Python service. The localhost default only applies in development,
 * so a production deploy with a missing variable fails over to the Mongo fallbacks
 * instead of quietly calling localhost.
 */
export function serviceUrl(value: string | undefined, devDefault: string): string {
  if (value) return value.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production" ? "" : devDefault;
}

/**
 * Header the reverse proxy in front of the search and recommendation servers checks.
 * Empty when INTERNAL_SERVICE_KEY is unset (local development).
 */
export function internalServiceHeaders(): Record<string, string> {
  const key = process.env.INTERNAL_SERVICE_KEY;
  return key ? { "X-Service-Key": key } : {};
}
