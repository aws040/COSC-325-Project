import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/Config/Routes";
import { PetForm } from "../Components/PetForm/PetForm";

export default function AddPetPage() {
  const navigate = useNavigate();
  return (
    <PetForm
      onSaved={(pet) => navigate(ROUTES.pet(pet.id))}
      onCancel={() => navigate(ROUTES.pets)}
    />
  );
}
