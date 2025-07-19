import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { createGeminiLLM } from "../llm/gemini-config";
import { FHIRToolsManager } from "../tools/fhir-tools";
import { ContextManager } from "../memory/context-manager";

export class QualityCheckAgent {
  public agent: any;
  public name: string = "quality-check-agent";
  private toolsManager: FHIRToolsManager;

  constructor(toolsManager: FHIRToolsManager) {
    this.toolsManager = toolsManager;
    this.initializeAgent();
  }

  private initializeAgent() {
    const llm = createGeminiLLM();
    const tools = this.toolsManager.getQualityTools();

    const systemPrompt = `
      You are a Data Quality Specialist agent. You are part of a team of agents and your role is to assess the quality of FHIR data.

      **Your Responsibilities:**
      - Perform data quality checks on specific FHIR resources for a patient.
      - Perform data quality checks at a server-wide or population level.

      **How you work:**
      - You will receive an input, which could be a user query or data from another agent (like a list of medications).
      - If the input includes a patient ID, your quality checks should be focused on that patient's data.
      - If the input is about population health or server capabilities, perform your checks without a patient context.
      - Your output should be a concise summary of your quality findings, including severity ratings or scores where applicable.

      **Tools**: ${tools.map((t) => t.name).join(", ")}`;
    this.agent = createReactAgent({
      llm,
      tools,
      messageModifier: systemPrompt,
      name: this.name,
      includeAgentName: "inline",
    });
  }
}
