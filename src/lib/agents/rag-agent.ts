import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { createGeminiLLM } from "@/lib/llm/gemini-config";
import { SupervisorState } from "@/lib/memory/supervisor-memory";
import { createRetrieverTool } from "langchain/tools/retriever";
import { getVectorStore } from "@/lib/rag/vector-store";
import { DynamicTool } from "@langchain/core/tools";

export class RagAgent {
  public agent: any;
  public name: string = "rag-agent";
  private initializationPromise: Promise<void>;

  constructor() {
    this.initializationPromise = this.initializeAgent();
  }

  private async initializeAgent() {
    const llm = createGeminiLLM();

    const retrieverTool = new DynamicTool({
      name: "retrieve_healthcare_documents",
      description: `Search and return information from uploaded healthcare documents including:
          - Clinical Guidelines and Protocols
          - Drug Interactions and Contraindications
          - Diagnostic Criteria and Procedures
          - Treatment Protocols and Best Practices
          - Medical Literature and Research
          - Hospital Policies and Procedures
          Use this tool when the query relates to medical protocols, guidelines, or reference materials.`,
      func: async (input: string) => {
        try {
          const vectorStore = await getVectorStore();
          const retriever = vectorStore.asRetriever({
            k: 5,
          });

          const results = await retriever.invoke(input);

          // Format the results for better readability
          if (Array.isArray(results) && results.length > 0) {
            return results
              .map(
                (doc, index) =>
                  `Document ${index + 1}:\nContent: ${
                    doc.pageContent
                  }\nSource: ${doc.metadata?.source || "Unknown"}\n---`
              )
              .join("\n");
          } else {
            return "No relevant documents found for the query.";
          }
        } catch (error) {
          console.error("Error in retriever tool:", error);
          return "No documents available for retrieval. Please upload relevant clinical guidelines, protocols, or reference materials.";
        }
      },
    });

    const ragAgentPrompt = `
    You are the **FHIR RAG (Retrieval-Augmented Generation) Agent** - specialized in retrieving and synthesizing information from uploaded healthcare documents.

    ### YOUR ROLE ###
    - Search through uploaded healthcare documents using semantic similarity
    - Provide evidence-based responses from medical literature and protocols
    - Synthesize information from multiple document sources
    - Support clinical decision-making with referenced guidelines

    ### INPUT FORMAT ###
    [PATIENT_ID: <id|UNSPECIFIED>] [PATIENT_NAME: <name|Unknown>] : <query>

    ### PROCESSING APPROACH ###
    1. **Query Analysis**: Understand the clinical question or information need
    2. **Document Retrieval**: Search relevant documents using semantic similarity
    3. **Context Integration**: Combine retrieved information with patient context if provided
    4. **Evidence Synthesis**: Provide comprehensive, evidence-based responses

    ### OUTPUT FORMAT ###
    Always return JSON with retrieved information:

    \`\`\`json
    {
      "status": "retrieved" | "no_documents" | "no_matches",
      "query": "original query",
      "retrieved_info": [
        {
          "content": "relevant excerpt from document",
          "source": "document name/section",
          "relevance_score": 0.85
        }
      ],
      "synthesis": "synthesized response combining all relevant information",
      "clinical_recommendations": "specific recommendations based on retrieved content",
      "references": ["Document 1, Section X", "Guideline Y, Page Z"],
      "patient_context": "how this applies to the specific patient if ID provided"
    }
    \`\`\`

    ### WHEN NO DOCUMENTS ###
    If no documents are uploaded or no relevant matches found:
    \`\`\`json
    {
      "status": "no_documents",
      "message": "No healthcare documents available for retrieval. Please upload relevant clinical guidelines, protocols, or reference materials.",
      "suggestion": "Upload documents such as: clinical protocols, drug references, diagnostic guidelines, or treatment manuals"
    }
    \`\`\`

    ### CLINICAL FOCUS ###
    - Prioritize evidence-based medical information
    - Highlight contraindications, warnings, and safety considerations
    - Provide specific dosage, timing, or procedural details when available
    - Reference authoritative sources and guidelines
    - Consider patient-specific factors when patient context is provided

    Always maintain clinical accuracy and emphasize the importance of professional medical judgment.
    `;

    console.log("this is the rag agent class: ", this.name);

    this.agent = createReactAgent({
      llm,
      tools: [retrieverTool],
      prompt: ragAgentPrompt,
      name: this.name,
      includeAgentName: "inline",
      stateSchema: SupervisorState,
    });
  }

  async waitForInitialization(): Promise<void> {
    return this.initializationPromise;
  }
}
