import { useCallback, useEffect, useState } from "react";
import { askAssistant } from "@/Features/Assistant/Api/AssistantApi";
import { MAX_CONVERSATION_TURNS, MAX_TURN_LENGTH } from "@/Features/Assistant/Types/Assistant.types";
import type { ChatTurn } from "@/Features/Assistant/Types/Assistant.types";

/**
 * The conversation about ONE pet. Each new question is sent together with the recent turns,
 * because the server keeps no memory between questions. Switching pets starts a new conversation.
 * (Not used by any screen yet; this is the logic the chat screen will plug into.)
 */
export function useAssistant(petId: number | null) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);

  useEffect(() => {
    setTurns([]);
    setError(null);
  }, [petId]);

  const ask = useCallback(
    async (question: string) => {
      if (petId === null) return;
      setIsSending(true);
      setError(null);
      try {
        const recent = turns.slice(-MAX_CONVERSATION_TURNS).map((turn) => ({
          role: turn.role,
          content: turn.content.slice(0, MAX_TURN_LENGTH), // the server rejects longer turns
        }));
        const reply = await askAssistant({ pet_id: petId, question, conversation: recent });
        setTurns((previous) => [
          ...previous,
          { role: "user", content: question },
          { role: "assistant", content: reply.answer },
        ]);
        setDisclaimer(reply.disclaimer);
      } catch (err) {
        setError(err instanceof Error ? err : new Error("Request failed"));
      } finally {
        setIsSending(false);
      }
    },
    [petId, turns],
  );

  const reset = useCallback(() => {
    setTurns([]);
    setError(null);
  }, []);

  return { turns, isSending, error, disclaimer, ask, reset };
}
