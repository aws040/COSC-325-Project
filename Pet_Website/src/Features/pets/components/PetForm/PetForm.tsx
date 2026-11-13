import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
} from "react";
import { Camera, Check, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeading } from "@/components/ui/card";
import { ApiError } from "@/lib/api/clients";
import { todayISO } from "@/Features/health-history/historyFormat";
import {
  createPet,
  listVeterinarians,
  updatePet,
  uploadPetPhoto,
} from "../../api/petsApi";
import {
  PET_CATEGORIES,
  PET_CATEGORY_LABELS,
  type Pet,
  type PetCreate,
  type PetCategory,
  type Sex,
  type VetBrief,
} from "../../types/pet.types";
import { PetPhoto } from "../PetCard";
import pageStyles from "../../pages/PetsPage.module.css";
import styles from "./PetForm.module.css";

type Values = {
  name: string;
  category: PetCategory;
  species: string;
  breed: string;
  scientific_name: string;
  sex: Sex;
  date_of_birth: string;
  date_of_birth_is_estimate: boolean;
  with_you_since: string;
  weight_kg: string;
  weight_recorded_on: string;
  microchip_number: string;
  diet: string;
  allergies: string;
  medications: string;
};
function initialValues(pet?: Pet): Values {
  return {
    name: pet?.name ?? "",
    category: pet?.category ?? "dog",
    species: pet?.species ?? "",
    breed: pet?.breed ?? "",
    scientific_name: pet?.scientific_name ?? "",
    sex: pet?.sex ?? "unknown",
    date_of_birth: pet?.date_of_birth ?? "",
    date_of_birth_is_estimate: pet?.date_of_birth_is_estimate ?? false,
    with_you_since: pet?.with_you_since ?? "",
    weight_kg: pet?.weight_kg?.toString() ?? "",
    weight_recorded_on: pet?.weight_recorded_on ?? "",
    microchip_number: pet?.microchip_number ?? "",
    diet: pet?.diet ?? "",
    allergies: pet?.allergies ?? "",
    medications: pet?.medications ?? "",
  };
}

export function PetForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial?: Pet;
  onSaved: (pet: Pet) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState(() => initialValues(initial));
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  // Keep the created ID if the separate photo upload fails: retry must never create a second pet.
  const [savedPet, setSavedPet] = useState<Pet | null>(null);
  const [vet, setVet] = useState<VetBrief | null>(
    initial?.veterinarian ?? null,
  );
  const [vetQuery, setVetQuery] = useState("");
  const [vets, setVets] = useState<VetBrief[]>([]);
  const [vetState, setVetState] = useState("idle");
  const [vetRevision, setVetRevision] = useState(0);
  const errorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const today = todayISO();
  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    const controller = new AbortController();
    setVetState("loading");
    const timer = window.setTimeout(() => {
      listVeterinarians(vetQuery.trim(), controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) {
            setVets(result.data);
            setVetState("ready");
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setVetState("error");
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [vetQuery, vetRevision]);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const input = (
    key: Exclude<
      keyof Values,
      "date_of_birth_is_estimate" | "category" | "sex"
    >,
    label: string,
    props: InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div className={styles.field}>
      <label htmlFor={`pet-${key}`}>{label}</label>
      <input
        id={`pet-${key}`}
        name={key}
        value={values[key]}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={Boolean(fieldErrors[key])}
        aria-describedby={fieldErrors[key] ? `${key}-error` : undefined}
        {...props}
      />
      {fieldErrors[key] && (
        <span id={`${key}-error`} className={styles.fieldError}>
          {fieldErrors[key]}
        </span>
      )}
    </div>
  );

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || photoError) return;
    const errors: Record<string, string> = {};
    if (!values.name.trim()) errors.name = "Enter your pet’s name.";
    if (!values.species.trim())
      errors.species = "Enter a species or common name.";
    if (
      values.microchip_number.trim() &&
      !/^[0-9]{9,15}$/.test(values.microchip_number.replace(/[\s-]/g, ""))
    )
      errors.microchip_number =
        "Enter 9 to 15 digits; spaces and dashes are allowed.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setError("Please check the highlighted fields.");
      return;
    }
    setSaving(true);
    setError("");
    const body: PetCreate = {
      ...values,
      name: values.name.trim(),
      species: values.species.trim(),
      date_of_birth: values.date_of_birth || null,
      date_of_birth_is_estimate: Boolean(
        values.date_of_birth && values.date_of_birth_is_estimate,
      ),
      with_you_since: values.with_you_since || null,
      weight_kg: values.weight_kg ? Number(values.weight_kg) : null,
      weight_recorded_on: values.weight_kg
        ? values.weight_recorded_on || null
        : null,
      veterinarian_id: vet?.id ?? null,
      veterinarian_name_other: vet
        ? null
        : (initial?.veterinarian_name_other ?? null),
    };
    let stored: Pet | null = null;
    try {
      const id = savedPet?.id ?? initial?.id;
      stored = id ? await updatePet(id, body) : await createPet(body);
      setSavedPet(stored);
      if (file) stored = await uploadPetPhoto(stored.id, file);
      onSaved(stored);
    } catch (err) {
      if (err instanceof ApiError) setFieldErrors(err.fields ?? {});
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";
      setError(
        stored
          ? `Your pet’s details are saved, but the photo was not uploaded. ${message} Retry saving, or view the saved profile.`
          : message,
      );
    } finally {
      setSaving(false);
    }
  }

  function choosePhoto(next?: File) {
    setPhotoError("");
    if (!next) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(next.type) ||
      next.size > 5 * 1024 * 1024
    ) {
      setPhotoError("Choose a JPEG, PNG or WebP image up to 5 MB.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setFile(next);
  }

  return (
    <form className={pageStyles.page} onSubmit={save}>
      <header className={pageStyles.heading}>
        <div>
          <h1>
            {initial
              ? `A little more about ${initial.name}.`
              : "A new companion, a place to begin."}
          </h1>
          <p className={pageStyles.subtitle}>
            Add the everyday details. You can always update them later.
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={saving}
          onClick={() => (savedPet ? onSaved(savedPet) : onCancel())}
        >
          {savedPet ? "View saved profile" : "Cancel"}
        </Button>
      </header>
      {error && (
        <div
          ref={errorRef}
          tabIndex={-1}
          className={pageStyles.error}
          role="alert"
        >
          {error}
        </div>
      )}
      <div className={styles.layout}>
        <div className={pageStyles.stack}>
          <p className={pageStyles.muted}>
            * Required fields · These details are entered by you, not a medical
            record.
          </p>
          <fieldset className={styles.fields} disabled={saving}>
            <Card>
              <CardHeading title="Basic information" />
              <div className={styles.grid}>
                {input("name", "Pet name *", {
                  required: true,
                  maxLength: 100,
                  autoComplete: "off",
                })}
                <label className={styles.field} htmlFor="pet-sex">
                  <span>Sex · Optional</span>
                  <select
                    id="pet-sex"
                    value={values.sex}
                    onChange={(e) => set("sex", e.target.value as Sex)}
                  >
                    <option value="unknown">Not specified</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                </label>
                {input("date_of_birth", "Date of birth · Optional", {
                  type: "date",
                  max: today,
                })}
                <label className={styles.checkbox}>
                  <input
                    type="checkbox"
                    checked={Boolean(
                      values.date_of_birth && values.date_of_birth_is_estimate,
                    )}
                    disabled={!values.date_of_birth}
                    onChange={(e) =>
                      set("date_of_birth_is_estimate", e.target.checked)
                    }
                  />
                  This date is an estimate
                </label>
                {input("with_you_since", "With you since · Optional", {
                  type: "date",
                  max: today,
                })}
              </div>
            </Card>
            <Card>
              <CardHeading title="Species & breed" />
              <fieldset className={styles.categories}>
                <legend>Pet category *</legend>
                {PET_CATEGORIES.map((c) => (
                  <label key={c}>
                    <input
                      type="radio"
                      name="category"
                      value={c}
                      checked={values.category === c}
                      onChange={() => set("category", c)}
                    />
                    <span>
                      {values.category === c && (
                        <Check size={14} aria-hidden="true" />
                      )}
                      {PET_CATEGORY_LABELS[c]}
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className={styles.grid}>
                {input("species", "Species / common name *", {
                  required: true,
                  maxLength: 50,
                  placeholder: "e.g. Rabbit or Ball Python",
                })}
                {input("breed", "Breed / variety · Optional", {
                  maxLength: 100,
                })}
                {input("scientific_name", "Scientific name · Optional", {
                  maxLength: 150,
                })}
              </div>
              <p className={styles.hint}>
                All companions are welcome, including reptiles, amphibians and
                invertebrates.
              </p>
            </Card>
            <Card>
              <CardHeading title="Health & everyday care" />
              <div className={styles.grid}>
                {input("allergies", "Known allergies / sensitivities", {
                  placeholder: "e.g. None known",
                })}
                {input("medications", "Current medication / supplements")}
                {input("weight_kg", "Last reported weight (kg)", {
                  type: "number",
                  min: "0.001",
                  max: "9999",
                  step: "0.001",
                })}
                {input("weight_recorded_on", "Date weighed", {
                  type: "date",
                  max: today,
                  disabled: !values.weight_kg,
                })}
                {input("microchip_number", "Microchip number · Optional", {
                  maxLength: 40,
                  pattern: "[0-9\\s\\-]{9,40}",
                  title: "9 to 15 digits; spaces and dashes are allowed",
                })}
                <label
                  className={`${styles.field} ${styles.full}`}
                  htmlFor="pet-diet"
                >
                  <span>Diet, habitat & handling notes</span>
                  <textarea
                    id="pet-diet"
                    rows={4}
                    value={values.diet}
                    onChange={(e) => set("diet", e.target.value)}
                    placeholder="Food, routines, enclosure details, and what helps your companion feel at home."
                  />
                </label>
              </div>
            </Card>
            <Card>
              <CardHeading title="Your care team" />
              <p className={pageStyles.muted}>
                Optional · A connected veterinarian can read this pet’s profile
                and health history.
              </p>
              <label className={styles.field} htmlFor="vet-search">
                <span>Find a veterinarian by name or clinic</span>
                <input
                  id="vet-search"
                  type="search"
                  value={vetQuery}
                  onChange={(e) => setVetQuery(e.target.value)}
                />
              </label>
              {vetState === "loading" ? (
                <p role="status" className={styles.hint}>
                  Looking for veterinarians…
                </p>
              ) : vetState === "error" ? (
                <p className={styles.hint}>
                  Couldn’t load veterinarians.{" "}
                  <Button
                    variant="ghost"
                    onClick={() => setVetRevision((n) => n + 1)}
                  >
                    Try again
                  </Button>
                </p>
              ) : (
                <label className={styles.field} htmlFor="pet-vet">
                  <span>Connected veterinarian</span>
                  <select
                    id="pet-vet"
                    value={vet?.id ?? ""}
                    onChange={(e) =>
                      setVet(
                        vets.find((v) => v.id === Number(e.target.value)) ??
                          null,
                      )
                    }
                  >
                    <option value="">No connected veterinarian</option>
                    {vet && !vets.some((v) => v.id === vet.id) && (
                      <option value={vet.id}>
                        Dr. {vet.first_name} {vet.last_name}
                      </option>
                    )}
                    {vets.map((v) => (
                      <option key={v.id} value={v.id}>
                        Dr. {v.first_name} {v.last_name}
                        {v.clinic_name ? ` · ${v.clinic_name}` : ""}
                      </option>
                    ))}
                  </select>
                  {vets.length === 0 && (
                    <span className={styles.hint}>
                      No matches. Try another name or save without a connection.
                    </span>
                  )}
                </label>
              )}
            </Card>
          </fieldset>
        </div>
        <aside className={pageStyles.stack}>
          <Card>
            <p className={pageStyles.eyebrow}>Profile preview</p>
            <div className={styles.photoPicker}>
              {preview || initial?.photo_url ? (
                <PetPhoto
                  src={preview || initial?.photo_url}
                  name={values.name || "Your companion"}
                  className={styles.previewImage}
                />
              ) : (
                <Camera size={26} strokeWidth={1.5} aria-hidden="true" />
              )}
              <label className={styles.photoLabel} htmlFor="pet-photo">
                {preview || initial?.photo_url
                  ? "Change photo"
                  : "Add a photo · Optional"}
              </label>
              <input
                ref={fileRef}
                id="pet-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={saving}
                onChange={(e) => choosePhoto(e.target.files?.[0])}
              />
            </div>
            <p className={styles.hint}>JPEG, PNG or WebP · Up to 5 MB</p>
            {photoError && (
              <p role="alert" className={styles.fieldError}>
                {photoError}{" "}
                <Button variant="ghost" onClick={() => setPhotoError("")}>
                  Dismiss
                </Button>
              </p>
            )}
            {file && (
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  setFile(null);
                  setPhotoError("");
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                Remove selected photo
              </Button>
            )}
            <h2 className={styles.previewName}>
              {values.name.trim() || "Your companion"}
            </h2>
            <p className={pageStyles.muted}>
              {[
                values.species || PET_CATEGORY_LABELS[values.category],
                values.breed,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className={styles.previewBadge}>
              <Badge tone="peach">
                {savedPet
                  ? "Details saved"
                  : initial
                    ? "Editing profile"
                    : "Not saved yet"}
              </Badge>
            </div>
          </Card>
          <Card tone="tint">
            <Sprout size={24} aria-hidden="true" />
            <h2 className={styles.tipTitle}>Every species is different.</h2>
            <p className={pageStyles.muted}>
              Add the care details that matter to your companion. Your
              veterinarian can guide species-specific care and prevention.
            </p>
          </Card>
        </aside>
        <footer className={styles.footer}>
          <p className={styles.hint}>
            Review your entries before saving. Your veterinarian can add
            clinical records separately.
          </p>
          <Button type="submit" disabled={saving || Boolean(photoError)}>
            <Check size={18} aria-hidden="true" />
            {saving
              ? "Saving…"
              : initial || savedPet
                ? "Save changes"
                : "Save pet"}
          </Button>
        </footer>
      </div>
    </form>
  );
}
