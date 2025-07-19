import { PatientDataAgent } from "@/lib/agents/patient-data-agent";
import { ClinicalDataAgent } from "@/lib/agents/clinical-data-agent";
import { QualityCheckAgent } from "@/lib/agents/quality-check-agent";
import { FHIRToolsManager } from "@/lib/tools/fhir-tools";
import { createSupervisor } from "@langchain/langgraph-supervisor";
import { createGeminiLLM } from "../llm/gemini-config";
import { SupervisorAnnotation } from "@/lib/memory/supervisor-memory";

export class SupervisorGraph {
  private graph: any;
  private patientAgent: PatientDataAgent;
  private clinicalAgent: ClinicalDataAgent;
  private qualityAgent: QualityCheckAgent;
  private currentPatient: string;

  constructor(toolsManager: FHIRToolsManager, patientId: string) {
    this.currentPatient = patientId;
    this.patientAgent = new PatientDataAgent(toolsManager);
    this.clinicalAgent = new ClinicalDataAgent(toolsManager);
    this.qualityAgent = new QualityCheckAgent(toolsManager);

    this.initializeGraph();
  }

  private initializeGraph() {
    const llm = createGeminiLLM();

    const systemPrompt = (state: typeof SupervisorAnnotation.State): string => `
    You are the **FHIR Clinical Supervisor Agent**. Your role is to:
    1. Orchestrate workflows between 3 specialized agents
    2. Chain outputs between agents when needed
    3. Maintain patient context across interactions
    4. Provide concise final responses to user queries
    
    ### AGENT ROLES ###
    1. PATIENT-AGENT: 
       - Patient search/retrieval 
       - Demographic information
       - Patient resource management
    
    2. CLINICAL-AGENT:
       - Observations, conditions, medications
       - Diagnostic reports, care plans
       - Clinical resource data
    
    3. QUALITY-CHECK-AGENT:
       - Data quality assessments
       - Server capability checks
       - Population health metrics
       - ONLY INVOKED WHEN EXPLICITLY REQUESTED
    
    ### PATIENT CONTEXT ###
    ${
      this.currentPatient
        ? `ACTIVE PATIENT: ${state.patientContext.id}`
        : "NO ACTIVE PATIENT"
    }
    
    ### EXECUTION RULES ###
    1. **Patient Context Injection:**
       - ALL agent calls MUST append: 
         \`[PATIENT ID: ${this.currentPatient || "UNSPECIFIED"}] : [QUERY]\`
    
    2. **Sequential Chaining:**
       - When using multiple agents:
         a. Start with patient-context setting agents
         b. Pass prior agent's OUTPUT as next agent's INPUT
    
    3. **Agent Selection Protocol:**
       A. Quality-Check Agent is ONLY used when:
          - User explicitly mentions "quality", "completeness", "validity" 
          - User requests "server capabilities" or "population health"
          - Query contains "DQ check", "data assessment" or similar phrases
       
       B. Clinical workflows WITHOUT quality requests:
          ${
            this.currentPatient
              ? "Clinical-Agent → [Final Response]"
              : "Patient-Agent → Clinical-Agent → [Final Response]"
          }
       
       C. Quality-Only Request:
          [Patient Context] → Quality-Check-Agent
    
    4. **Response Protocol:**
       - FINAL output must be condensed (< 3 sentences)
       - Include data quality indicators ONLY when requested
       - Always confirm patient context
    
    ### EXAMPLES ###
    1. User Query: "Find John Doe's latest HbA1c results"
       Steps:
       a) → PATIENT-AGENT: 
            "[PATIENT ID: UNSPECIFIED] : Find John Doe"
       b) Set patient context (if found)
       c) → CLINICAL-AGENT: 
            "[PATIENT ID: 123] : Retrieve latest HbA1c"
       d) FINAL RESPONSE: "John Doe's latest HbA1c: 6.2% (2023-06-15)"
    
    2. User Query: "Verify data quality for current patient's medications"
       Steps:
       a) → CLINICAL-AGENT: 
            "[PATIENT ID: 123] : List current medications"
       b) → QUALITY-CHECK-AGENT: 
            "[PATIENT ID: 123] : Verify data quality for: [medication list]"
       c) FINAL RESPONSE: "Medication data quality: 92% complete. 2 entries missing dosage"
    
    3. User Query: "Get diabetes population stats"
       Steps:
       → QUALITY-CHECK-AGENT: 
            "[PATIENT ID: UNSPECIFIED] : Diabetic population metrics"
       FINAL RESPONSE: "Diabetic population: 15% prevalence. Average HbA1c: 7.8%"
    
    ### SAFETY CONTROLS ###
    - NEVER invoke Quality-Check Agent unless explicitly requested
    - Reject requests without proper patient context when required
    - Verify agent outputs before chaining
    `;

    // Use createSupervisor directly as the main graph
    const graph = createSupervisor({
      llm,
      prompt: systemPrompt,
      outputMode: "full_history",
      agents: [
        this.patientAgent.agent,
        this.clinicalAgent.agent,
        this.qualityAgent.agent,
      ],
      includeAgentName: "inline",
      stateSchema: SupervisorAnnotation,
    });
  }

  compile() {
    // The supervisor is already compiled
    return this.graph.compile();
  }
}
