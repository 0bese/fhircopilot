"use client";
import { Loader2 } from "lucide-react";
// import { useSearchParams } from "next/navigation";
import FHIR from "fhirclient";
import { useEffect } from "react";

export default function Launch() {
  // const searchParams = useSearchParams();
  // const iss = searchParams.get("iss");
  // const launch = searchParams.get("launch");

  useEffect(() => {
    FHIR.oauth2.authorize({
      clientId: "6a5f11bd5b114d9c8c231be375d1911b",
      redirectUri: "http://localhost:3000/callback",
      scope:
        "patient/*.* user/*.* launch launch/patient launch/encounter openid fhirUser profile offline_access",
    });
  });
  return (
    <div className="flex h-screen w-full items-center justify-center">
      <div className="flex flex-col items-center space-y-4">
        <div className="h-8 w-8 animate-spin text-gray-500 dark:text-gray-400" />
        <Loader2 className={"animate-spin text-gray-500"} size={70} />
        <p className="text-gray-500 dark:text-gray-400">Redirecting...</p>
      </div>
    </div>
  );
}
