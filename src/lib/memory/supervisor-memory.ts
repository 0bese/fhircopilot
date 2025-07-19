import { Annotation } from "@langchain/langgraph";
import { BaseMessage } from "@langchain/core/messages";

export const SupervisorAnnotation = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (left, right) => left.concat(right),
    default: () => [],
  }),
  patientContext: Annotation<{
    id: string | null;
    demographics: Record<string, any> | null;
  }>({
    reducer: (left, right) => ({ ...left, ...right }),
    default: () => ({ id: null, demographics: null }),
  }),
});
