import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { ServerFHIRService } from "./services/fhir-service";

const secretKey = process.env.SESSION_SECRET;
if (!secretKey) {
  throw new Error("SESSION_SECRET is not defined in environment variables");
}

const encodedKey = new TextEncoder().encode(secretKey);

// Define the session payload type
export interface SessionPayload {
  [key: string]: any;
  exp?: number; // JWT expiration time
  iat?: number; // JWT issued at time
  patientId?: string;
  accessToken?: string;
  serverUrl?: string;
  patientData?: any;
  practitionerData?: any;
  lastUpdated?: number;
}

export async function encrypt(payload: any) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(encodedKey);
}

export async function decrypt(
  session: string | undefined = ""
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(session, encodedKey, {
      algorithms: ["HS256"],
    });
    return payload as SessionPayload;
  } catch (error) {
    console.log("Failed to verify session");
    return null;
  }
}

export async function createSession(payload: any) {
  const expires = new Date(Date.now() + 60 * 60 * 1000);
  const session = await encrypt(payload);

  (await cookies()).set("fhir-session", session, {
    expires,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  console.log("session created");
}

export async function getSession(): Promise<SessionPayload | null> {
  const sessionCookie = (await cookies()).get("fhir-session")?.value;
  const session = await decrypt(sessionCookie);

  if (session && session.patientId && !session.patientData) {
    try {
      const fhirService = new ServerFHIRService(session);
      const patientData = await fhirService.getPatient(session.patientId);
      const updatedSession = { ...session, patientData };
      await createSession(updatedSession);
      return updatedSession;
    } catch (error) {
      console.error("Failed to fetch patient data:", error);
    }
  }

  return session;
}

// Helper function to check if session is valid
export async function isValidSession(): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;

  // JWT handles expiration automatically during verification
  // If we reach here, the session is valid
  return true;
}

export async function updateSession(
  updates: Partial<SessionPayload>
): Promise<SessionPayload> {
  const sessionCookie = (await cookies()).get("fhir-session")?.value;
  const currentSession = await decrypt(sessionCookie);
  if (!currentSession) {
    throw new Error("No active session to update");
  }

  const updatedPayload = { ...currentSession, ...updates };
  await createSession(updatedPayload);
  return updatedPayload;
}
