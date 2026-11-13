import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/Config/routes";
import { PetForm } from "../components/PetForm/PetForm";

export default function AddPetPage() {
  const navigate = useNavigate();
  return (
    <PetForm
      onSaved={(pet) => navigate(ROUTES.pet(pet.id))}
      onCancel={() => navigate(ROUTES.pets)}
    />
  );
}
