import { useEffect, useState } from "react";
import { Button } from "@/Components/UI/Button";
import { Select } from "@/Components/UI/Select";
import { startConversation, type EligiblePet } from "../Api/MessagesApi";
import styles from "./NewChatForm.module.css";

interface NewChatFormProps {
  userRole: "owner" | "veterinarian";
  pets: EligiblePet[];
  onCreated: (conversationId: number) => void;
}

export function NewChatForm({ userRole, pets, onCreated }: NewChatFormProps) {
  const isVet = userRole === "veterinarian" || pets[0]?.role === "veterinarian";

  const eligiblePets = isVet
    ? pets
    : pets.filter((p) => Boolean(p.veterinarian_id));

  const [selectedPetId, setSelectedPetId] = useState<number>(0);
  const [firstMessage, setFirstMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (
      eligiblePets.length > 0 &&
      !eligiblePets.some((pet) => pet.id === selectedPetId)
    ) {
      setSelectedPetId(eligiblePets[0].id);
    }
  }, [eligiblePets, selectedPetId]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPetId = selectedPetId || eligiblePets[0]?.id;
    if (!targetPetId) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await startConversation(targetPetId, firstMessage.trim() || undefined);
      setFirstMessage("");
      onCreated(res.id);
    } catch {
      setError(
        isVet
          ? "Could not start chat with this pet owner."
          : "Could not start chat. Make sure your pet has an assigned vet."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (eligiblePets.length === 0) {
    return (
      <p className={styles.empty}>
        {isVet
          ? "No patients available to message yet."
          : "Assign a veterinarian to one of your pets to start a conversation."}
      </p>
    );
  }

  return (
    <form onSubmit={handleStart} className={styles.form}>
      <label className={styles.label} htmlFor="new-chat-pet">
        {isVet ? "Message Owner About Patient:" : "Message Vet About:"}
      </label>
      <Select
        id="new-chat-pet"
        value={String(selectedPetId || eligiblePets[0]?.id)}
        onChange={(value) => setSelectedPetId(Number(value))}
        options={eligiblePets.map((pet) => ({
          value: String(pet.id),
          label: isVet && pet.owner_name ? `${pet.name} (Owner: ${pet.owner_name})` : pet.name,
        }))}
        fullWidth
        portalMenu
        variant="field"
      />
      <input
        id="new-chat-message"
        type="text"
        value={firstMessage}
        onChange={(e) => setFirstMessage(e.target.value)}
        placeholder="Opening message (optional)..."
        className={styles.field}
      />
      {error && <p className={styles.error} role="alert">{error}</p>}
      <Button
        type="submit"
        disabled={submitting}
        size="sm"
        className={styles.submit}
      >
        {submitting ? "Starting..." : isVet ? "+ New Owner Chat" : "+ New Vet Chat"}
      </Button>
    </form>
  );
}