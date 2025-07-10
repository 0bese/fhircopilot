// lib/sessions.ts
import Client from "fhirclient/lib/Client";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

interface SessionPayload {
  accessToken: string | undefined;
  refreshToken: string | undefined;
  idToken: string | undefined;
  patient: string | undefined;
  encounter: string | undefined;
  fhirUser: string;
  scopes: string[];
  expiresAt: number;
  serverUrl: string;
  clientId: string;
}

// Environment validation
const secretKey = process.env.SESSION_SECRET;
if (!secretKey) {
  throw new Error("SESSION_SECRET environment variable is required");
}

const encodedKey = new TextEncoder().encode(secretKey);

export async function encrypt(client: Client): Promise<string> {
  const tokenData = client.state.tokenResponse;
  return new SignJWT({
    accessToken: tokenData?.access_token,
    refreshToken: tokenData?.refresh_token,
    idToken: tokenData?.id_token,
    patient: tokenData?.patient,
    encounter: tokenData?.encounter,
    fhirUser: client.user.fhirUser,
    scopes: tokenData?.scope?.split(" "),
    expiresAt: Date.now() + `${tokenData?.expires_in ?? 3600}`,
    serverUrl: client.state.serverUrl,
    clientId: client.state.clientId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(encodedKey);
}

export async function decrypt(session: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(session, encodedKey, {
      algorithms: ["HS256"],
    });
    return payload as any;
  } catch (error) {
    console.error("Failed to verify session:", error);
    return null;
  }
}

export async function createSession(client: Client): Promise<void> {
  const session = await encrypt(client);
  const cookieStore = await cookies();

  cookieStore.set("fhir_session", session, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60, // 1 hour
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const session = cookieStore.get("fhir_session")?.value;

  if (!session) {
    return null;
  }

  return await decrypt(session);
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete("fhir_session");
}

export async function isSessionValid(): Promise<boolean> {
  const session = await getSession();

  if (!session) {
    return false;
  }

  // Check if token is expired
  return Date.now() < session.expiresAt;
}

// Helper function to refresh token (you'll need to implement the actual refresh logic)
export async function refreshSession(): Promise<boolean> {
  const session = await getSession();

  if (!session || !session.refreshToken) {
    return false;
  }

  try {
    // TODO: Implement actual token refresh logic here
    // This would involve making a request to your FHIR server's token endpoint
    // with the refresh token to get a new access token

    // For now, return false to indicate refresh failed
    return false;
  } catch (error) {
    console.error("Failed to refresh session:", error);
    return false;
  }
}

// Utility function to get access token for API calls
export async function getAccessToken(): Promise<string | undefined> {
  const session = await getSession();

  if (!session) {
    return undefined;
  }

  // Check if token is expired
  if (Date.now() >= session.expiresAt) {
    // Try to refresh the token
    const refreshed = await refreshSession();
    if (!refreshed) {
      return undefined;
    }

    // Get the refreshed session
    const newSession = await getSession();
    return newSession?.accessToken || undefined;
  }

  return session.accessToken;
}
