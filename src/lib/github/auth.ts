import jwt from "jsonwebtoken";
import { GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY } from "./app";

/**
 * Generates a JSON Web Token (JWT) to authenticate as the GitHub App.
 * This is used to fetch installation tokens.
 */
export function generateAppJWT(): string {
  if (!GITHUB_APP_PRIVATE_KEY) {
    throw new Error("GITHUB_APP_PRIVATE_KEY is not defined");
  }

  const now = Math.floor(Date.now() / 1000);
  
  return jwt.sign(
    {
      iat: now - 60, // Issued at time, 60 seconds in the past to allow for clock drift
      exp: now + 10 * 60, // JWT expiration time (10 minute maximum)
      iss: GITHUB_APP_ID, // GitHub App ID
    },
    GITHUB_APP_PRIVATE_KEY,
    { algorithm: "RS256" }
  );
}
