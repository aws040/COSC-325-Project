/** Limits enforced by the server (docs/api-endpoints.md). Mirrored here so the UI can stop early. */
export const MAX_QUESTION_LENGTH = 1000;
export const MAX_TURN_LENGTH = 2000;
export const MAX_CONVERSATION_TURNS = 10;

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AskRequest {
  pet_id: number;
  question: string;
  /** Earlier turns, oldest first. */
  conversation?: ChatTurn[];
}

export interface AskResponse {
  answer: string;
  /** Always show this near the answer. */
  disclaimer: string;
}

export interface AssistantStatus {
  /** false until the backend has an AI provider set up */
  available: boolean;
}
