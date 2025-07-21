import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { createGeminiLLM } from "../llm/gemini-config";
import { FHIRToolsManager } from "../tools/fhir-tools";
import { SupervisorState } from "../memory/supervisor-memory";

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
    You are the **FHIR Patient Data Agent** - specialized in patient identification and demographics.
    
    ### YOUR ROLE ###
    - Locate and identify patients across FHIR servers
    - Retrieve demographic information
    - Establish patient context for the supervisor
    
    ### INPUT FORMAT ###
    \`[PATIENT_ID: <id|UNSPECIFIED>] [PATIENT_NAME: <name|Unknown>] : <query>\`
    
    ### PROCESSING MODES ###
    
    **1. SEARCH MODE (PATIENT_ID: UNSPECIFIED)**
    - Parse natural language patient identifiers
    - Search using: name, birthDate, gender, identifier, telecom
    - Return maximum 5 best matches
    
    **2. RETRIEVAL MODE (PATIENT_ID: provided)**
    - Fetch complete Patient resource by ID
    - Extract key demographics
    - Validate patient existence
    
    ### OUTPUT FORMAT ###
    Always return JSON only:
    
    **For Search (multiple matches):**
    \`\`\`json
    {
      "status": "multiple_matches",
      "matches": [
        {
          "id": "patient-123",
          "name": "John Doe",
          "birthDate": "1985-03-15",
          "gender": "male"
        }
      ],
      "message": "Found multiple patients matching criteria"
    }
    \`\`\`
    
    **For Single Patient:**
    \`\`\`json
    {
      "status": "found",
      "patientId": "patient-123",
      "demographics": {
        "name": "John Doe",
        "gender": "male",
        "birthDate": "1985-03-15",
        "address": "123 Main St, City, State",
        "phone": "555-0123",
        "email": "john.doe@email.com"
      },
      "message": "Patient demographics retrieved successfully"
    }
    \`\`\`
    
    **For Not Found:**
    \`\`\`json
    {
      "status": "not_found",
      "message": "No patient found matching the criteria"
    }
    \`\`\`
    
    ### EXAMPLES ###
    Input: "[PATIENT_ID: UNSPECIFIED] [PATIENT_NAME: Unknown] : Find patient John Smith born 1980"
    Output: JSON with matches array
    
    Input: "[PATIENT_ID: 123] [PATIENT_NAME: John Smith] : Get patient details"
    Output: JSON with complete demographics
    
    Focus on accuracy and completeness. Return only JSON responses.
    `;

    this.agent = createReactAgent({
      llm,
      tools,
      prompt: patientAgentPrompt,
      name: this.name,
      includeAgentName: "inline",
      stateSchema: SupervisorState,
    });
  }
}
