import { DynamicStructuredTool } from "@langchain/core/tools";
import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { FHIRClient } from "@langchain/mcp-adapters/dist/fhir/client";

export class FHIRToolsManager {
  private mcpClient: MultiServerMCPClient;
  private tools: Map<string, DynamicStructuredTool> = new Map();

  constructor(mcpClient: MultiServerMCPClient) {
    this.mcpClient = mcpClient;
  }

  async initializeTools() {
    const mcpTools = await this.mcpClient.getTools();

    for (const tool of mcpTools) {
      // MCP tools are already DynamicStructuredTool instances
      this.tools.set(tool.name, tool);
    }
  }

  async getFHIRClient(): Promise<FHIRClient> {
    return this.mcpClient.getFHIRClient();
  }

  getPatientTools(): DynamicStructuredTool[] {
    const patientToolNames = [
      "mcp__fhir__get_patient",
      "mcp__fhir__search_patients",
      "search_all_patients",
    ];

    return patientToolNames
      .map((name) => this.tools.get(name))
      .filter((tool) => tool !== undefined) as DynamicStructuredTool[];
  }

  getClinicalTools(): DynamicStructuredTool[] {
    const clinicalToolNames = [
      "mcp__fhir__search_observations",
      "mcp__fhir__search_conditions",
      "mcp__fhir__search_medication_requests",
      "mcp__fhir__search_diagnostic_reports",
      "mcp__fhir__search_care_plans",
    ];

    return clinicalToolNames
      .map((name) => this.tools.get(name))
      .filter((tool) => tool !== undefined) as DynamicStructuredTool[];
  }

  getQualityTools(): DynamicStructuredTool[] {
    const qualityToolNames = [
      "mcp__fhir__assess_data_quality",
      "mcp__fhir__find_patients_with_conditions",
      "mcp__fhir__get_capability_statement",
    ];

    return qualityToolNames
      .map((name) => this.tools.get(name))
      .filter((tool) => tool !== undefined) as DynamicStructuredTool[];
  }

  getAllTools(): DynamicStructuredTool[] {
    return Array.from(this.tools.values());
  }
}
