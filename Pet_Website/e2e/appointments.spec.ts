import { expect, test } from "@playwright/test";
import type { Appointment } from "../src/Features/Appointments/Types/Appointment.types";

test("owner can request a visit for a pet with an assigned veterinarian", async ({ page }) => {
  const pet = {
    id: 12,
    name: "Juniper",
    category: "reptile",
    species: "Ball Python",
    scientific_name: null,
    breed: null,
    sex: "unknown",
    date_of_birth: null,
    date_of_birth_is_estimate: false,
    age: null,
    with_you_since: null,
    weight_kg: null,
    weight_recorded_on: null,
    microchip_number: null,
    photo_url: null,
    veterinarian_name_other: null,
    diet: null,
    allergies: null,
    medications: null,
    activity_level: null,
    activity_notes: null,
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-01T00:00:00Z",
    veterinarian: {
      id: 7,
      first_name: "Priya",
      last_name: "Shah",
      clinic_name: "Fairland Animal Clinic",
      specialty: "Small animals",
    },
  };
  let appointment: Appointment | null = null;
  let submitted: Record<string, unknown> | null = null;

  await page.addInitScript(() => localStorage.setItem("fern_token", "browser-test-only"));
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });

    if (path === "/users/me") {
      return json({
        id: 1,
        first_name: "Amelia",
        last_name: "Park",
        email: "amelia@example.test",
        is_veterinarian: false,
      });
    }
    if (path === "/pets" && request.method() === "GET") {
      return json({ data: [pet], total: 1, page: 1, limit: 100 });
    }
    if (path === `/pets/${pet.id}` && request.method() === "GET") {
      return json(pet);
    }
    if (path === `/pets/${pet.id}/history` && request.method() === "GET") {
      return json({ data: [], total: 0, page: 1, limit: 1 });
    }
    if (path === "/appointments" && request.method() === "POST") {
      submitted = request.postDataJSON() as Record<string, unknown>;
      appointment = {
        id: 52,
        owner_id: 1,
        title: String(submitted.title),
        starts_at: String(submitted.starts_at),
        ends_at: String(submitted.ends_at),
        time_zone: String(submitted.time_zone),
        status: "pending",
        location: String(submitted.location || pet.veterinarian.clinic_name),
        notes: submitted.notes ? String(submitted.notes) : null,
        pet: { id: pet.id, name: pet.name, species: pet.species, breed: pet.breed, photo_url: pet.photo_url },
        veterinarian: pet.veterinarian,
      };
      return json(appointment, 201);
    }
    if (path === "/appointments" && request.method() === "GET") {
      return json({ data: appointment ? [appointment] : [], total: appointment ? 1 : 0, page: 1, limit: 12 });
    }
    return json({ error: { message: "Not implemented" } }, 404);
  });

  await page.goto("/appointments/schedule");
  await expect(page.getByRole("heading", { name: "Schedule an appointment" })).toBeVisible();
  await page.getByRole("button", { name: "Request appointment" }).click();
  await expect(page.getByText("Choose a pet with an assigned veterinarian.")).toBeVisible();
  expect(submitted).toBeNull();

  await page.locator("#appointment-pet").click();
  await page.getByRole("option", { name: "Juniper" }).click();
  await page.getByLabel("Reason for visit *").fill("Annual wellness visit");
  const visit = new Date(Date.now() + 7 * 24 * 60 * 60_000);
  visit.setHours(10, 30, 0, 0);
  const localVisit = new Date(visit.getTime() - visit.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
  await page.getByLabel("Preferred date and time *").fill(localVisit);
  await page.getByRole("button", { name: "Request appointment" }).click();

  await expect(page.getByRole("heading", { name: "Appointments", exact: true })).toBeVisible();
  await expect(page.getByText("Annual wellness visit")).toBeVisible();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  expect(submitted).not.toBeNull();
  expect(submitted?.pet_id).toBe(12);
  expect(submitted?.time_zone).toBeTruthy();
  expect(
    Date.parse(String(submitted?.ends_at)) - Date.parse(String(submitted?.starts_at)),
  ).toBe(30 * 60_000);

  await page.getByRole("link", { name: /Juniper/ }).click();
  await expect(page).toHaveURL(/\/pets\/12$/);
  const appointmentsTab = page
    .getByRole("navigation", { name: "Pet sections" })
    .getByRole("link", { name: "Appointments", exact: true });
  await expect(appointmentsTab).toBeVisible();
  await appointmentsTab.click();
  await expect(
    page.getByRole("heading", { name: "Appointments for Juniper" }),
  ).toBeVisible();
  await expect(page.getByText("Annual wellness visit")).toBeVisible();
});