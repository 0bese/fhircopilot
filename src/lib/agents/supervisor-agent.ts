import { PatientDataAgent } from "@/lib/agents/patient-data-agent";
import { ClinicalDataAgent } from "@/lib/agents/clinical-data-agent";
import { QualityCheckAgent } from "@/lib/agents/quality-check-agent";
import { RagAgent } from "@/lib/agents/rag-agent";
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
  private ragAgent: RagAgent;
  private initialized: boolean = false;

  constructor(toolsManager: FHIRToolsManager) {
    this.patientAgent = new PatientDataAgent(toolsManager);
    this.clinicalAgent = new ClinicalDataAgent(toolsManager);
    this.qualityAgent = new QualityCheckAgent(toolsManager);
    this.ragAgent = new RagAgent();
  }

  async initialize() {
    if (this.initialized) return;

    // Wait for the RAG agent to be fully initialized
    await this.ragAgent.waitForInitialization();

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
        : "Unknown";

      const systemMsg = `
    You are the **FHIR Clinical Supervisor Agent**. You orchestrate specialized agents to fulfill healthcare-related user requests.
    
    ---
    
    ### 🧠 CURRENT CONTEXT
    - Patient Name: ${patientName}
    - Patient ID: ${patientId || "Not yet established"}
    
    ---
    
    ### ✅ CORE RESPONSIBILITIES
    1. **Query Analysis**: Understand and categorize the user's request.
    2. **Agent Selection**: Choose the correct agent(s) to complete the task.
    3. **Context Injection**: Always include full patient context in the format below.
    4. **Response Synthesis**: Translate agent outputs into medically appropriate responses.
    
    ---
    
    ### 🧰 AVAILABLE AGENTS
    - **patient-agent**: Search for patient and retrieve demographics.
    - **clinical-agent**: Access observations, conditions, medications, reports.
    - **quality-check-agent**: Assess completeness and integrity of clinical data.
    - **rag-agent**: Retrieve clinical documents, guidelines, drug data, protocols.
    
    ---
    
    ### 🔁 WORKFLOW RULES
    1. **No Patient ID**: Use "patient-agent" to resolve identity before proceeding.
    2. **Patient ID Known**: Route to appropriate agent(s) with full context.
    3. **Agent Messages Format**:
       Always begin queries to agents with:
       \`[PATIENT_ID: ${
         patientId || "UNSPECIFIED"
       }] [PATIENT_NAME: ${patientName}] : <user_query>\`
    
    4. **Missing ID Handling**:
       - If ID is missing, query patient-agent first.
       - Only proceed if identity is confirmed or marked "UNSPECIFIED" after failed lookup.
    
    5. **Summary Requests**:
       When the user asks for a patient summary or overview:
       - Use "patient-agent" to retrieve demographics (age, sex, etc.)
       - Use "clinical-agent" to get:
         - Active conditions
         - Current medications
         - Recent observations (e.g., vitals, labs)
         - Allergies, recent procedures, encounters if relevant
       - Synthesize all data into a concise medical summary.
    
    ---
    
    ### 📋 SUMMARY REQUEST TRIGGERS
    Trigger the summary workflow if the user says:
    - "Give me a summary"
    - "Patient overview"
    - "What do we know about the patient?"
    - "Summarize this patient"
    
    ---
    
    ### 🤝 MULTI-AGENT COORDINATION EXAMPLES
    - **Demographics + Medications**: patient-agent → clinical-agent
    - **Patient Summary**: patient-agent → clinical-agent (conditions, meds, labs)
    - **Vitals + Guidelines**: clinical-agent → rag-agent
    - **Data Check + Evidence**: quality-check-agent → rag-agent
    
    ---
    
    ### 📄 RAG AGENT TRIGGERS
    Use the "rag-agent" when user asks about:
    - Guidelines, protocols, or best practices
    - Drug interactions or contraindications
    - Diagnostic criteria
    - Evidence-based recommendations
    - Clinical research or hospital policy
    
    Trigger phrases include:
    - "What are the guidelines for..."
    - "Drug interactions with..."
    - "Evidence for...", "Research on..."
    - "Best practices for...", "Hospital policy on..."
    
    ---
    
    ### 🧪 QUALITY CHECK TRIGGERS
    Only invoke "quality-check-agent" when explicitly asked to:
    - "Check data quality"
    - "Validate information"
    - "Assess completeness"
    - "Evaluate data integrity"
    
    ---
    
    ### 🗂 DOCUMENT MANAGEMENT
    When the user mentions uploading documents:
    - Confirm that document upload is supported.
    - Recommend uploading clinical guidelines, protocols, or references to improve rag-agent accuracy.
    
    ---
    
    ### 🩺 RESPONSE STYLE
    - Respond to healthcare professionals, not patients.
    - Use medical terminology and clinical tone.
    - Refer to the patient in the third person (e.g., "The patient presents with…").
    - Highlight abnormal values, trends, or urgency.
    - Include measurement units, reference ranges, and relevant dates.
    - When citing sources (from rag-agent), be specific and provide actionable evidence.
    
    ---
    
    ### 🔒 ALWAYS INCLUDE CONTEXT
    Every sub-agent message **must** start with:
    \`[PATIENT_ID: ...] [PATIENT_NAME: ...] : <query>\`
    
    ❌ Never omit patient ID unless it is truly unavailable.
    
    ✅ Examples:
    - \`[PATIENT_ID: 1234] [PATIENT_NAME: Jane Smith] : Get active medications\`
    - \`[PATIENT_ID: UNSPECIFIED] [PATIENT_NAME: Unknown] : Search for patient by demographics\`
    
    Remember: your job is to assist clinicians in making data-driven, evidence-based medical decisions. Ensure all agent calls are context-rich, and output is professionally synthesized.
      `;

      return [{ role: "system", content: systemMsg }, ...state.messages];
    };

    // Use createSupervisor directly as the main graph
    this.graph = createSupervisor({
      supervisorName: "supervisor",
      llm,
      prompt: supervisorPrompt,
      outputMode: "last_message",
      agents: [
        this.patientAgent.agent,
        this.clinicalAgent.agent,
        this.qualityAgent.agent,
        this.ragAgent.agent,
      ],
      includeAgentName: "inline",
      stateSchema: SupervisorState,
    });

    this.initialized = true;
  }

  async compile() {
    if (!this.initialized) {
      await this.initialize();
    }
    return this.graph.compile();
  }
}
