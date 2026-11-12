import { EmptyState } from "@/Components/Feedback/EmptyState";
import { useAssistantStatus } from "@/Features/assistant/hooks/useAssistantStatus";

/**
 * /assistant. PLACEHOLDER: checks whether the backend has the assistant switched on and says so.
 * The chat screen itself still has to be built. Plan: docs/ai-assistant-plan.md, "Frontend".
 * Building blocks that already exist: useAssistant (the conversation), assistantApi, the types.
 */
export default function AssistantPage() {
  const { status, error, isLoading } = useAssistantStatus();

  if (isLoading) return <p role="status">Loading…</p>;

  if (error) {
    return <EmptyState title="Couldn’t reach the assistant" description={error.message} />;
  }

  if (!status?.available) {
    return (
      <EmptyState
        title="The assistant is coming soon"
        description="Soon you’ll be able to ask questions about your pet and get answers based on their profile and health history."
      />
    );
  }

  // TODO: replace with the chat screen: pick a pet, show the turns, an input, and the disclaimer.
  return (
    <EmptyState
      title="The assistant is ready"
      description="The backend is connected. The chat screen still needs to be built."
    />
  );
}
