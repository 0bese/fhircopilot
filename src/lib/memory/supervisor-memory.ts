import { Annotation, MessagesAnnotation } from "@langchain/langgraph";
import { Document } from "langchain/document";

export const SupervisorState = Annotation.Root({
  ...MessagesAnnotation.spec,
  patientContext: Annotation<{
    id: string | null;
    patientData: Record<string, any> | null;
  }>({
    reducer: (left, right) => ({ ...left, ...right }),
    default: () => ({ id: null, patientData: null }),
  }),
  // Add knowledge context for RAG results
  knowledgeContext: Annotation<{
    relevantDocs: Document[];
    sources: string[];
    lastQuery?: string;
    optimizedQuery?: string;
  }>({
    reducer: (left, right) => ({ ...left, ...right }),
    default: () => ({
      relevantDocs: [],
      sources: [],
      lastQuery: undefined,
      optimizedQuery: undefined,
    }),
  }),
  // Track which agents have been invoked for this query
  agentHistory: Annotation<string[]>({
    reducer: (left, right) => [...(left || []), ...(right || [])],
    default: () => [],
  }),
});
