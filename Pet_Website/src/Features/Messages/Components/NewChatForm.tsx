import { useEffect, useState } from "react";
import { startConversation, type EligiblePet } from "../Api/MessagesApi";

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
      <p className="text-sm text-gray-500 p-3">
        {isVet
          ? "No patients available to message yet."
          : "Assign a veterinarian to one of your pets to start a conversation."}
      </p>
    );
  }

  return (
    <form onSubmit={handleStart} className="p-3 border-b space-y-2">
      <label className="block text-xs font-medium text-gray-700">
        {isVet ? "Message Owner About Patient:" : "Message Vet About:"}
      </label>
      <select
        value={selectedPetId || eligiblePets[0]?.id}
        onChange={(e) => setSelectedPetId(Number(e.target.value))}
        className="w-full border rounded px-2 py-1.5 text-sm"
      >
        {eligiblePets.map((pet) => (
          <option key={pet.id} value={pet.id}>
            {isVet && pet.owner_name ? `${pet.name} (Owner: ${pet.owner_name})` : pet.name}
          </option>
        ))}
      </select>
      <input
        type="text"
        value={firstMessage}
        onChange={(e) => setFirstMessage(e.target.value)}
        placeholder="Opening message (optional)..."
        className="w-full border rounded px-2 py-1.5 text-sm"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="w-full py-1.5 bg-blue-600 text-white text-sm rounded disabled:opacity-50"
      >
        {submitting ? "Starting..." : isVet ? "+ New Owner Chat" : "+ New Vet Chat"}
      </button>
    </form>
  );
}