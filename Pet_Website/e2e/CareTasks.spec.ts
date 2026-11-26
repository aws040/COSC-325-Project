import { expect, test, type Page } from "@playwright/test";
import type { CareTask } from "../src/Features/CareTasks/Types/CareTask.types";

async function setup(page: Page, count = 0) {
  const tasks: CareTask[] = Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    pet_id: 1,
    title: `Care task ${index + 1}`,
    notes: null,
    due_date: null,
    completed_at: null,
    created_at: "2026-11-01T12:00:00Z",
    updated_at: "2026-11-01T12:00:00Z",
  }));
  const state = {
    tasks,
    nextId: count + 1,
    failList: false,
    failSave: false,
    failComplete: false,
    failDelete: false,
    saves: 0,
  };
  await page.addInitScript(() =>
    localStorage.setItem("fern_token", "browser-test-only"),
  );
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    const method = request.method();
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
    if (/^\/pets\/[12]$/.test(path))
      return json({
        id: Number(path.split("/")[2]),
        name: path === "/pets/1" ? "Juniper" : "Miso",
        category: "reptile",
        species: "Ball Python",
        scientific_name: "Python regius",
        breed: null,
        sex: "female",
        age: { years: 3, months: 0 },
        date_of_birth: "2023-04-12",
        date_of_birth_is_estimate: false,
        with_you_since: null,
        weight_kg: null,
        weight_recorded_on: null,
        microchip_number: null,
        photo_url: null,
        veterinarian: null,
        veterinarian_name_other: null,
        diet: null,
        allergies: null,
        medications: null,
        activity_level: null,
        activity_notes: null,
        created_at: "2026-11-01T12:00:00Z",
        updated_at: "2026-11-01T12:00:00Z",
      });
    if (path.endsWith("/history"))
      return json({ data: [], page: 1, limit: 20, total: 0 });
    const match = path.match(
      /^\/pets\/(\d+)\/care-tasks(?:\/(\d+))?(\/complete)?$/,
    );
    if (!match) return json({ error: { message: "Not found" } }, 404);
    const petId = Number(match[1]);
    const taskId = Number(match[2]);
    const task = state.tasks.find(
      (value) => value.pet_id === petId && value.id === taskId,
    );
    if (method === "GET") {
      if (state.failList)
        return json({ error: { message: "Temporarily unavailable" } }, 500);
      const completed = url.searchParams.get("completed");
      const filtered = state.tasks.filter(
        (value) =>
          value.pet_id === petId &&
          (completed === null ||
            Boolean(value.completed_at) === (completed === "true")),
      );
      filtered.sort(
        (a, b) =>
          Number(Boolean(a.completed_at)) - Number(Boolean(b.completed_at)) ||
          (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
          a.id - b.id,
      );
      const pageNumber = Number(url.searchParams.get("page") ?? 1);
      const limit = Number(url.searchParams.get("limit") ?? 20);
      return json({
        data: filtered.slice((pageNumber - 1) * limit, pageNumber * limit),
        total: filtered.length,
        page: pageNumber,
        limit,
      });
    }
    if (method === "POST" && !taskId) {
      state.saves++;
      if (state.failSave)
        return json({ error: { message: "Couldn’t save. Try again." } }, 500);
      const created: CareTask = {
        id: state.nextId++,
        pet_id: petId,
        completed_at: null,
        created_at: "2026-11-01T12:00:00Z",
        updated_at: "2026-11-01T12:00:00Z",
        ...request.postDataJSON(),
      };
      state.tasks.push(created);
      return json(created, 201);
    }
    if (!task) return json({ error: { message: "Care task not found" } }, 404);
    if (method === "PATCH") {
      if (state.failSave)
        return json({ error: { message: "Couldn’t save. Try again." } }, 500);
      Object.assign(task, request.postDataJSON());
      return json(task);
    }
    if (method === "POST" && match[3]) {
      if (state.failComplete)
        return json(
          { error: { message: "Couldn’t complete. Try again." } },
          500,
        );
      task.completed_at = "2026-11-26T12:00:00Z";
      return json(task);
    }
    if (method === "DELETE") {
      if (state.failDelete)
        return json({ error: { message: "Couldn’t delete. Try again." } }, 500);
      state.tasks.splice(state.tasks.indexOf(task), 1);
      return route.fulfill({ status: 204 });
    }
    return json({ error: { message: "Unexpected request" } }, 400);
  });
  return state;
}

test("profile tab supports adding, editing, completing and deleting a task", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto("/pets/1");
  await page.getByRole("link", { name: "Care tasks", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Care tasks", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "No care tasks yet" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add a care task", exact: true })
    .click();
  await expect(page.getByLabel("Task title *")).toBeFocused();
  await page.getByLabel("Task title *").fill("Refresh water");
  await page.getByLabel("Due date · Optional").fill("2030-04-12");
  await page.getByLabel("Notes · Optional").fill("Clean the bowl first.");
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Refresh water", exact: true }),
  ).toBeVisible();
  expect(state.tasks[0]).toMatchObject({
    pet_id: 1,
    title: "Refresh water",
    due_date: "2030-04-12",
  });
  await page
    .getByRole("button", { name: "Edit Refresh water", exact: true })
    .click();
  await page.getByLabel("Task title *").fill("Wash bowl");
  await page.getByLabel("Due date · Optional").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("No due date", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Complete Wash bowl", exact: true })
    .click();
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Complete Wash bowl", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Show", { exact: true }).selectOption("open");
  await expect(
    page.getByRole("heading", { name: "No open tasks" }),
  ).toBeVisible();
  await page.getByLabel("Show", { exact: true }).selectOption("completed");
  await expect(
    page.getByRole("heading", { name: "Wash bowl", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Delete Wash bowl", exact: true })
    .click();
  await page.getByRole("button", { name: "Keep task", exact: true }).click();
  expect(state.tasks).toHaveLength(1);
  await page
    .getByRole("button", { name: "Delete Wash bowl", exact: true })
    .click();
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No care tasks yet" }),
  ).toBeVisible();
  expect(state.tasks).toHaveLength(0);
});

test("list and mutation failures can be retried without losing the draft or task", async ({
  page,
}) => {
  const state = await setup(page);
  state.failList = true;
  await page.goto("/pets/1/care-tasks");
  await expect(
    page.getByRole("heading", { name: "Couldn’t load care tasks" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "No care tasks yet" }),
  ).toHaveCount(0);
  state.failList = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  await page.getByLabel("Task title *").fill("   ");
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("highlighted fields");
  expect(state.saves).toBe(0);
  await page.getByLabel("Task title *").fill("Clean enclosure");
  state.failSave = true;
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Couldn’t save");
  await expect(page.getByLabel("Task title *")).toHaveValue("Clean enclosure");
  state.failSave = false;
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Clean enclosure", exact: true }),
  ).toBeVisible();
  expect(state.tasks).toHaveLength(1);
  state.failComplete = true;
  await page
    .getByRole("button", { name: "Complete Clean enclosure", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Couldn’t complete");
  expect(state.tasks[0].completed_at).toBeNull();
  state.failComplete = false;
  await page
    .getByRole("button", { name: "Complete Clean enclosure", exact: true })
    .click();
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  state.failDelete = true;
  await page
    .getByRole("button", { name: "Delete Clean enclosure", exact: true })
    .click();
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Couldn’t delete");
  expect(state.tasks).toHaveLength(1);
  state.failDelete = false;
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No care tasks yet" }),
  ).toBeVisible();
});

test("deleting the final task on page two returns to page one", async ({
  page,
}) => {
  await setup(page, 11);
  await page.goto("/pets/1/care-tasks");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await page
    .getByRole("button", { name: "Delete Care task 11", exact: true })
    .click();
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Care task 1", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Care task pages" }),
  ).toHaveCount(0);
});

test("switching pets resets the editor and does not reuse tasks", async ({
  page,
}) => {
  const state = await setup(page, 1);
  await page.goto("/pets/1/care-tasks");
  await page
    .getByRole("button", { name: "Edit Care task 1", exact: true })
    .click();
  await page.getByLabel("Task title *").fill("Unsaved draft for Juniper");
  // A client-side history navigation keeps React mounted, exercising the pet-key reset.
  await page.evaluate(() => {
    window.history.pushState(null, "", "/pets/2/care-tasks");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByRole("heading", { name: "Miso", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "No care tasks yet" }),
  ).toBeVisible();
  await expect(page.getByLabel("Task title *")).toHaveCount(0);
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  await page.getByLabel("Task title *").fill("Brush coat");
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Brush coat", exact: true }),
  ).toBeVisible();
  expect(state.tasks.map((task) => [task.pet_id, task.title])).toEqual([
    [1, "Care task 1"],
    [2, "Brush coat"],
  ]);
});

for (const width of [320, 390, 768, 1440]) {
  test(`care tasks list and form fit at ${width}px`, async ({
    page,
  }, testInfo) => {
    const state = await setup(page, 2);
    state.tasks[0].title = "Refresh water and clean the bowl";
    state.tasks[0].notes =
      "Rinse the bowl before refilling it with fresh water.";
    state.tasks[0].due_date = "2020-01-01";
    state.tasks[1].title =
      width === 320 ? "LongTitle".repeat(16) : "Check enclosure";
    state.tasks[1].completed_at = "2026-11-25T12:00:00Z";
    await page.setViewportSize({ width, height: 1000 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/pets/1/care-tasks");
    await expect(
      page.getByRole("heading", { name: state.tasks[0].title, exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Overdue", { exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: testInfo.outputPath("care-tasks.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Add task", exact: true }).click();
    await expect(page.getByLabel("Task title *")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: testInfo.outputPath("care-task-form.png"),
      fullPage: true,
    });
    expect(errors).toEqual([]);
  });
}
