"use server";

import { createSession, deleteSession } from "@/lib/session";
import { redirect } from "next/navigation";

export async function createSessionAction(
  clientState: any,
  fhirUser: any,
  redirectTo: string = "/"
) {
  await createSession(clientState, fhirUser);
  redirect(redirectTo);
}

export async function logoutAction() {
  await deleteSession();
  redirect("/launch");
}
