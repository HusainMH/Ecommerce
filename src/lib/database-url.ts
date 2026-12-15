/**
 * Builds the Postgres connection string from DATABASE_URL, filling in
 * DATABASE_PASSWORD when it is set. Keeping the password on its own line means
 * it can be typed as-is: special characters are encoded here.
 */
export function databaseUrl(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }
  const password = process.env.DATABASE_PASSWORD;
  if (!password) return raw;

  const url = new URL(raw);
  url.password = encodeURIComponent(password);
  return url.toString();
}
