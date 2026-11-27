import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { askAssistant } from "@/Features/Assistant/Api/AssistantApi";
import { MAX_CONVERSATION_TURNS, MAX_TURN_LENGTH } from "@/Features/Assistant/Types/Assistant.types";
import type { ChatTurn, ConversationItem } from "@/Features/Assistant/Types/Assistant.types";

const STORAGE_KEY_CONVERSATIONS = "assistant:conversations";
const STORAGE_KEY_ACTIVE = "assistant:activeId";
const STORAGE_KEY_PET = "assistant:petId";

/** Generate a unique ID for new conversations. */
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Generate a title from the first user message. */
function generateTitle(firstUserContent: string): string {
  const trimmed = firstUserContent.trim().slice(0, 60);
  return trimmed.length > 0 ? trimmed : "New conversation";
}

/** Load all conversations from sessionStorage. */
function loadAllConversations(): ConversationItem[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY_CONVERSATIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ConversationItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Save all conversations to sessionStorage. */
function saveAllConversations(conversations: ConversationItem[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY_CONVERSATIONS, JSON.stringify(conversations));
  } catch {
    // Quota exceeded — silently ignore
  }
}

/** Load the last selected pet ID from sessionStorage. */
export function loadSelectedPetId(): number | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY_PET);
    if (!raw) return null;
    const id = Number(raw);
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

/** Save the selected pet ID to sessionStorage. */
export function saveSelectedPetId(petId: number | null) {
  try {
    if (petId !== null) {
      sessionStorage.setItem(STORAGE_KEY_PET, String(petId));
    } else {
      sessionStorage.removeItem(STORAGE_KEY_PET);
    }
  } catch {
    // Quota exceeded — silently ignore
  }
}

/** Load the active conversation ID from sessionStorage. */
export function loadActiveConversationId(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY_ACTIVE);
  } catch {
    return null;
  }
}

/** Save the active conversation ID to sessionStorage. */
function saveActiveConversationId(id: string | null) {
  try {
    if (id) {
      sessionStorage.setItem(STORAGE_KEY_ACTIVE, id);
    } else {
      sessionStorage.removeItem(STORAGE_KEY_ACTIVE);
    }
  } catch {
    // Quota exceeded — silently ignore
  }
}

/**
 * Manages multiple conversations per pet. Each conversation is stored in sessionStorage
 * so it survives page reloads and navigation, but is cleared when the tab is closed.
 */
export function useAssistant(petId: number | null) {
  const [conversations, setConversations] = useState<ConversationItem[]>(loadAllConversations);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    () => petId ? loadActiveConversationIdForPet(petId) : null
  );
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Keep a ref to the current activeConversationId so the `ask` callback can
  // always read the latest value, even when it was just set by createConversation
  // in the same event loop turn before React has re-rendered.
  const activeIdRef = useRef(activeConversationId);
  activeIdRef.current = activeConversationId;

  // Persist conversations whenever they change
  useEffect(() => {
    saveAllConversations(conversations);
  }, [conversations]);

  // Persist active conversation ID
  useEffect(() => {
    if (petId) {
      saveActiveConversationId(activeConversationId);
    }
  }, [activeConversationId, petId]);

  // Reset when pet changes
  useEffect(() => {
    if (petId) {
      const activeForPet = loadActiveConversationIdForPet(petId);
      setActiveConversationId(activeForPet);
    } else {
      setActiveConversationId(null);
    }
    setError(null);
  }, [petId]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const turns = activeConversation?.turns ?? [];
  const disclaimer = activeConversation?.disclaimer ?? null;

  /** Create a new conversation for the given pet. */
  const createConversation = useCallback(
    (petName: string) => {
      if (petId === null) return;
      const now = new Date().toISOString();
      const newConv: ConversationItem = {
        id: generateId(),
        petId,
        petName,
        title: "New conversation",
        turns: [],
        disclaimer: null,
        createdAt: now,
        updatedAt: now,
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newConv.id);
      return newConv.id;
    },
    [petId]
  );

  /** Delete a conversation by ID. */
  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      setActiveConversationId((prevId) => {
        if (prevId === id) return null;
        return prevId;
      });
    },
    []
  );

  /** Switch to an existing conversation. */
  const switchConversation = useCallback((id: string) => {
    setActiveConversationId(id);
    setError(null);
  }, []);

  const ask = useCallback(
    async (question: string) => {
      if (petId === null) return;
      setIsSending(true);
      setError(null);
      const now = new Date().toISOString();
      const userTurn: ChatTurn = { role: "user", content: question, timestamp: now };

      // Use the ref to get the latest activeConversationId, which may have been
      // set by createConversation() in the same event loop turn before re-render.
      const currentActiveId = activeIdRef.current;

      // Add the user's message immediately so it appears before the AI responds
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== currentActiveId) return c;
          return {
            ...c,
            turns: [...c.turns, userTurn],
            title: c.turns.length === 0 ? generateTitle(question) : c.title,
            updatedAt: now,
          };
        })
      );

      try {
        // Build conversation history: read the current turns from the conversation
        // so we include any turns added since the last render.
        const currentTurns = activeConversation?.turns ?? [];
        const recent = [...currentTurns, userTurn]
          .slice(-MAX_CONVERSATION_TURNS)
          .map((turn) => ({
            role: turn.role,
            content: turn.content.slice(0, MAX_TURN_LENGTH),
          }));
        const reply = await askAssistant({ pet_id: petId, question, conversation: recent });
        const assistantTurn: ChatTurn = { role: "assistant", content: reply.answer, timestamp: new Date().toISOString() };

        // Append only the assistant's reply
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== currentActiveId) return c;
            return {
              ...c,
              turns: [...c.turns, assistantTurn],
              disclaimer: reply.disclaimer,
              updatedAt: new Date().toISOString(),
            };
          })
        );
      } catch (err) {
        setError(err instanceof Error ? err : new Error("Request failed"));
        // Remove the user turn on error so the chat stays clean
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== currentActiveId) return c;
            return {
              ...c,
              turns: c.turns.filter((t) => t !== userTurn),
            };
          })
        );
      } finally {
        setIsSending(false);
      }
    },
    [petId, turns, activeConversationId, activeConversation]
  );

  const reset = useCallback(() => {
    if (activeConversationId) {
      deleteConversation(activeConversationId);
    }
    setError(null);
  }, [activeConversationId, deleteConversation]);

  return {
    turns,
    isSending,
    error,
    disclaimer,
    ask,
    reset,
    conversations,
    activeConversationId,
    activeConversation,
    createConversation,
    deleteConversation,
    switchConversation,
  };
}

/**
 * Load the active conversation ID for a specific pet.
 * Returns the most recent conversation for that pet, or null if none exist.
 */
function loadActiveConversationIdForPet(petId: number): string | null {
  const stored = loadActiveConversationId();
  if (stored) {
    const all = loadAllConversations();
    const conv = all.find((c) => c.id === stored && c.petId === petId);
    if (conv) return conv.id;
  }
  // Fall back to the most recent conversation for this pet
  const all = loadAllConversations();
  const petConvs = all.filter((c) => c.petId === petId).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  return petConvs[0]?.id ?? null;
}
