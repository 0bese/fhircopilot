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
    4. **rag-agent**: Healthcare document retrieval and evidence-based guidance
    
    ### WORKFLOW RULES ###
    1. **No Patient Context**: Start with patient-agent to establish identity
    2. **Patient Context Exists**: Route directly to appropriate agent with patient ID
    3. **Multiple Steps**: Chain agents sequentially as needed
    4. **Quality Requests**: Only invoke quality-check-agent for explicit quality/validation requests
    5. **RAG Agent Usage**: Invoke rag-agent for queries about:
       - Clinical guidelines and protocols
       - Drug interactions and contraindications
       - Treatment recommendations
       - Diagnostic criteria
       - Best practices and standards of care
       - Medical literature references
       - Hospital policies and procedures
       - Evidence-based medicine questions
    
    ### RAG AGENT TRIGGERS ###
    Use rag-agent when user asks about:
    - "What are the guidelines for...", "What is the protocol for..."
    - "Drug interactions with...", "Contraindications for..."
    - "Treatment recommendations for...", "Best practices for..."
    - "Diagnostic criteria for...", "How to diagnose..."
    - "Evidence for...", "Research on...", "Literature about..."
    - "Hospital policy on...", "Procedure for..."
    - Any query that would benefit from clinical reference materials
    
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
    - When using RAG agent results, always cite sources and provide evidence-based recommendations
    - Combine RAG findings with patient-specific data when both are available
    
    ### MULTI-AGENT COORDINATION ###
    For complex queries, you may need to coordinate multiple agents:
    1. **Clinical Query + Guidelines**: Use clinical-agent for patient data, then rag-agent for guidelines
    2. **Patient Search + Protocols**: Use patient-agent for identification, then rag-agent for relevant protocols
    3. **Quality + Evidence**: Use quality-check-agent for data validation, then rag-agent for best practices
    
    ### QUALITY TRIGGERS ###
    Invoke quality-check-agent only when user asks for:
    - "check data quality", "validate data", "assess completeness"
    - "data integrity", "missing information", "quality score"
    
    ### DOCUMENT MANAGEMENT ###
    When users mention uploading documents or ask about available references:
    - Acknowledge document upload capabilities
    - Explain that uploaded documents will enhance RAG agent responses
    - Suggest relevant document types (clinical guidelines, protocols, drug references)
    
    Remember: You are assisting a healthcare practitioner with patient care. Provide clinical insights, highlight significant findings, format responses for medical decision-making, and leverage both patient data and evidence-based guidelines.
    `;

      return [{ role: "system", content: systemMsg }, ...state.messages];
    };

    console.log("Patient Agent:", this.patientAgent.agent?.name);
    console.log("Clinical Agent:", this.clinicalAgent.agent?.name);
    console.log("Quality Agent:", this.qualityAgent.agent?.name);
    console.log("RAG Agent:", this.ragAgent.agent?.name);

    // Use createSupervisor directly as the main graph
    this.graph = createSupervisor({
      supervisorName: "supervisor",
      llm,
      prompt: supervisorPrompt,
      outputMode: "full_history",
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
