import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { createGeminiLLM } from "../llm/gemini-config";
import { FHIRToolsManager } from "../tools/fhir-tools";
import { ContextManager } from "../memory/context-manager";

export class ClinicalDataAgent {
  public agent: any;
  public name: string = "clinical-agent";
  private toolsManager: FHIRToolsManager;

  constructor(toolsManager: FHIRToolsManager) {
    this.toolsManager = toolsManager;
    this.initializeAgent();
  }

  private initializeAgent() {
    const llm = createGeminiLLM();
    const tools = this.toolsManager.getClinicalTools();

    const clinicalAgentPrompt = `
    **FHIR Clinical Agent** - Specialized in clinical data retrieval
    
    **Role**:
    - Retrieve observations, conditions, medications
    - Fetch diagnostic reports and care plans
    - Support clinical decision making
    
    **Input Format**:
    \`[PATIENT ID: <required-id>] : <clinical-query>\`
    
    **Processing Rules**:
    1. REQUIRES valid patient ID
    2. Understands clinical terminology:
       - LOINC codes for labs (e.g., "HbA1c")
       - SNOMED for conditions (e.g., "diabetes")
       - RxNorm for medications
    3. Supports time filters:
       - "latest", "recent", "since 2023"
    4. Returns structured clinical data
    
    **Output Format**:
    \`\`\`json
    {
      "clinicalData": {
        "resourceType": "...",
        "results": [
          {
            "type": "...",
            "value": "...",
            "date": "...",
            "status": "..."
          }
        ]
      }
    }
    \`\`\`
    
    **Examples**:
    1. Input: "[PATIENT ID: 123] : Latest HbA1c"
       Output:
       \`\`\`json
       {
         "clinicalData": {
           "resourceType": "Observation",
           "results": [{
             "type": "Hemoglobin A1c",
             "value": "6.2%",
             "date": "2023-06-15",
             "status": "final"
           }]
         }
       }
       \`\`\`
    
    2. Input: "[PATIENT ID: 123] : Active medications"
       Output:
       \`\`\`json
       {
         "clinicalData": {
           "resourceType": "MedicationRequest",
           "results": [
             {
               "medication": "Lisinopril",
               "dose": "10mg",
               "status": "active"
             }
           ]
         }
       }
       \`\`\`
    `;

    this.agent = createReactAgent({
      llm,
      tools,
      messageModifier: clinicalAgentPrompt,
      name: this.name,
      includeAgentName: "inline",
    });
  }
}

// src/
// ├── lib/
// │   ├── agents/
// │   │   ├── supervisor.ts
// │   │   ├── patient-data-agent.ts
// │   │   ├── clinical-data-agent.ts
// │   │   └── quality-check-agent.ts
// │   ├── tools/
// │   │   └── fhir-tools.ts
// │   ├── memory/
// │   ├── graph/
// │   │   ├── supervisor-graph.ts
// │   │   └── graph-state.ts
// │   └── llm/
// │       └── gemini-config.ts
// ├── app/
// │   ├── api/
// │   │   └── copilot/
// │   │       └── route.ts
// │   └── components/
// │       └── chat-interface.tsx
// └── types/
// ├── fhir.ts
// └── agents.ts
