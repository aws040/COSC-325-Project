import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Sparkles } from "lucide-react";
import { EmptyState } from "@/Components/Feedback/EmptyState";
import { Button } from "@/Components/UI/Button";
import { useAssistant } from "@/Features/Assistant/Hooks/UseAssistant";
import { useAssistantStatus } from "@/Features/Assistant/Hooks/UseAssistantStatus";
import { usePets } from "@/Features/Pets/Hooks/UsePets";
import { MAX_QUESTION_LENGTH } from "@/Features/Assistant/Types/Assistant.types";
import type { ChatTurn } from "@/Features/Assistant/Types/Assistant.types";
import { ApiError } from "@/Lib/Api/Clients";
import styles from "./AssistantPage.module.css";

function ChatMessage({ turn }: { turn: ChatTurn }) {
  const isUser = turn.role === "user";
  return (
    <div className={`${styles.message} ${isUser ? styles.user : ""}`}>
      <div className={styles.body}>
        {isUser ? (
          <span>{turn.content}</span>
        ) : (
          <ReactMarkdown
            components={{
              a: ({ href, children, ...props }) => (
                <a {...props} href={href} target="_blank" rel="noopener noreferrer" className={styles.link}>
                  {children}
                </a>
              ),
              p: ({ children }) => <p className={styles.mdParagraph}>{children}</p>,
              ul: ({ children }) => <ul className={styles.mdList}>{children}</ul>,
              ol: ({ children }) => <ol className={styles.mdList}>{children}</ol>,
            }}
          >
            {turn.content}
          </ReactMarkdown>
        )}
      </div>
    </div>
  );
}

function LoadingDots() {
  return (
    <div className={`${styles.message} ${styles.loading}`}>
      <span className={styles.dot} />
      <span className={styles.dot} />
      <span className={styles.dot} />
      <span>Thinking…</span>
    </div>
  );
}

function WelcomeState() {
  return (
    <div className={styles.welcome}>
      <Sparkles size={48} strokeWidth={1.4} aria-hidden="true" />
      <h2>Ask about your pet</h2>
      <p>
        Pick a pet above, then ask anything about their care, diet, or health. The assistant uses
        their profile and history to answer.
      </p>
    </div>
  );
}

function ChatArea() {
  const { data: petsData } = usePets();
  const pets = petsData?.data ?? [];

  const [selectedPetId, setSelectedPetId] = useState<number | null>(
    pets.length > 0 ? pets[0].id : null,
  );

  // If pets load after mount, pick the first one
  useEffect(() => {
    if (selectedPetId === null && pets.length > 0) {
      setSelectedPetId(pets[0].id);
    }
  }, [pets, selectedPetId]);

  const { turns, isSending, error, disclaimer, ask, reset } = useAssistant(selectedPetId);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, isSending]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = "auto";
      ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
    }
  }, [input]);

  const selectedPet = pets.find((p) => p.id === selectedPetId);

  const handleSubmit = async () => {
    const trimmed = input.trim();
    if (!trimmed || isSending || !selectedPetId) return;
    setInput("");
    await ask(trimmed);
    // Refocus textarea after sending
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleReset = () => {
    reset();
    setInput("");
  };

  const isNearLimit = input.length > MAX_QUESTION_LENGTH * 0.8;

  // Error message handling
  let errorMessage: string | null = null;
  if (error) {
    if (error instanceof ApiError && error.code === "ASSISTANT_UNAVAILABLE") {
      errorMessage = "The assistant is temporarily unavailable. Please try again in a moment.";
    } else {
      errorMessage = error.message || "Something went wrong. Please try again.";
    }
  }

  return (
    <div className={styles.page}>
      {/* Header with pet picker */}
      <div className={styles.header}>
        <div>
          <h1>Assistant</h1>
          <p className={styles.subtitle}>
            Ask questions about your pet's care and health.
          </p>
        </div>
        {pets.length > 0 && (
          <select
            className={styles.petSelect}
            value={selectedPetId ?? ""}
            onChange={(e) => setSelectedPetId(Number(e.target.value))}
            aria-label="Select a pet"
          >
            {pets.map((pet) => (
              <option key={pet.id} value={pet.id}>
                {pet.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {pets.length === 0 ? (
        <EmptyState
          title="No pets yet"
          description="Add a pet first, then you can ask the assistant questions about their care."
        />
      ) : (
        <div className={styles.chatContainer}>
          {/* Messages */}
          <div className={styles.messages} role="log" aria-live="polite">
            {turns.length === 0 && !isSending ? (
              <WelcomeState />
            ) : (
              <>
                {turns.map((turn, i) => (
                  <ChatMessage key={i} turn={turn} />
                ))}
                {isSending && <LoadingDots />}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Error banner */}
          {errorMessage && (
            <div className={styles.error} role="alert">
              {errorMessage}
            </div>
          )}

          {/* Disclaimer shown after first answer */}
          {disclaimer && turns.length > 0 && (
            <p className={styles.disclaimer}>{disclaimer}</p>
          )}

          {/* Reset conversation */}
          {turns.length > 0 && (
            <div>
              <button className={styles.resetButton} onClick={handleReset} type="button">
                Start new conversation
              </button>
              {selectedPet && (
                <span style={{ color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>
                  {" "}
                  · Talking about <strong>{selectedPet.name}</strong>
                </span>
              )}
            </div>
          )}

          {/* Input area */}
          <div className={styles.inputArea}>
            <textarea
              ref={textareaRef}
              className={styles.input}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                selectedPet
                  ? `Ask about ${selectedPet.name}…`
                  : "Select a pet to start asking questions…"
              }
              disabled={!selectedPetId || isSending}
              rows={1}
              aria-label="Type your question"
            />
            <Button
              className={styles.sendButton}
              variant="primary"
              size="sm"
              onClick={handleSubmit}
              disabled={!input.trim() || isSending || !selectedPetId}
              type="button"
            >
              Send
            </Button>
          </div>
          {input.length > 0 && (
            <p
              className={`${styles.charCount} ${isNearLimit ? styles.warning : ""}`}
              aria-live="polite"
            >
              {input.length}/{MAX_QUESTION_LENGTH}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * /assistant. Full chat screen: pick a pet, ask questions, see answers with disclaimer.
 */
export default function AssistantPage() {
  const { status, error, isLoading } = useAssistantStatus();

  if (isLoading) return <p role="status">Loading…</p>;

  if (error) {
    return <EmptyState title="Couldn't reach the assistant" description={error.message} />;
  }

  if (!status?.available) {
    return (
      <EmptyState
        title="The assistant is coming soon"
        description="Soon you'll be able to ask questions about your pet and get answers based on their profile and health history."
      />
    );
  }

  return <ChatArea />;
}
