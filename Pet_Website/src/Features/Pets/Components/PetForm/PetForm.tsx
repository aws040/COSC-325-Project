import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
} from "react";
import { Camera, Check, ChevronDown, Lock, Sprout } from "lucide-react";
import { Button } from "@/Components/UI/Button";
import { Badge, Card, CardHeading } from "@/Components/UI/Card";
import { Select } from "@/Components/UI/Select";
import { ApiError } from "@/Lib/Api/Clients";
import { todayISO } from "@/Features/HealthHistory/HistoryFormat";
import { useAuth } from "@/Features/Auth/Hooks/UseAuth";
import {
  createPet,
  listVeterinarians,
  updatePet,
  uploadPetPhoto,
} from "../../Api/PetsApi";
import {
  PET_CATEGORIES,
  PET_CATEGORY_LABELS,
  type ActivityLevel,
  type Pet,
  type PetCreate,
  type PetCategory,
  type Sex,
  type VetBrief,
} from "../../Types/Pet.types";
import { PetPhoto } from "../PetCard";
import { formatVetName } from "@/Lib/Utils/PetFormat";
import pageStyles from "../../Pages/PetsPage.module.css";
import styles from "./PetForm.module.css";

/** Fields managed by the assigned veterinarian — owners cannot edit them. */
const VET_MANAGED_FIELDS = new Set([
  "sex",
  "allergies",
  "medications",
  "weight_kg",
  "weight_recorded_on",
  "microchip_number",
] as const);

/** Fields managed only by the owner — vets cannot edit them. */
const OWNER_MANAGED_FIELDS = new Set([
  "name",
  "with_you_since",
  "date_of_birth",
  "date_of_birth_is_estimate",
  "diet",
] as const);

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
  activity_level: string;
  activity_notes: string;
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
    activity_level: pet?.activity_level ?? "",
    activity_notes: pet?.activity_notes ?? "",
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
  const { user } = useAuth();
  const isEditing = Boolean(initial);
  // Determine role: "vet" if the current user is the assigned veterinarian, otherwise "owner"
  const isVet = isEditing && user?.is_veterinarian
    && initial?.veterinarian?.id === user.id;
  const [values, setValues] = useState(() => initialValues(initial));
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  // Keep the created ID if the separate photo upload fails: retry must never create a second pet.
  const [savedPet, setSavedPet] = useState<Pet | null>(null);
  // Sex dropdown state
  const [sexDropdownOpen, setSexDropdownOpen] = useState(false);
  const sexDropdownRef = useRef<HTMLDivElement>(null);

  // Close sex dropdown when clicking outside
  useEffect(() => {
    if (!sexDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (sexDropdownRef.current && !sexDropdownRef.current.contains(e.target as Node)) {
        setSexDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [sexDropdownOpen]);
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

  /** Check if a field is editable by the current role */
  const canEditField = (field: string): boolean => {
    if (!isEditing) return true; // creating: everyone can edit everything
    const f = field as any;
    if (isVet) {
      // Vets can edit vet-managed fields and shared fields (not owner-only)
      return VET_MANAGED_FIELDS.has(f) || !OWNER_MANAGED_FIELDS.has(f);
    }
    // Owners can edit owner-managed fields and shared fields (not vet-only)
    return !VET_MANAGED_FIELDS.has(f);
  };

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
      activity_level: (values.activity_level as ActivityLevel | null) || null,
      activity_notes: values.activity_notes || null,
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
              <CardHeading
                title="Basic information"
                action={isEditing && isVet ? (
                  <Badge tone="peach">Owner-managed</Badge>
                ) : undefined}
              />
              <div className={styles.grid}>
                {isEditing && isVet ? (
                  <>
                    <div className={styles.field}>
                      <label htmlFor="pet-name">Pet name</label>
                      <input id="pet-name" className={styles.readOnlyInput} value={values.name} disabled aria-readonly />
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="pet-date_of_birth">Date of birth</label>
                      <input id="pet-date_of_birth" className={styles.readOnlyInput}
                        value={values.date_of_birth || "Not recorded"} disabled aria-readonly />
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="pet-with_you_since">With you since</label>
                      <input id="pet-with_you_since" className={styles.readOnlyInput}
                        value={values.with_you_since || "Not recorded"} disabled aria-readonly />
                    </div>
                  </>
                ) : (
                  <>
                    {input("name", "Pet name *", {
                      required: true,
                      maxLength: 100,
                      autoComplete: "off",
                    })}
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
                  </>
                )}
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
              <CardHeading
                title="Clinical information"
                action={isEditing && !isVet ? (
                  <Badge tone="peach">
                    <Lock size={12} aria-hidden="true" />
                    Managed by veterinarian
                  </Badge>
                ) : isEditing && isVet ? (
                  <Badge tone="peach">Veterinarian view</Badge>
                ) : undefined}
              />
              <div className={styles.grid}>
                {isEditing && !canEditField("sex") ? (
                  <div className={styles.field}>
                    <label htmlFor="pet-sex">Sex</label>
                    <input
                      id="pet-sex"
                      className={styles.readOnlyInput}
                      value={values.sex || "Not specified"}
                      disabled
                      aria-readonly
                    />
                  </div>
                ) : (
                  <div className={styles.field} ref={sexDropdownRef}>
                    <span>Sex · Optional</span>
                    <div className={styles.sexDropdown}>
                      <button
                        type="button"
                        className={styles.sexDropdownBtn}
                        onClick={() => setSexDropdownOpen((o) => !o)}
                        aria-label="Select sex"
                        aria-expanded={sexDropdownOpen}
                      >
                        <span className={styles.sexDropdownLabel}>
                          {values.sex === "unknown" ? "Not specified" : values.sex === "female" ? "Female" : "Male"}
                        </span>
                        <ChevronDown size={16} aria-hidden="true" />
                      </button>
                      {sexDropdownOpen && (
                        <div className={styles.sexDropdownMenu}>
                          {(["unknown", "female", "male"] as Sex[]).map((option) => (
                            <button
                              key={option}
                              type="button"
                              className={`${styles.sexDropdownItem} ${values.sex === option ? styles.sexDropdownItemActive : ""}`}
                              onClick={() => {
                                set("sex", option);
                                setSexDropdownOpen(false);
                              }}
                            >
                              {option === "unknown" ? "Not specified" : option === "female" ? "Female" : "Male"}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {isEditing && !canEditField("allergies") ? (
                  <div className={styles.field}>
                    <label htmlFor="pet-allergies">Known allergies / sensitivities</label>
                    <input
                      id="pet-allergies"
                      className={styles.readOnlyInput}
                      value={values.allergies || "Not recorded"}
                      disabled
                      aria-readonly
                    />
                  </div>
                ) : (
                  input("allergies", "Known allergies / sensitivities", {
                    placeholder: "e.g. None known",
                  })
                )}
                {isEditing && !canEditField("medications") ? (
                  <div className={styles.field}>
                    <label htmlFor="pet-medications">Current medication / supplements</label>
                    <input
                      id="pet-medications"
                      className={styles.readOnlyInput}
                      value={values.medications || "Not recorded"}
                      disabled
                      aria-readonly
                    />
                  </div>
                ) : (
                  input("medications", "Current medication / supplements")
                )}
                {isEditing && !canEditField("weight_kg") ? (
                  <div className={styles.field}>
                    <label htmlFor="pet-weight_kg">Last reported weight (kg)</label>
                    <input
                      id="pet-weight_kg"
                      className={styles.readOnlyInput}
                      value={values.weight_kg || "Not recorded"}
                      disabled
                      aria-readonly
                    />
                  </div>
                ) : (
                  input("weight_kg", "Last reported weight (kg)", {
                    type: "number",
                    min: "0.001",
                    max: "9999",
                    step: "0.001",
                  })
                )}
                {isEditing && !canEditField("weight_recorded_on") ? (
                  <div className={styles.field}>
                    <label htmlFor="pet-weight_recorded_on">Date weighed</label>
                    <input
                      id="pet-weight_recorded_on"
                      className={styles.readOnlyInput}
                      value={values.weight_recorded_on || "Not recorded"}
                      disabled
                      aria-readonly
                    />
                  </div>
                ) : (
                  input("weight_recorded_on", "Date weighed", {
                    type: "date",
                    max: today,
                    disabled: !values.weight_kg,
                  })
                )}
                {isEditing && !canEditField("microchip_number") ? (
                  <div className={styles.field}>
                    <label htmlFor="pet-microchip_number">Microchip number</label>
                    <input
                      id="pet-microchip_number"
                      className={styles.readOnlyInput}
                      value={values.microchip_number || "Not recorded"}
                      disabled
                      aria-readonly
                    />
                  </div>
                ) : (
                  input("microchip_number", "Microchip number · Optional", {
                    maxLength: 40,
                    pattern: "[0-9\\s\\-]{9,40}",
                    title: "9 to 15 digits; spaces and dashes are allowed",
                  })
                )}
              </div>
              {isEditing && !isVet && (
                <p className={styles.hint}>
                  Your veterinarian manages these clinical fields. They can update
                  sex, weight, allergies, medications, and microchip number.
                </p>
              )}
              {isEditing && isVet && (
                <p className={styles.hint}>
                  You can update clinical fields for this pet. Owner-managed fields
                  are read-only.
                </p>
              )}
            </Card>
            <Card>
              <CardHeading
                title="Diet, habitat & handling"
                action={isEditing && isVet ? (
                  <Badge tone="peach">Owner-managed</Badge>
                ) : undefined}
              />
              <div className={styles.grid}>
                {isEditing && isVet ? (
                  <div className={`${styles.field} ${styles.full}`}>
                    <label htmlFor="pet-diet">Diet, habitat & handling notes</label>
                    <textarea
                      id="pet-diet"
                      rows={4}
                      className={styles.readOnlyInput}
                      value={values.diet || "Not recorded"}
                      disabled
                      aria-readonly
                    />
                  </div>
                ) : (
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
                )}
              </div>
              {isEditing && isVet && (
                <p className={styles.hint}>
                  Diet, habitat & handling notes are managed by the pet owner.
                </p>
              )}
            </Card>
            <Card>
              <CardHeading
                title="Activity"
                action={isEditing && isVet ? (
                  <Badge tone="peach">Owner-managed</Badge>
                ) : undefined}
              />
              <div className={styles.grid}>
                {isEditing && isVet ? (
                  <>
                    <div className={styles.field}>
                      <label htmlFor="pet-activity_level">Activity level</label>
                      <input
                        id="pet-activity_level"
                        className={styles.readOnlyInput}
                        value={values.activity_level || "Not recorded"}
                        disabled
                        aria-readonly
                      />
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="pet-activity_notes">Activity notes</label>
                      <input
                        id="pet-activity_notes"
                        className={styles.readOnlyInput}
                        value={values.activity_notes || "Not recorded"}
                        disabled
                        aria-readonly
                      />
                    </div>
                  </>
                ) : (
                  <>
                    {input("activity_level", "Activity level · Optional", {
                      placeholder: "e.g. Active, Moderate, Low",
                    })}
                    {input("activity_notes", "Activity notes · Optional", {
                      placeholder: "e.g. Daily walks, prefers morning activity",
                    })}
                  </>
                )}
              </div>
              {isEditing && isVet && (
                <p className={styles.hint}>
                  Activity information is managed by the pet owner.
                </p>
              )}
            </Card>
            {!isVet && (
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
                <div className={styles.field}>
                  <span>Connected veterinarian</span>
                  <Select
                    id="pet-vet"
                    aria-label="Select connected veterinarian"
                    value={vet?.id?.toString() ?? ""}
                    onChange={(val) => {
                      const selectedId = val ? Number(val) : null;
                      setVet(
                        selectedId
                          ? vets.find((v) => v.id === selectedId) ?? vet
                          : null,
                      );
                    }}
                    options={[
                      { value: "", label: "No connected veterinarian" },
                      ...(vet && !vets.some((v) => v.id === vet.id)
                        ? [{ value: vet.id.toString(), label: formatVetName(vet.first_name, vet.last_name) }]
                        : []),
                      ...vets.map((v) => ({
                        value: v.id.toString(),
                        label: `${formatVetName(v.first_name, v.last_name)}${v.clinic_name ? ` · ${v.clinic_name}` : ""}`,
                      })),
                    ]}
                  />
                  {vets.length === 0 && (
                    <span className={styles.hint}>
                      No matches. Try another name or save without a connection.
                    </span>
                  )}
                </div>
              )}
              </Card>
            )}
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
              {!isVet && (
                <>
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
                </>
              )}
            </div>
            {!isVet && <p className={styles.hint}>JPEG, PNG or WebP · Up to 5 MB</p>}
            {photoError && !isVet && (
              <p role="alert" className={styles.fieldError}>
                {photoError}{" "}
                <Button variant="ghost" onClick={() => setPhotoError("")}>
                  Dismiss
                </Button>
              </p>
            )}
            {file && !isVet && (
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
              {isVet
                ? "Review the care details the owner has provided. You can update clinical fields like sex, weight, allergies, medications, and microchip number."
                : "Add the care details that matter to your companion. Your veterinarian can guide species-specific care and prevention."}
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
