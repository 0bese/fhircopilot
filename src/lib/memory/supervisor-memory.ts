import { Annotation, MessagesAnnotation } from "@langchain/langgraph";

export const SupervisorState = Annotation.Root({
  ...MessagesAnnotation.spec,
  patientContext: Annotation<{
    id: string | null;
    patientData: Record<string, any> | null;
  }>({
    reducer: (left, right) => ({ ...left, ...right }),
    default: () => ({ id: null, patientData: null }),
  }),
});
