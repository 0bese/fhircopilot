// lib/fhir-handler.ts
import Client from "fhirclient/lib/Client";
import { fhirclient } from "fhirclient/lib/types";

export async function getPractitioner(
  client: Client
): Promise<fhirclient.FHIR.Resource | fhirclient.FHIR.Bundle> {
  const data = await (client.user.id
    ? client.user.read()
    : client.request("Practitioner"));
  return data;
}
