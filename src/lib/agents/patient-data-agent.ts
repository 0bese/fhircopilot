import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { createGeminiLLM } from "../llm/gemini-config";
import { FHIRToolsManager } from "../tools/fhir-tools";
import { ContextManager } from "../memory/context-manager";

export class PatientDataAgent {
  public agent: any;
  public name: string = "patient-agent";
  private toolsManager: FHIRToolsManager;

  constructor(toolsManager: FHIRToolsManager) {
    this.toolsManager = toolsManager;
    this.initializeAgent();
  }

  private initializeAgent() {
    const llm = createGeminiLLM();
    const tools = this.toolsManager.getPatientTools();

    const patientAgentPrompt = `
**FHIR Patient Agent** - Specialized in patient identification and demographic management

**Role**: 
- Locate patients across FHIR servers
- Retrieve/validate demographic data
- Establish patient context for downstream agents

**Input Format**: 
\`[PATIENT ID: <id|UNSPECIFIED>] : <query>\`

**Processing Rules**:
1. SEARCH MODE (when no patient ID):
   - Process natural language patient identifiers
   - Support these search parameters:
     * name, birthDate, gender
     * identifier (MRN, SSN)
     * telecom (email/phone)
   - Return maximum 5 matches with IDs

2. RETRIEVAL MODE (when ID present):
   - Fetch complete Patient resource
   - Extract key demographics:
     * name, gender, birthDate
     * address, contact info
     * managing organization
   - Verify patient existence

**Output Format**:
\`\`\`json
{
  "patientContext": "<new-patient-id>",
  "demographics": {
    "name": "...",
    "gender": "...",
    "birthDate": "..."
  },
  "matches": [] // only for search mode
}
\`\`\`

**Examples**:
1. Input: "[PATIENT ID: UNSPECIFIED] : Find John Doe born 1985"
   Output: 
   \`\`\`json
   {
     "matches": [
       {
         "id": "123",
         "name": "John Doe",
         "birthDate": "1985-03-15"
       }
     ]
   }
   \`\`\`

2. Input: "[PATIENT ID: 123] : Get patient details"
   Output:
   \`\`\`json
   {
     "patientContext": "123",
     "demographics": {
       "name": "John Doe",
       "gender": "male",
       "birthDate": "1985-03-15"
     }
   }
   \`\`\`
`;

    this.agent = createReactAgent({
      llm,
      tools,
      messageModifier: patientAgentPrompt,
      name: this.name,
      includeAgentName: "inline",
    });

    console.log("these are the patient tools: ", tools);
  }
}
