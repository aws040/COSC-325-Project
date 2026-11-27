import { useState, useEffect } from "react";
import { Bell, HeartHandshake, MessageSquare, Plus, Calendar, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Card } from "@/Components/UI/Card";
import { getButtonClassName } from "@/Components/UI/Button";
import { ROUTES } from "@/Config/Routes";
import { useAuth } from "@/Features/Auth/Hooks/UseAuth";
import { PetPhoto } from "@/Features/Pets/Components/PetCard";
import { usePets } from "@/Features/Pets/Hooks/UsePets";
import { usePatients } from "@/Features/Patients/Hooks/UsePatients";
import { PET_CATEGORY_LABELS } from "@/Features/Pets/Types/Pet.types";
import type { Pet } from "@/Features/Pets/Types/Pet.types";
import { capitalizeName, describeAge, formatVetName } from "@/Lib/Utils/PetFormat";
import { listAppointments } from "@/Features/Appointments/Api/AppointmentsApi";
import type { Appointment } from "@/Features/Appointments/Types/Appointment.types";
import { listConversations } from "@/Features/Messages/Api/MessagesApi";
import type { Conversation } from "@/Features/Messages/Types/Message.types";
import { usePageTitle } from "@/Components/Layout/PageShell/UsePageTitle";
import styles from "./OverviewPage.module.css";

function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(date);
}

function formatTimeAgo(sentAt: string): string {
  const now = new Date();
  const sent = new Date(sentAt);
  const diffMs = now.getTime() - sent.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d`;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(sent);
}

function CompanionCard({ petId, name, category, species, breed, age, withYouSince, photoUrl }: {
  petId: number;
  name: string;
  category: string;
  species: string;
  breed: string | null;
  age: { years: number; months: number } | null;
  withYouSince: string | null;
  photoUrl: string | null;
}) {
  return (
    <Link to={ROUTES.pet(petId)} className={styles.companionCard}>
      <PetPhoto src={photoUrl} name={name} className={styles.companionPhoto} />
      <div className={styles.companionBody}>
        <h2>{name}</h2>
        <p>
          {[PET_CATEGORY_LABELS[category as keyof typeof PET_CATEGORY_LABELS] || category, breed || species].join(" · ")}
        </p>
        <p className={styles.companionDetail}>
          {[
            age ? describeAge(age) : undefined,
            withYouSince && `With you since ${withYouSince.slice(0, 4)}`,
          ].filter(Boolean).join(" · ") || "A member of your household"}
        </p>
        <span className={styles.viewProfile}>
          View profile <ArrowUpRight size={14} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

function NextAppointmentCard({ appointment }: { appointment: Appointment }) {
  const date = new Date(appointment.starts_at);
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: appointment.time_zone,
      ...options,
    }).format(date);
  const end = new Intl.DateTimeFormat("en-US", {
    timeZone: appointment.time_zone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(appointment.ends_at));

  return (
    <Card className={styles.appointmentCard}>
      <div className={styles.appointmentRow}>
        <time className={styles.appointmentDate} dateTime={appointment.starts_at}>
          <span>{format({ month: "short" })}</span>
          <strong>{format({ day: "numeric" })}</strong>
        </time>
        <div className={styles.appointmentVisit}>
          <h3>{appointment.title}</h3>
          <p>
            {format({ hour: "numeric", minute: "2-digit" })}–{end}
          </p>
          <p className={styles.muted}>{appointment.location}</p>
        </div>
        <Badge tone={appointment.status === "pending" || appointment.status === "cancelled" ? "peach" : "sage"}>
          {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
        </Badge>
      </div>
      <div className={styles.appointmentFooter}>
        <div className={styles.appointmentVet}>
          <div className={styles.vetAvatar}>
            {capitalizeName(appointment.veterinarian.first_name).charAt(0)}{capitalizeName(appointment.veterinarian.last_name).charAt(0)}
          </div>
          <div>
            <p className={styles.vetName}>
              {formatVetName(appointment.veterinarian.first_name, appointment.veterinarian.last_name)}
            </p>
            <p className={styles.muted}>{appointment.veterinarian.clinic_name}</p>
          </div>
        </div>
        {appointment.notes && (
          <p className={styles.appointmentNotes}>
            {appointment.notes}
          </p>
        )}
        <Link
          to={ROUTES.appointments}
          className={getButtonClassName({ variant: "secondary", size: "sm" })}
        >
          View details
        </Link>
      </div>
    </Card>
  );
}

function MessagePreviewItem({ conversation }: { conversation: Conversation }) {
  const lastMessage = conversation.messages[conversation.messages.length - 1];
  if (!lastMessage) return null;

  return (
    <Link to={`${ROUTES.messages}#${conversation.id}`} className={styles.messageItem}>
      <div className={styles.messageHeader}>
        <div className={styles.messageVetInfo}>
          <p className={styles.messageVetName}>
            {formatVetName(conversation.veterinarian.first_name, conversation.veterinarian.last_name)} · {capitalizeName(conversation.pet.name)}
          </p>
          <p className={styles.messagePreview}>{lastMessage.body}</p>
        </div>
        <div className={styles.messageMeta}>
          <span className={styles.messageTime}>{formatTimeAgo(lastMessage.sent_at)}</span>
          {conversation.unread_count > 0 && (
            <Badge tone="sage">{conversation.unread_count} unread</Badge>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function OverviewPage() {
  usePageTitle(null);
  const { user } = useAuth();
  const firstName = user?.first_name ?? "";
  const isVet = user?.is_veterinarian === true;
  const petsHook = isVet ? { data: null, isLoading: false } : usePets(1);
  const patientsHook = isVet ? usePatients(1, 100) : { data: null, isLoading: false };
  const { data: petsData, isLoading: petsLoading } = petsHook;
  const { data: patientsData, isLoading: patientsLoading } = patientsHook;
  const [nextAppointment, setNextAppointment] = useState<Appointment | null>(null);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);

  useEffect(() => {
    const ctrl = new AbortController();
    listAppointments({ limit: 1 }, ctrl.signal)
      .then((page) => {
        if (page.data.length > 0) setNextAppointment(page.data[0]);
      })
      .catch(() => {})
      .finally(() => setAppointmentsLoading(false));
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    listConversations(ctrl.signal)
      .then((res) => {
        setConversations(res.data);
      })
      .catch(() => {
        setConversations([]);
      })
      .finally(() => setConversationsLoading(false));
    return () => ctrl.abort();
  }, []);

  const today = new Date();
  const petsOrPatients: Pet[] | null = isVet ? patientsData?.data ?? null : petsData?.data ?? null;
  const loading = isVet ? patientsLoading : petsLoading;
  const totalItems = isVet ? patientsData?.total ?? 0 : petsData?.total ?? 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.date}>{formatDate(today)}</p>
          <h1>
            {greeting(today.getHours())}, {capitalizeName(firstName)}.
          </h1>
          <p className={styles.subtitle}>
            {isVet
              ? "Your patients and schedule at a glance."
              : "A little care, a little connection. Here's your household at a glance."}
          </p>
        </div>
        <div className={styles.headerActions}>
          {!isVet && (
            <Link to={ROUTES.addPet} className={getButtonClassName({ variant: "primary", size: "sm" })}>
              <Plus size={16} aria-hidden="true" />
              Add Pet
            </Link>
          )}
          <button className={styles.notificationBtn} aria-label="Notifications">
            <Bell size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      <section className={styles.section} aria-label={isVet ? "Your patients" : "Your companions"}>
        <div className={styles.sectionHeader}>
          <h2>{isVet ? "Your patients" : "Your companions"}</h2>
          {totalItems > 0 && (
            <p>
              {totalItems} {totalItems === 1 ? (isVet ? "patient" : "pet") : (isVet ? "patients" : "pets")}
              {isVet ? " assigned to you" : " in your household"}
            </p>
          )}
        </div>

        {loading ? (
          <p role="status">Loading…</p>
        ) : petsOrPatients?.length ? (
          <div className={styles.companionsGrid}>
            {petsOrPatients.map((pet) => (
              <CompanionCard
                key={pet.id}
                petId={pet.id}
                name={capitalizeName(pet.name)}
                category={pet.category}
                species={pet.species}
                breed={pet.breed}
                age={pet.age}
                withYouSince={pet.with_you_since}
                photoUrl={pet.photo_url}
              />
            ))}
          </div>
        ) : (
          <Card className={styles.emptyCard}>
            <p className={styles.muted}>
              {isVet
                ? "No patients assigned yet. Patients will appear here when connected."
                : "Add your first companion to get started."}
            </p>
            {!isVet && (
              <Link to={ROUTES.addPet} className={getButtonClassName({ variant: "primary", size: "sm" })}>
                <Plus size={16} aria-hidden="true" />
                Add your first pet
              </Link>
            )}
          </Card>
        )}
      </section>

      <div className={styles.twoColumns}>
        <section className={styles.section} aria-label="Next appointment">
          <div className={styles.sectionHeader}>
            <h3>Next appointment</h3>
            <Link to={ROUTES.appointments} className={styles.viewAll}>
              View all →
            </Link>
          </div>

          {appointmentsLoading ? (
            <p role="status">Loading…</p>
          ) : nextAppointment ? (
            <NextAppointmentCard appointment={nextAppointment} />
          ) : (
            <Card className={styles.emptyCard}>
              <p className={styles.muted}>
                {isVet ? "No upcoming appointments." : "No upcoming appointments scheduled."}
              </p>
              {!isVet && (
                <Link to={ROUTES.appointments} className={getButtonClassName({ variant: "secondary", size: "sm" })}>
                  <Calendar size={16} aria-hidden="true" />
                  Schedule a visit
                </Link>
              )}
            </Card>
          )}
        </section>

        <section className={styles.section} aria-label="Messages">
          <div className={styles.sectionHeader}>
            <h3>{isVet ? "From pet owners" : "From your care team"}</h3>
            <Link to={ROUTES.messages} className={styles.viewAll}>
              {isVet ? "View all" : "Open messages"} →
            </Link>
          </div>

          {conversationsLoading ? (
            <p role="status">Loading…</p>
          ) : conversations.length > 0 ? (
            <Card className={styles.messagesCard}>
              {conversations.slice(0, 3).map((conv) => (
                <MessagePreviewItem key={conv.id} conversation={conv} />
              ))}
            </Card>
          ) : (
            <Card className={styles.emptyCard}>
              <p className={styles.muted}>
                {isVet
                  ? "No messages yet."
                  : "No messages yet. Your care team will appear here."}
              </p>
            </Card>
          )}
        </section>
      </div>

      <Card tone="tint" className={styles.callout}>
        <HeartHandshake size={28} strokeWidth={1.5} aria-hidden="true" />
        <div>
          <h3>
            {isVet
              ? "Clear communication, better outcomes."
              : "Good care starts with a conversation."}
          </h3>
          <p className={styles.muted}>
            {isVet
              ? "Keep pet owners informed and connected between visits."
              : "Plan a visit or check in with a connected veterinarian."}
          </p>
        </div>
        <div className={styles.calloutActions}>
          {!isVet && (
            <>
              <Link
                to={ROUTES.messages}
                className={getButtonClassName({ variant: "secondary", size: "sm" })}
              >
                <MessageSquare size={16} aria-hidden="true" />
                Message Vet
              </Link>
              <Link
                to={ROUTES.appointments}
                className={getButtonClassName({ variant: "primary", size: "sm" })}
              >
                <Calendar size={16} aria-hidden="true" />
                Schedule Appointment
              </Link>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
