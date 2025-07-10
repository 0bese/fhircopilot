"use client";
import { useEffect } from "react";
import FHIR from "fhirclient";

export default function Callback() {
  useEffect(() => {
    FHIR.oauth2.ready().then(async (client) => {
      console.log("## client state: ", client.state);
      console.log("## fhiruser", client.getFhirUser);
      console.log("## client", client);
    });
  });

  return <div>data....</div>;
}
