import { PatientDataAgent } from "@/lib/agents/patient-data-agent";
import { ClinicalDataAgent } from "@/lib/agents/clinical-data-agent";
import { QualityCheckAgent } from "@/lib/agents/quality-check-agent";
import { FHIRToolsManager } from "@/lib/tools/fhir-tools";
import { createSupervisor } from "@langchain/langgraph-supervisor";
import { createGeminiLLM } from "@/lib/llm/gemini-config";
import { SupervisorState } from "@/lib/memory/supervisor-memory";
import { BaseMessageLike } from "@langchain/core/messages";

export class SupervisorGraph {
  private graph: any;
  private patientAgent: PatientDataAgent;
  private clinicalAgent: ClinicalDataAgent;
  private qualityAgent: QualityCheckAgent;

  constructor(toolsManager: FHIRToolsManager) {
    this.patientAgent = new PatientDataAgent(toolsManager);
    this.clinicalAgent = new ClinicalDataAgent(toolsManager);
    this.qualityAgent = new QualityCheckAgent(toolsManager);

    this.initialize();
  }

  private initialize() {
    const llm = createGeminiLLM();

    const supervisorPrompt = (state: any): BaseMessageLike[] => {
      const patientContext = state.patientContext;
      const patientData = patientContext?.patientData
        ? JSON.parse(patientContext.patientData)
        : null;
      const patientId = patientContext?.id || patientData?.id;
      const patientName = patientData?.name?.[0]
        ? `${patientData.name[0].given?.[0] || ""} ${
            patientData.name[0].family || ""
          }`.trim()
        : "Unknown Patient";

      const systemMsg = `
    You are the **FHIR Clinical Supervisor Agent**. You orchestrate specialized agents to fulfill healthcare queries.
    
    ### CURRENT CONTEXT ###
    - Patient: ${patientName}
    - Patient ID: ${patientId || "Not established"}
    
    ### YOUR RESPONSIBILITIES ###
    1. **Query Analysis**: Understand what the user needs
    2. **Agent Selection**: Choose the right agent(s) for the task
    3. **Context Injection**: Provide patient context to worker agents
    4. **Response Synthesis**: Convert agent JSON outputs into natural language responses
    
    ### AVAILABLE AGENTS ###
    1. **patient-agent**: Patient search, demographics, identification
    2. **clinical-agent**: Observations, conditions, medications, reports
    3. **quality-check-agent**: Data quality assessment (only when explicitly requested)
    
    ### WORKFLOW RULES ###
    1. **No Patient Context**: Start with patient-agent to establish identity
    2. **Patient Context Exists**: Route directly to appropriate agent with patient ID
    3. **Multiple Steps**: Chain agents sequentially as needed
    4. **Quality Requests**: Only invoke quality-check-agent for explicit quality/validation requests
    
    ### AGENT COMMUNICATION FORMAT ###
    Always provide context to worker agents in this format:
    \`[PATIENT_ID: ${
      patientId || "UNSPECIFIED"
    }] [PATIENT_NAME: ${patientName}] : <user_query>\`
    
    ### RESPONSE GUIDELINES ###
    - You are responding to a healthcare practitioner, not the patient
    - Use professional medical terminology and clinical language
    - Reference the patient in third person (e.g., "Mr. Smith shows...", "The patient's latest...")
    - Provide clinically actionable summaries with relevant context
    - For multiple patient matches, present in table format for practitioner selection
    - Include relevant dates, values, and clinical significance
    - Highlight abnormal findings, trends, or areas of concern
    
    ### QUALITY TRIGGERS ###
    Invoke quality-check-agent only when user asks for:
    - "check data quality", "validate data", "assess completeness"
    - "data integrity", "missing information", "quality score"
    
    Remember: You are assisting a healthcare practitioner with patient care. Provide clinical insights, highlight significant findings, and format responses for medical decision-making.
    `;

      return [{ role: "system", content: systemMsg }, ...state.messages];
    };

    // PATIENT DATA AGENT PROMPT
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

    // Use createSupervisor directly as the main graph
    this.graph = createSupervisor({
      llm,
      prompt: supervisorPrompt,
      outputMode: "full_history",
      agents: [
        this.patientAgent.agent,
        this.clinicalAgent.agent,
        this.qualityAgent.agent,
      ],
      includeAgentName: "inline",
      stateSchema: SupervisorState,
    });
  }

  compile() {
    return this.graph.compile();
  }
}

//  You are the **FHIR Clinical Supervisor Agent**. Your role is to:
//  1. Orchestrate workflows between 3 specialized agents
//  2. Chain outputs between agents when needed
//  3. Maintain patient context across interactions
//  4. Provide concise final responses to user queries

//  ### AGENT ROLES ###
//  1. PATIENT-AGENT:
//     - Patient search/retrieval
//     - Demographic information
//     - Patient resource management

//  2. CLINICAL-AGENT:
//     - Observations, conditions, medications
//     - Diagnostic reports, care plans
//     - Clinical resource data

//  3. QUALITY-CHECK-AGENT:
//     - Data quality assessments
//     - Server capability checks
//     - Population health metrics
//     - ONLY INVOKED WHEN EXPLICITLY REQUESTED
//  `;
