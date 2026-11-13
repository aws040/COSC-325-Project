import { useState } from "react";
import { HeartHandshake, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/feedback/emptystate";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ROUTES } from "@/Config/routes";
import { PetCard } from "../components/PetCard";
import { usePets } from "../hooks/usePets";
import {
  PET_CATEGORIES,
  PET_CATEGORY_LABELS,
  type PetCategory,
} from "../types/pet.types";
import styles from "./PetsPage.module.css";

export default function PetsOverviewPage() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<PetCategory | "">("");
  const { data, error, isLoading, reload } = usePets(
    page,
    category || undefined,
  );
  const pages = data ? Math.ceil(data.total / data.limit) : 0;
  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Every kind of companion</p>
          <h1>A little care. A whole lot of love.</h1>
          <p className={styles.subtitle}>
            Your companions, and the details that make them who they are.
          </p>
        </div>
        <Link to={ROUTES.addPet} className={getButtonClassName()}>
          <Plus size={18} aria-hidden="true" />
          Add pet
        </Link>
      </header>
      <div className={styles.toolbar}>
        <div>
          <h2>Your companions</h2>
          {data && (
            <p>
              {data.total} {data.total === 1 ? "pet" : "pets"}
              {category
                ? ` · ${PET_CATEGORY_LABELS[category]}`
                : " in your household"}
            </p>
          )}
        </div>
        <label>
          <span className="visually-hidden">Filter pets by category</span>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as PetCategory | "");
              setPage(1);
            }}
          >
            <option value="">All pets</option>
            {PET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {PET_CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {isLoading ? (
        <p role="status">Loading your companions…</p>
      ) : error ? (
        <EmptyState
          title="Couldn’t load your pets"
          description={error.message}
          action={<Button onClick={reload}>Try again</Button>}
        />
      ) : data?.data.length ? (
        <ul className={styles.grid}>
          {data.data.map((pet) => (
            <li key={pet.id}>
              <PetCard pet={pet} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={
            category
              ? "No pets in this category"
              : "A place for your first companion"
          }
          description={
            category
              ? "Choose another category to see more companions."
              : "From dogs and cats to reptiles and small mammals, every companion belongs here."
          }
          action={
            category ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setCategory("");
                  setPage(1);
                }}
              >
                Show all pets
              </Button>
            ) : (
              <Link to={ROUTES.addPet} className={getButtonClassName()}>
                Add your first pet
              </Link>
            )
          }
        />
      )}
      {pages > 1 && (
        <nav className={styles.pager} aria-label="Pet pages">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
      <Card tone="tint" className={styles.callout}>
        <HeartHandshake size={28} strokeWidth={1.5} aria-hidden="true" />
        <div>
          <h2>Every species is different.</h2>
          <p className={styles.muted}>
            Keep everyday care details together, and share what matters with
            your connected veterinarian.
          </p>
        </div>
      </Card>
    </div>
  );
}
