import { SessionPayload } from "@/lib/session";

export class ServerFHIRService {
  private baseUrl: string;
  private accessToken: string;

  constructor(session: SessionPayload) {
    if (!session.serverUrl || !session.accessToken) {
      throw new Error("Session missing required FHIR credentials");
    }
    this.baseUrl = session.serverUrl;
    this.accessToken = session.accessToken;
  }

  private async makeRequest(endpoint: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/${endpoint}`, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: "application/fhir+json",
        "Content-Type": "application/fhir+json",
      },
    });

    if (!response.ok) {
      throw new Error(
        `FHIR request failed: ${response.status} ${response.statusText}`
      );
    }

    const data = await response.json();
    return JSON.stringify(data);
  }

  async getPatient(patientId: string): Promise<string> {
    const patientJsonString = await this.makeRequest(`Patient/${patientId}`);
    const patientData = JSON.parse(patientJsonString);
    const filteredData = {
      id: patientData.id,
      name: patientData.name,
    };
    return JSON.stringify(filteredData);
  }

  async getPractitioner(practitionerId: string) {
    return this.makeRequest(`Practitioner/${practitionerId}`);
  }

  async searchResources(
    resourceType: string,
    params: Record<string, string> = {}
  ) {
    const searchParams = new URLSearchParams(params);
    return this.makeRequest(`${resourceType}?${searchParams.toString()}`);
  }
}
