import type { Conversation } from "./Types/Message.types";

// Fictional UI preview only. Never merged with an account's conversations or submitted.
export const previewConversations: Conversation[] = [
  {
    id: -1,
    veterinarian: {
      id: -1,
      first_name: "Elena",
      last_name: "Rivera",
      clinic_name: "Willow Veterinary",
      specialty: "Exotic animal care",
    },
    owner_name: "Amelia Chen",
    pet: {
      id: -1,
      name: "Juniper",
      category: "reptile",
      species: "Ball Python",
      breed: null,
      age: { years: 3, months: 6 },
      sex: "female",
      photo_url: null,
      diet: "Feeding and enclosure readings logged at home. Gentle, slow handling.",
    },
    unread_count: 1,
    messages: [
      {
        id: -1,
        sender: "care_team",
        body: "Hi Amelia, ahead of Juniper’s visit next Thursday, do you have a feeding log and recent enclosure readings?",
        sent_at: "2026-10-23T16:35:00Z",
      },
      {
        id: -2,
        sender: "you",
        body: "Yes, I’ve been keeping both. Should I bring a printout or is a photo okay?",
        sent_at: "2026-10-23T16:38:00Z",
      },
      {
        id: -3,
        sender: "care_team",
        body: "Please bring Juniper’s feeding and enclosure notes to her routine care visit. A photo is fine; we can review them together.",
        sent_at: "2026-10-23T16:42:00Z",
      },
    ],
  },
  {
    id: -2,
    veterinarian: {
      id: -2,
      first_name: "Sarah",
      last_name: "Chen",
      clinic_name: "Willow Veterinary",
      specialty: "Companion animal care",
    },
    owner_name: "Jordan Lee",
    pet: {
      id: -2,
      name: "Miso",
      category: "dog",
      species: "Dog",
      breed: "Golden Retriever",
      age: { years: 4, months: 2 },
      sex: "male",
      photo_url: null,
      diet: "Bring current food details to the next visit.",
    },
    unread_count: 1,
    messages: [
      {
        id: -4,
        sender: "care_team",
        body: "We’re looking forward to seeing Miso on Monday. Bring his current food details and any questions for your care team.",
        sent_at: "2026-10-22T23:15:00Z",
      },
    ],
  },
];
