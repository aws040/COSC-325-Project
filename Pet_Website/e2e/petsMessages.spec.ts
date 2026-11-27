import { test, expect, type Page } from "@playwright/test";
import type { Pet } from "../src/Features/Pets/Types/Pet.types";
import { previewConversations } from "../src/Features/Messages/PreviewConversations";

const juniper: Pet = {
  id: 1,
  name: "Juniper",
  category: "reptile",
  species: "Ball Python",
  scientific_name: "Python regius",
  breed: null,
  sex: "female",
  date_of_birth: "2023-04-12",
  date_of_birth_is_estimate: true,
  age: { years: 3, months: 7 },
  with_you_since: "2024-03-01",
  weight_kg: 1.2,
  weight_recorded_on: "2026-10-20",
  microchip_number: null,
  photo_url: null,
  veterinarian: {
    id: 7,
    first_name: "Elena",
    last_name: "Rivera",
    clinic_name: "Willow Veterinary",
    specialty: "Exotic animal care",
  },
  veterinarian_name_other: null,
  diet: "Feeding and enclosure readings are logged at home. Juniper prefers a quiet space and gentle, slow handling.",
  allergies: null,
  medications: null,
  activity_level: null,
  activity_notes: null,
  created_at: "2026-10-01T12:00:00Z",
  updated_at: "2026-10-01T12:00:00Z",
};
const miso: Pet = {
  ...juniper,
  id: 2,
  name: "Miso",
  category: "dog",
  species: "Dog",
  breed: "Golden Retriever",
  scientific_name: null,
  veterinarian: {
    id: 8,
    first_name: "Sarah",
    last_name: "Chen",
    clinic_name: "Willow Veterinary",
    specialty: "Companion animal care",
  },
};

async function setup(
  page: Page,
  options: {
    empty?: boolean;
    emptyConversations?: boolean;
    petError?: boolean;
    photoFails?: boolean;
    liveMessages?: boolean;
    unreadNotifications?: boolean;
  } = {},
) {
  const state = {
    pets: options.empty ? ([] as Pet[]) : structuredClone([juniper, miso]),
    creates: 0,
    uploads: 0,
    sends: 0,
    starts: 0,
    reads: 0,
    notificationsRead: false,
    failSend: true,
    failPets: Boolean(options.petError),
  };
  const conversations = structuredClone(previewConversations).map((c, i) => ({
    ...c,
    id: i + 1,
    pet: { ...c.pet, id: i + 1 },
  }));
  await page.addInitScript(() =>
    localStorage.setItem("fern_token", "browser-test-only"),
  );
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, json: body });
    if (path === "/users/me")
      return json({
        id: 1,
        first_name: "Amelia",
        last_name: "Park",
        email: "amelia@example.test",
        is_veterinarian: false,
      });
    if (path === "/notifications") {
      const unread = options.unreadNotifications && !state.notificationsRead;
      return json({
        data: unread
          ? [
              {
                id: 77,
                type: "message",
                conversation_id: 1,
                pet_id: 1,
                pet_name: "Juniper",
                sender_name: "Dr. Rivera",
                body: "Could you review Juniper’s feeding update?",
                sent_at: "2026-11-13T12:00:00Z",
              },
            ]
          : [],
        unread_count: unread ? 1 : 0,
      });
    }
    if (path === "/veterinarians")
      return json({
        data: [juniper.veterinarian, miso.veterinarian],
        page: 1,
        limit: 20,
        total: 2,
      });
    if (path === "/pets" && request.method() === "GET") {
      if (state.failPets)
        return json({ error: { message: "Temporarily unavailable" } }, 500);
      const category = url.searchParams.get("category");
      const pets = state.pets.filter(
        (pet) => !category || pet.category === category,
      );
      return json({ data: pets, total: pets.length, page: 1, limit: 12 });
    }
    if (path === "/pets" && request.method() === "POST") {
      state.creates++;
      const pet = {
        ...juniper,
        ...request.postDataJSON(),
        id: 3,
        veterinarian: null,
      };
      state.pets.push(pet);
      return json(pet, 201);
    }
    if (/^\/pets\/\d+\/photo$/.test(path)) {
      state.uploads++;
      if (options.photoFails && state.uploads === 1)
        return json({ error: { message: "Upload interrupted" } }, 500);
      return json(
        state.pets.find((pet) => pet.id === Number(path.split("/")[2])),
      );
    }
    if (/^\/pets\/\d+\/history$/.test(path))
      return json({ data: [], total: 0, page: 1, limit: 20 });
    if (/^\/pets\/\d+$/.test(path)) {
      const pet = state.pets.find((p) => p.id === Number(path.split("/")[2]));
      if (!pet) return json({ error: { message: "Pet not found" } }, 404);
      if (request.method() === "PATCH")
        Object.assign(pet, request.postDataJSON());
      return json(pet);
    }
    if (
      options.liveMessages &&
      path === "/conversations" &&
      request.method() === "GET"
    )
      return json({ data: options.emptyConversations ? [] : conversations });
    if (
      options.liveMessages &&
      path === "/conversations" &&
      request.method() === "POST"
    ) {
      state.starts++;
      const petId = request.postDataJSON().pet_id;
      const conversation = conversations.find((item) => item.pet.id === petId);
      if (!conversation)
        return json({ error: { message: "Pet not found" } }, 404);
      return json(
        {
          ...conversation,
          id: 100 + state.starts,
          messages: [],
        },
        201,
      );
    }
    if (options.liveMessages && path.endsWith("/read")) {
      state.reads++;
      state.notificationsRead = true;
      return route.fulfill({ status: 204 });
    }
    if (options.liveMessages && path.endsWith("/messages")) {
      state.sends++;
      if (state.failSend)
        return json({ error: { message: "Connection interrupted" } }, 500);
      return json(
        {
          id: 100,
          sender: "you",
          body: request.postDataJSON().body,
          sent_at: "2026-11-13T12:00:00Z",
        },
        201,
      );
    }
    return json({ error: { message: "Not implemented" } }, 404);
  });
  return state;
}

async function expectNoOverflow(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
}

test("pet list filters, opens a profile, and saves edited details", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto("/pets");
  await expect(
    page.getByRole("heading", { name: "Juniper", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Filter pets by category").selectOption("reptile");
  await expect(
    page.getByRole("heading", { name: "Miso", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "View Juniper’s profile" }).click();
  await expect(page.getByText("Python regius", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await page.getByLabel("Pet name *", { exact: true }).fill("Juniper Rose");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Juniper Rose", exact: true }),
  ).toBeVisible();
  expect(state.pets[0].name).toBe("Juniper Rose");
});

test("create validates required fields and retries a failed photo without duplicating the pet", async ({
  page,
}) => {
  const state = await setup(page, { photoFails: true });
  await page.goto("/pets/new");
  await page.getByRole("button", { name: "Save pet", exact: true }).click();
  expect(state.creates).toBe(0);
  await page.getByLabel("Pet name *", { exact: true }).fill("Olive");
  await page.getByLabel("Small mammal", { exact: true }).check();
  await page
    .getByLabel("Species / common name *", { exact: true })
    .fill("Rabbit");
  await page
    .getByLabel("Breed / variety · Optional", { exact: true })
    .fill("Holland Lop");
  await page
    .getByLabel("Add a photo · Optional", { exact: true })
    .setInputFiles({
      name: "olive.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
        "base64",
      ),
    });
  await page.getByRole("button", { name: "Save pet", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("details are saved");
  expect(state.creates).toBe(1);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page).toHaveURL(/\/pets\/3$/);
  expect(state.creates).toBe(1);
  expect(state.uploads).toBe(2);
  expect(state.pets.find((p) => p.id === 3)?.category).toBe("small_mammal");
});

test("pet failures can be retried and empty households offer an add-pet action", async ({
  page,
}) => {
  const state = await setup(page, { empty: true, petError: true });
  await page.goto("/pets");
  await expect(
    page.getByRole("heading", { name: "Couldn’t load your pets" }),
  ).toBeVisible();
  state.failPets = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("link", { name: "Add your first pet" }),
  ).toBeVisible();
});

test("sample messages are isolated, searchable, and cannot be sent", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto("/messages");
  await expect(
    page.getByRole("heading", { name: "Messaging isn’t available yet" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View sample conversations" }).click();
  await page.getByRole("button", { name: /Dr. Elena Rivera/ }).click();
  await expect(page.getByRole("log")).toContainText("feeding log");
  await page
    .getByLabel("Message to Dr. Rivera", { exact: true })
    .fill("A preview draft");
  await expect(
    page.getByRole("button", { name: "Send", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Search conversations").fill("Miso");
  await expect(
    page.getByRole("button", { name: /Dr. Sarah Chen/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Dr. Elena Rivera/ }),
  ).toHaveCount(0);
  expect(state.sends).toBe(0);
  await page.getByRole("button", { name: "Exit preview" }).click();
  await expect(page.getByRole("log")).toHaveCount(0);
});

test("message send failure keeps the draft and a confirmed retry adds one message", async ({
  page,
}) => {
  const state = await setup(page, { liveMessages: true });
  await page.goto("/messages");
  await page.getByRole("button", { name: /Dr. Elena Rivera/ }).click();
  await page
    .getByLabel("Message to Dr. Rivera", { exact: true })
    .fill("I will bring the care notes.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Message not sent");
  await expect(
    page.getByLabel("Message to Dr. Rivera", { exact: true }),
  ).toHaveValue("I will bring the care notes.");
  state.failSend = false;
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    page
      .getByRole("log")
      .getByText("I will bring the care notes.", { exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByLabel("Message to Dr. Rivera", { exact: true }),
  ).toHaveValue("");
});

test("a new message can start from an empty inbox using a connected pet", async ({
  page,
}) => {
  const state = await setup(page, {
    liveMessages: true,
    emptyConversations: true,
  });
  await page.goto("/messages");
  await page.getByRole("button", { name: "New message" }).click();
  await page
    .getByLabel("Choose a pet and connected veterinarian")
    .selectOption("1");
  await page.getByRole("button", { name: "Start conversation" }).click();
  await expect(
    page.getByLabel("Message to Dr. Rivera", { exact: true }),
  ).toBeVisible();
  expect(state.starts).toBe(1);
});

for (const width of [320, 390, 768, 1280, 1440]) {
  test(`pets, form, profile and messages fit at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await setup(page);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const path of ["/pets", "/pets/new", "/pets/1"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (path === "/pets/new")
        await expect(
          page.getByRole("combobox", {
            name: "Connected veterinarian",
            exact: true,
          }),
        ).toBeVisible();
      await expectNoOverflow(page);
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: testInfo.outputPath(`${path.replaceAll("/", "-")}.png`),
          fullPage: true,
        });
    }
    await page.goto("/messages");
    await page
      .getByRole("button", { name: "View sample conversations" })
      .click();
    await page.getByRole("button", { name: /Dr. Elena Rivera/ }).click();
    await expect(page.getByRole("log")).toContainText("feeding log");
    await expectNoOverflow(page);
    if (width === 390 || width === 1440)
      await page.screenshot({
        path: testInfo.outputPath("messages.png"),
        fullPage: true,
      });
    if (width <= 680) {
      await page.getByRole("button", { name: "Back to conversations" }).click();
      await expect(
        page.getByRole("button", { name: /Dr. Sarah Chen/ }),
      ).toBeVisible();
    }
    if (width <= 860) {
      const menu = page.getByRole("button", { name: "Open navigation" });
      await menu.click();
      await expect(
        page.getByRole("dialog", { name: "Navigation" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Close navigation" }),
      ).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      expect(
        await page.evaluate(() =>
          document
            .getElementById("site-sidebar")
            ?.contains(document.activeElement),
        ),
      ).toBe(true);
      await page.keyboard.press("Escape");
      await expect(menu).toBeFocused();
    }
    expect(errors).toEqual([]);
  });
}

test("a pet-linked conversation does not prevent switching to another thread", async ({
  page,
}) => {
  await setup(page, { liveMessages: true });
  await page.goto("/messages?pet=1");
  await expect(
    page.getByLabel("Message to Dr. Rivera", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Dr. Sarah Chen/ }).click();
  await expect(
    page.getByLabel("Message to Dr. Chen", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unread (0)", exact: true }),
  ).toBeVisible();
});

test("header notification opens its conversation and clears the unread badge", async ({
  page,
}) => {
  const state = await setup(page, {
    liveMessages: true,
    unreadNotifications: true,
  });
  await page.goto("/");

  await page
    .getByRole("button", { name: "Notifications (1 unread alert)" })
    .click();
  await page
    .getByRole("link", { name: /Dr\. Rivera · Juniper/ })
    .click();

  await expect(page).toHaveURL(/\/messages\?pet=1&notification=77/);
  await expect(
    page
      .getByRole("region", { name: "Conversation" })
      .getByRole("heading", { name: "Juniper", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Notifications", exact: true }),
  ).toBeVisible();
  expect(state.reads).toBeGreaterThan(0);
});

test("long pet details wrap on phones and a microchip with separators saves", async ({
  page,
}) => {
  const state = await setup(page);
  state.pets[0].name = "Juniper".repeat(14);
  state.pets[0].species = "Ball Python with a longer descriptive common name";
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/pets/1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoOverflow(page);
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await page
    .getByLabel("Microchip number · Optional", { exact: true })
    .fill("1234567890123456");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("highlighted fields");
  await page
    .getByLabel("Microchip number · Optional", { exact: true })
    .fill("985 112 000 123 456");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit profile", exact: true }),
  ).toBeVisible();
  expect(state.pets[0].microchip_number).toBe("985 112 000 123 456");
});
