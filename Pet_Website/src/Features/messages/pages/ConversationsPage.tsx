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
import { Button, getButtonClassName } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { ROUTES } from "@/Config/routes";
import { PetPhoto } from "@/Features/pets/components/PetCard";
import { PET_CATEGORY_LABELS } from "@/Features/pets/types/pet.types";
import { VeterinarianIdentity } from "@/Features/care-team/components/VeterinarianCard/VeterinarianCard";
import { describeAge, describeSex } from "@/lib/utils/petFormat";
import { ConversationList } from "../components/ConversationList/ConversationList";
import { MessageBubble } from "../components/MessageBubble/MessageBubble";
import { useConversations } from "../hooks/useConversations";
import { previewConversations } from "../previewConversations";
import type { Conversation } from "../types/message.types";
import styles from "./ConversationsPage.module.css";

export default function ConversationsPage() {
  const live = useConversations();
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
  const bottomRef = useRef<HTMLDivElement>(null);
  const openedPet = useRef<string | null>(null);
  const list = preview ? samples : live.conversations;
  const selected = list.find((c) => c.id === selectedId) ?? null;
  const unreadCount = list.filter((c) => c.unread_count > 0).length;
  const filtered = list.filter(
    (c) =>
      (!unreadOnly || c.unread_count > 0) &&
      `${c.veterinarian.first_name} ${c.veterinarian.last_name} ${c.pet.name}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const draft = selected ? (drafts[selected.id] ?? "") : "";

  useEffect(() => {
    if (preview || live.status !== "ready") return;
    const petParam = params.get("pet");
    if (!petParam) {
      openedPet.current = null;
      return;
    }
    if (openedPet.current === petParam) return;
    const thread = live.conversations.find(
      (c) => c.pet.id === Number(petParam),
    );
    if (thread) {
      openedPet.current = petParam;
      setSelectedId(thread.id);
      setMobileThread(true);
      if (thread.unread_count > 0)
        live
          .markRead(thread.id)
          .catch(() =>
            setActionError("Couldn’t mark this conversation as read."),
          );
    }
  }, [params, preview, live.status, live.conversations, live.markRead]);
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
              {filtered.length ? (
                <ConversationList
                  conversations={filtered}
                  selectedId={selectedId}
                  onSelect={select}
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
                    <VeterinarianIdentity vet={selected.veterinarian} />
                  </header>
                  <details className={styles.mobileContext}>
                    <summary>About {selected.pet.name}</summary>
                    <PetContext conversation={selected} preview={preview} />
                  </details>
                  <div
                    className={styles.messages}
                    role="log"
                    aria-label={`Messages with Dr. ${selected.veterinarian.last_name}`}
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
                          veterinarianName={`Dr. ${selected.veterinarian.last_name}`}
                          preview={preview}
                        />
                      ))
                    ) : (
                      <p className={styles.subtitle}>
                        Start with a question or an update about{" "}
                        {selected.pet.name}.
                      </p>
                    )}
                    <div ref={bottomRef} />
                  </div>
                  <form className={styles.composer} onSubmit={submit}>
                    {actionError && (
                      <p role="alert" className={styles.sendError}>
                        {actionError}
                      </p>
                    )}
                    <label htmlFor="message-draft" className="visually-hidden">
                      Message to Dr. {selected.veterinarian.last_name}
                    </label>
                    <textarea
                      id="message-draft"
                      rows={3}
                      maxLength={2000}
                      value={draft}
                      disabled={sending}
                      onChange={(e) =>
                        setDrafts((values) => ({
                          ...values,
                          [selected.id]: e.target.value,
                        }))
                      }
                      placeholder={`Write a message to Dr. ${selected.veterinarian.last_name}…`}
                      aria-describedby="message-help"
                    />
                    <div className={styles.composerFooter}>
                      <p id="message-help">
                        {preview
                          ? "Preview only · sending is disabled"
                          : `${draft.length}/2000 · Drafts last until you leave this page`}
                      </p>
                      <Button
                        type="submit"
                        disabled={preview || sending || !draft.trim()}
                      >
                        <Send size={17} aria-hidden="true" />
                        {sending ? "Sending…" : "Send"}
                      </Button>
                    </div>
                  </form>
                </>
              ) : (
                <div className={styles.emptyThread}>
                  <MessageCircle
                    size={36}
                    strokeWidth={1.2}
                    aria-hidden="true"
                  />
                  <h2>A little conversation goes a long way.</h2>
                  <p>Select a conversation to see your care team’s messages.</p>
                </div>
              )}
            </section>
            {selected && (
              <aside className={styles.contextPanel}>
                <PetContext conversation={selected} preview={preview} />
              </aside>
            )}
          </div>
        )
      )}
    </div>
  );
}

function PetContext({
  conversation: { pet },
  preview,
}: {
  conversation: Conversation;
  preview: boolean;
}) {
  return (
    <div className={styles.petContext}>
      <p className={styles.eyebrow}>In this conversation</p>
      <PetPhoto
        src={pet.photo_url}
        name={pet.name}
        className={styles.petPhoto}
      />
      <h2>{pet.name}</h2>
      <p>
        {PET_CATEGORY_LABELS[pet.category]} · {pet.breed || pet.species}
      </p>
      <p>
        {[describeAge(pet.age), describeSex(pet.sex)]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {!preview && (
        <Link
          to={ROUTES.petHistory(pet.id)}
          className={getButtonClassName({ variant: "secondary", size: "sm" })}
        >
          <ClipboardList size={16} aria-hidden="true" />
          Health history
        </Link>
      )}
      <div className={styles.careNotes}>
        <h3>At-home care notes</h3>
        <Badge>Owner-entered</Badge>
        <p>{pet.diet || "No care notes added yet."}</p>
      </div>
      {preview && (
        <p className={styles.sampleHint}>
          Sample pet · No real medical records are linked.
        </p>
      )}
    </div>
  );
}
