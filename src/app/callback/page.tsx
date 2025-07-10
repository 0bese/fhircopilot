"use client";

import { useEffect } from "react";
import FHIR from "fhirclient";
import { createSessionAction } from "@/app/actions/auth";
import { useRouter } from "next/navigation";

export default function Callback() {
  const router = useRouter();

  useEffect(() => {
    const completeAuth = async () => {
      try {
        const client = await FHIR.oauth2.ready();
        const fhirUser = await client.user.read();
        console.log("client:    ", client);
        console.log("fhirUser:    ", fhirUser);
        // Important: We are passing the serializable `client.state` and `fhirUser`
        // objects to the server action, not the `client` instance itself.

        await createSessionAction(client.state, fhirUser);
      } catch (error) {
        console.error("OAuth2 Ready Error:", error);
        // If there's an error, redirect to a safe page
        router.push("/launch");
      }
    };

    completeAuth();
  }, [router]);

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-center">
        <p className="text-lg font-semibold">Please wait...</p>
        <p className="text-gray-500">
          Finalizing authentication and securely setting up your session.
        </p>
      </div>
    </div>
  );
}
