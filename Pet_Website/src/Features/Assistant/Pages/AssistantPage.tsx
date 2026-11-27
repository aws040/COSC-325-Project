import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Sparkles, MessageSquare, Plus, Trash2, ChevronLeft, Bot, Clock, ChevronDown } from "lucide-react";
import { EmptyState } from "@/Components/Feedback/EmptyState";
import { Button } from "@/Components/UI/Button";
import { useAssistant, loadSelectedPetId, saveSelectedPetId } from "@/Features/Assistant/Hooks/UseAssistant";
import { useAuth } from "@/Features/Auth/Hooks/UseAuth";
import { usePets } from "@/Features/Pets/Hooks/UsePets";
import { MAX_QUESTION_LENGTH } from "@/Features/Assistant/Types/Assistant.types";
import type { ChatTurn, ConversationItem } from "@/Features/Assistant/Types/Assistant.types";
import { ApiError } from "@/Lib/Api/Clients";
import { capitalizeName } from "@/Lib/Utils/PetFormat";
import styles from "./AssistantPage.module.css";

const ReactMarkdown = lazy(() => import("react-markdown"));

function getInitials(user: { first_name: string; last_name: string } | null): string {
  if (!user) return "U";
  const first = user.first_name.trim().charAt(0).toUpperCase();
  const last = user.last_name.trim().charAt(0).toUpperCase();
  return (first + last).slice(0, 2);
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <Suspense fallback={<>{content}</>}>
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
        {content}
      </ReactMarkdown>
    </Suspense>
  );
}

function ChatMessage({ turn, initials }: { turn: ChatTurn; initials: string }) {
  const isUser = turn.role === "user";
  return (
    <div className={`${styles.message} ${isUser ? styles.user : ""}`}>
      <div className={styles.avatar}>
        {isUser ? (
          <span className={styles.avatarInitial}>{initials}</span>
        ) : (
          <Bot size={14} strokeWidth={2} aria-hidden="true" />
        )}
      </div>
      <div className={styles.messageContent}>
        <div className={styles.body}>
          {isUser ? (
            <span>{turn.content}</span>
          ) : (
            <MarkdownContent content={turn.content} />
          )}
        </div>
        {turn.timestamp && (
          <div className={styles.timestamp}>
            <Clock size={10} aria-hidden="true" />
            {formatTime(turn.timestamp)}
          </div>
        )}
      </div>
    </div>
  );
}

function formatTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function formatConversationDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function LoadingDots() {
  return (
    <div className={`${styles.message} ${styles.loading}`}>
      <div className={styles.avatar}>
        <Bot size={14} strokeWidth={2} aria-hidden="true" />
      </div>
      <div className={styles.messageContent}>
        <div className={styles.loadingDots}>
          <span className={styles.dot} />
          <span className={styles.dot} />
          <span className={styles.dot} />
          <span>Thinking…</span>
        </div>
      </div>
    </div>
  );
}

const SUGGESTIONS = [
  "What should I feed my pet?",
  "How often should I exercise them?",
  "What are signs of illness?",
];

function WelcomeState({ onSuggestion }: { onSuggestion: (text: string) => void }) {
  return (
    <div className={styles.welcome}>
      <div className={styles.welcomeIcon}>
        <Sparkles size={48} strokeWidth={1.4} aria-hidden="true" />
      </div>
      <h2>Ask about your pet</h2>
      <p>
        Pick a pet above, then ask anything about their care, diet, or health. The assistant uses
        their profile and history to answer.
      </p>
      <div className={styles.suggestions}>
        {SUGGESTIONS.map((text) => (
          <button
            key={text}
            className={styles.suggestionChip}
            onClick={() => onSuggestion(text)}
            type="button"
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function ConversationSidebar({
  conversations,
  activeId,
  onSelect,
  onCreate,
  onDelete,
  isOpen,
  onToggle,
}: {
  conversations: ConversationItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const petConversations = conversations
    .filter((c) => c.id && c.turns.length > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <>
      {/* Mobile toggle button */}
      <button
        className={styles.sidebarToggle}
        onClick={onToggle}
        aria-label={isOpen ? "Close sidebar" : "Open conversation history"}
      >
        {isOpen ? <ChevronLeft size={20} /> : <MessageSquare size={20} />}
      </button>

      <div className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.sidebarHeader}>
          <h3>Conversations</h3>
          <button
            className={styles.newConversationBtn}
            onClick={onCreate}
            title="New conversation"
            aria-label="Start new conversation"
          >
            <Plus size={18} />
          </button>
        </div>

        {petConversations.length === 0 ? (
          <p className={styles.noConversations}>No conversations yet. Start chatting!</p>
        ) : (
          <div className={styles.conversationList}>
            {petConversations.map((conv) => (
              <div
                key={conv.id}
                className={`${styles.conversationItem} ${conv.id === activeId ? styles.active : ""}`}
                onClick={() => onSelect(conv.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(conv.id);
                  }
                }}
              >
                <div className={styles.conversationItemHeader}>
                  <span className={styles.conversationTitle}>{conv.title}</span>
                  <button
                    className={styles.deleteBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(conv.id);
                    }}
                    title="Delete conversation"
                    aria-label={`Delete conversation: ${conv.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className={styles.conversationMeta}>
                  <span>{capitalizeName(conv.petName)}</span>
                  <span className={styles.conversationDate}>
                    {formatConversationDate(conv.updatedAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Overlay for mobile */}
      {isOpen && <div className={styles.sidebarOverlay} onClick={onToggle} />}
    </>
  );
}

function ChatArea() {
  const { data: petsData } = usePets();
  const pets = petsData?.data ?? [];
  const { user } = useAuth();
  const initials = getInitials(user);
  const [selectedPetId, setSelectedPetId] = useState<number | null>(
    pets.length > 0 ? pets[0].id : null,
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [petDropdownOpen, setPetDropdownOpen] = useState(false);
  const petDropdownRef = useRef<HTMLDivElement>(null);

  // Close pet dropdown when clicking outside
  useEffect(() => {
    if (!petDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (petDropdownRef.current && !petDropdownRef.current.contains(e.target as Node)) {
        setPetDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [petDropdownOpen]);

  // Restore saved pet selection after pets load
  useEffect(() => {
    if (pets.length > 0) {
      const saved = loadSelectedPetId();
      if (saved && pets.some((p) => p.id === saved)) {
        setSelectedPetId(saved);
      }
    }
  }, [pets]);

  // Save selected pet ID when it changes
  useEffect(() => {
    saveSelectedPetId(selectedPetId);
  }, [selectedPetId]);

  // If pets load after mount, pick the first one
  useEffect(() => {
    if (selectedPetId === null && pets.length > 0) {
      setSelectedPetId(pets[0].id);
    }
  }, [pets, selectedPetId]);

  const {
    turns, isSending, error, disclaimer, ask, reset,
    conversations, activeConversationId,
    createConversation, deleteConversation, switchConversation,
  } = useAssistant(selectedPetId);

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
    // Ensure there's an active conversation
    if (!activeConversationId) {
      const petName = selectedPet?.name ?? "Pet";
      createConversation(petName);
      // Small delay to let state update
      await new Promise((r) => setTimeout(r, 0));
    }
    await ask(trimmed);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleNewConversation = () => {
    const petName = selectedPet?.name ?? "Pet";
    createConversation(petName);
    setInput("");
  };

  const handleReset = () => {
    reset();
    setInput("");
  };

  const handleSuggestion = async (text: string) => {
    if (!selectedPetId || isSending) return;
    // Ensure there's an active conversation
    if (!activeConversationId) {
      const petName = selectedPet?.name ?? "Pet";
      createConversation(petName);
      await new Promise((r) => setTimeout(r, 0));
    }
    await ask(text);
    textareaRef.current?.focus();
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
        <div className={styles.headerLeft}>
          <h1 className={styles.headerTitle}>
            <Sparkles size={22} strokeWidth={2} aria-hidden="true" className={styles.headerIcon} />
            Assistant
          </h1>
          <p className={styles.subtitle}>
            Ask questions about your pet's care and health.
          </p>
        </div>
        <div className={styles.headerRight}>
          {pets.length > 0 && (
            <div className={styles.petDropdown} ref={petDropdownRef}>
              <button
                className={styles.petDropdownBtn}
                onClick={() => setPetDropdownOpen((o) => !o)}
                aria-label="Select a pet"
                aria-expanded={petDropdownOpen}
              >
                <span className={styles.petDropdownLabel}>{selectedPet ? capitalizeName(selectedPet.name) : "Select a pet"}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {petDropdownOpen && (
                <div className={styles.petDropdownMenu}>
                  {pets.map((pet) => (
                    <button
                      key={pet.id}
                      className={`${styles.petDropdownItem} ${pet.id === selectedPetId ? styles.petDropdownItemActive : ""}`}
                      onClick={() => {
                        setSelectedPetId(pet.id);
                        setPetDropdownOpen(false);
                      }}
                      type="button"
                    >
                      {capitalizeName(pet.name)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {pets.length === 0 ? (
        <EmptyState
          title="No pets yet"
          description="Add a pet first, then you can ask the assistant questions about their care."
        />
      ) : (
        <div className={styles.layout}>
          {/* Sidebar */}
          <ConversationSidebar
            conversations={conversations}
            activeId={activeConversationId}
            onSelect={(id) => {
              switchConversation(id);
              setSidebarOpen(false);
            }}
            onCreate={handleNewConversation}
            onDelete={deleteConversation}
            isOpen={sidebarOpen}
            onToggle={() => setSidebarOpen((open) => !open)}
          />

          {/* Main chat area */}
          <div className={styles.chatContainer}>
            {/* Messages */}
            <div className={styles.messages} role="log" aria-live="polite">
              {turns.length === 0 && !isSending ? (
                <WelcomeState onSuggestion={handleSuggestion} />
              ) : (
                <>
                  {turns.map((turn, i) => (
                    <ChatMessage key={i} turn={turn} initials={initials} />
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

            {/* New conversation button */}
            {turns.length > 0 && (
              <div className={styles.conversationControls}>
                <button className={styles.resetButton} onClick={handleReset} type="button">
                  Start new conversation
                </button>
                {selectedPet && (
                  <span className={styles.talkingAbout}>
                    Talking about <strong>{capitalizeName(selectedPet.name)}</strong>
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
                    ? `Ask about ${capitalizeName(selectedPet.name)}…`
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
        </div>
      )}
    </div>
  );
}

/**
 * /assistant. Full chat screen: pick a pet, ask questions, see answers with disclaimer.
 */
export default function AssistantPage() {
  return <ChatArea />;
}
