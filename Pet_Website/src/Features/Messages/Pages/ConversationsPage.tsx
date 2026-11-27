import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ClipboardList,
  Info,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button, getButtonClassName } from "@/Components/UI/Button";
import { Badge, Card } from "@/Components/UI/Card";
import { ROUTES } from "@/Config/Routes";
import { useAuth } from "@/Features/Auth/Hooks/UseAuth";
import { PetPhoto } from "@/Features/Pets/Components/PetCard";
import { PET_CATEGORY_LABELS } from "@/Features/Pets/Types/Pet.types";
import {
  capitalizeName,
  describeAge,
  describeSex,
  formatVetName,
} from "@/Lib/Utils/PetFormat";
import { listEligiblePets, type EligiblePet } from "../Api/MessagesApi";
import { ConversationList } from "../Components/ConversationList/ConversationList";
import { MessageBubble } from "../Components/MessageBubble/MessageBubble";
import { NewChatForm } from "../Components/NewChatForm";
import { useConversations } from "../Hooks/UseConversations";
import { previewConversations } from "../PreviewConversations";
import type { Conversation } from "../Types/Message.types";
import styles from "./ConversationsPage.module.css";

export default function ConversationsPage() {
  const live = useConversations();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [preview, setPreview] = useState(false);
  const [samples, setSamples] = useState(previewConversations);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mobileThread, setMobileThread] = useState(false);
  const [query, setQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState("");
  const [eligiblePets, setEligiblePets] = useState<EligiblePet[]>([]);
  const userRole = user?.is_veterinarian ? "veterinarian" : "owner";
  const isVetViewer = !preview && userRole === "veterinarian";
  const bottomRef = useRef<HTMLDivElement>(null);
  const openedPet = useRef<string | null>(null);
  const refreshedNotification = useRef<string | null>(null);

  const list = preview ? samples : live.conversations;
  const selected = list.find((c) => c.id === selectedId) ?? null;
  const unreadCount = list.filter((c) => c.unread_count > 0).length;
  const filtered = list.filter(
    (c) => {
      return (
        (!unreadOnly || c.unread_count > 0) &&
        `${c.pet.name} ${c.owner_name} ${c.veterinarian.first_name} ${c.veterinarian.last_name}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      );
    },
  );
  const draft = selected ? (drafts[selected.id] ?? "") : "";
  const conversationPartnerName = selected
    ? isVetViewer
      ? selected.owner_name
      : formatVetName(
          selected.veterinarian.first_name,
          selected.veterinarian.last_name,
        )
    : "";

  useEffect(() => {
    const controller = new AbortController();
    listEligiblePets(controller.signal)
      .then((pets) => {
        setEligiblePets(pets);
      })
      .catch(() => {
        if (!controller.signal.aborted) setEligiblePets([]);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (preview || live.status !== "ready") return;
    const petParam = params.get("pet");
    const notificationParam = params.get("notification");
    if (!petParam) {
      openedPet.current = null;
      refreshedNotification.current = null;
      return;
    }
    const selectionKey = `${petParam}:${notificationParam ?? ""}`;
    if (
      notificationParam &&
      refreshedNotification.current !== selectionKey
    ) {
      refreshedNotification.current = selectionKey;
      live.reload();
      return;
    }
    if (openedPet.current === selectionKey) return;
    const thread = live.conversations.find(
      (c) => c.pet.id === Number(petParam),
    );
    if (thread) {
      openedPet.current = selectionKey;
      setSelectedId(thread.id);
      setMobileThread(true);
      if (thread.unread_count > 0 || notificationParam)
        live
          .markRead(thread.id)
          .catch(() =>
            setActionError("Couldn’t mark this conversation as read."),
          );
    }
  }, [
    params,
    preview,
    live.status,
    live.conversations,
    live.markRead,
    live.reload,
  ]);

  useEffect(() => {
    const container = bottomRef.current?.parentElement;
    if (container) container.scrollTop = container.scrollHeight;
  }, [selectedId, selected?.messages.length]);

  function select(conversation: Conversation) {
    setSelectedId(conversation.id);
    setMobileThread(true);
    setActionError("");
    if (conversation.unread_count > 0) {
      if (preview)
        setSamples((items) =>
          items.map((c) =>
            c.id === conversation.id ? { ...c, unread_count: 0 } : c,
          ),
        );
      else
        live
          .markRead(conversation.id)
          .catch(() =>
            setActionError(
              "Couldn’t mark this conversation as read. You can still read the messages below.",
            ),
          );
    }
  }

  function togglePreview() {
    setPreview((value) => !value);
    setSelectedId(null);
    setMobileThread(false);
    setQuery("");
    setUnreadOnly(false);
    setActionError("");
  }

  async function handleChatCreated(newConversationId: number) {
    await live.reload();
    setSelectedId(newConversationId);
    setMobileThread(true);
    setActionError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selected || preview || sending || !draft.trim()) return;
    const id = selected.id;
    setSending(true);
    setActionError("");
    try {
      await live.send(id, draft.trim());
      setDrafts((values) => ({ ...values, [id]: "" }));
    } catch (error) {
      setActionError(
        error instanceof Error
          ? `Message not sent. ${error.message}`
          : "Message not sent. Your draft is still here; please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={styles.page}>
      <header>
        <h1>A closer connection to care.</h1>
        <p className={styles.subtitle}>
          Routine questions, helpful updates, and a familiar care team.
        </p>
      </header>

      <p className={styles.notice}>
        <Info size={17} aria-hidden="true" />
        Messages are not for emergencies and may not be read right away. For
        urgent care, contact an emergency veterinarian.
      </p>

      {preview ? (
        <div className={styles.previewNotice}>
          <span>
            <strong>Sample conversations</strong> · Fictional preview. Nothing
            you type here will be sent or saved.
          </span>
          <Button variant="secondary" size="sm" onClick={togglePreview}>
            Exit preview
          </Button>
        </div>
      ) : live.status === "unavailable" || live.status === "error" ? (
        <Card className={styles.unavailable}>
          <div>
            <h2>
              {live.status === "unavailable"
                ? "Messaging isn’t available yet"
                : "Couldn’t load messages"}
            </h2>
            <p>
              {live.status === "unavailable"
                ? "You’ll be able to contact your connected care team here once messaging is available."
                : live.error}
            </p>
          </div>
          <div className={styles.actions}>
            <Button variant="secondary" onClick={live.reload}>
              Try again
            </Button>
            <Button onClick={togglePreview}>View sample conversations</Button>
          </div>
        </Card>
      ) : null}

      {!preview && live.status === "loading" ? (
        <p role="status">Loading conversations…</p>
      ) : (
        (preview || live.status === "ready") && (
          <div
            className={`${styles.workspace} ${mobileThread ? styles.threadOpen : ""}`}
          >
            <aside
              className={styles.listPanel}
              aria-label="Care team conversations"
            >
              <div className={styles.listHeader}>
                <h2>Care team</h2>
                <label className={styles.search}>
                  <Search size={16} aria-hidden="true" />
                  <span className="visually-hidden">Search conversations</span>
                  <input
                    type="search"
                    placeholder="Search conversations"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <div
                  className={styles.filters}
                  role="group"
                  aria-label="Filter conversations"
                >
                  <button
                    type="button"
                    aria-pressed={!unreadOnly}
                    onClick={() => setUnreadOnly(false)}
                  >
                    All ({list.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={unreadOnly}
                    onClick={() => setUnreadOnly(true)}
                  >
                    Unread ({unreadCount})
                  </button>
                </div>
              </div>

              {!preview && (
                <NewChatForm
                  userRole={userRole}
                  pets={eligiblePets}
                  onCreated={handleChatCreated}
                />
              )}

              {filtered.length ? (
                <ConversationList
                  conversations={filtered}
                  selectedId={selectedId}
                  onSelect={select}
                  isVeterinarian={isVetViewer}
                />
              ) : (
                <div className={styles.empty}>
                  <MessageCircle
                    size={28}
                    strokeWidth={1.4}
                    aria-hidden="true"
                  />
                  <h3>
                    {list.length
                      ? "No matching conversations"
                      : "No conversations yet"}
                  </h3>
                  <p>
                    {list.length
                      ? "Try another name or show all conversations."
                      : "Conversations with your connected veterinarian will appear here."}
                  </p>
                  {(query || unreadOnly) && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setQuery("");
                        setUnreadOnly(false);
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                </div>
              )}

              <p className={styles.privacy}>
                <ShieldCheck size={17} aria-hidden="true" />
                {preview
                  ? "This preview uses fictional pets and veterinarians."
                  : "Conversations are shared with your connected veterinary care team."}
              </p>
            </aside>

            <section className={styles.thread} aria-label="Conversation">
              {selected ? (
                <>
                  <header className={styles.threadHeader}>
                    <Button
                      variant="ghost"
                      className={styles.back}
                      onClick={() => setMobileThread(false)}
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft size={20} />
                    </Button>
                    <div className={styles.conversationIdentity}>
                      <h2>{capitalizeName(selected.pet.name)}</h2>
                      <p>{conversationPartnerName}</p>
                    </div>
                  </header>

                  <details className={styles.mobileContext}>
                    <summary>About {selected.pet.name}</summary>
                    <p>
                      <ClipboardList size={16} aria-hidden="true" />
                      Conversation about {selected.pet.name}.
                    </p>
                  </details>

                  <div
                    className={styles.messages}
                    role="log"
                    aria-label={`Messages with ${conversationPartnerName}`}
                    aria-live="polite"
                  >
                    <p className={styles.dateLabel}>
                      {preview
                        ? "Sample conversation · October 2026"
                        : `About ${selected.pet.name}`}
                    </p>
                    {selected.messages.length ? (
                      selected.messages.map((m) => (
                        <MessageBubble
                          key={m.id}
                          message={m}
                          senderName={conversationPartnerName}
                          preview={preview}
                        />
                      ))
                    ) : (
                      <p className={styles.emptyMessages}>No messages yet.</p>
                    )}
                    <div ref={bottomRef} />
                  </div>

                  {actionError && (
                    <p className={styles.actionError} role="alert">
                      {actionError}
                    </p>
                  )}

                  <form className={styles.composer} onSubmit={submit}>
                    <label className={styles.messageInput}>
                      <span className="visually-hidden">Write a message</span>
                      <textarea
                        value={draft}
                        onChange={(event) =>
                          setDrafts((values) => ({
                            ...values,
                            [selected.id]: event.target.value,
                          }))
                        }
                        placeholder="Write a message"
                        rows={2}
                        disabled={preview || sending}
                      />
                    </label>
                    <Button
                      type="submit"
                      disabled={preview || sending || !draft.trim()}
                    >
                      <Send size={17} aria-hidden="true" />
                      {sending ? "Sending…" : "Send"}
                    </Button>
                  </form>
                </>
              ) : (
                <div className={styles.emptyThread}>Select a conversation.</div>
              )}
            </section>
          </div>
        )
      )}
    </div>
  );
}