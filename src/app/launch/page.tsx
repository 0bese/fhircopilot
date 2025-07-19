"use client";
import FHIR from "fhirclient";
import { useEffect } from "react";

export default function LaunchPage() {
  useEffect(() => {
    FHIR.oauth2.authorize({
      client_id: "6a5f11bd5b114d9c8c231be375d1911b",
      scope:
        "patient/*.* user/*.* launch launch/patient launch/encounter openid fhirUser profile offline_access",
      redirectUri: "http://localhost:3000",
    });
  }, []);

  return <p>Redirecting...</p>;
}
