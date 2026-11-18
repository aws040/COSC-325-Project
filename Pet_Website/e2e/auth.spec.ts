import { test, expect } from "@playwright/test";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const TEST_EMAIL = "auth-e2e@example.test";
const TEST_PASSWORD = "password123";

/**
 * Mocks the full auth API surface so the sign-in page can talk to a
 * deterministic backend without a real server.
 *
 * `rejectLogin` controls whether /auth/login returns 401 (wrong password).
 * `meStatus` controls the status code of GET /users/me (used for expired-token tests).
 */
function setupAuthMocks({
  rejectLogin = false,
  meStatus = 200,
}: {
  rejectLogin?: boolean;
  meStatus?: number;
} = {}) {
  return async ({ page }: { page: import("@playwright/test").Page }) => {
    // Ensure no stale token from a previous test.
    await page.addInitScript(() => localStorage.removeItem("fern_token"));

    await page.route("**/api/v1/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname.replace("/api/v1", "");
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, json: body });

      const user = {
        id: 1,
        first_name: "Amelia",
        last_name: "Park",
        email: TEST_EMAIL,
        is_veterinarian: false,
      };

      // --- POST /auth/register ---
      if (path === "/auth/register" && request.method() === "POST") {
        return json({ token: "e2e-test-token", user }, 201);
      }

      // --- POST /auth/login ---
      if (path === "/auth/login" && request.method() === "POST") {
        if (rejectLogin) {
          return json(
            { error: { message: "Incorrect email or password" } },
            401,
          );
        }
        return json({ token: "e2e-test-token", user });
      }

      // --- POST /auth/logout ---
      if (path === "/auth/logout" && request.method() === "POST") {
        return route.fulfill({ status: 204 });
      }

      // --- GET /users/me ---
      if (path === "/users/me" && request.method() === "GET") {
        if (meStatus === 401) {
          return json(
            { error: { message: "Invalid or expired token" } },
            401,
          );
        }
        return json(user, meStatus);
      }

      // --- Fallback: mock minimal endpoints so the app doesn't crash ---
      if (path === "/veterinarians")
        return json({ data: [], page: 1, limit: 20, total: 0 });
      if (path === "/pets")
        return json({ data: [], total: 0, page: 1, limit: 12 });
      if (path === "/conversations")
        return json({ data: [] });

      return json({ error: { message: "Not implemented" } }, 404);
    });
  };
}

/* ------------------------------------------------------------------ */
/*  1. Wrong password                                                  */
/* ------------------------------------------------------------------ */

test("wrong password shows an error message", async ({ page }) => {
  await setupAuthMocks({ rejectLogin: true })({ page });
  await page.goto("/signin");

  await page.getByLabel("Email").fill(TEST_EMAIL);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign In" }).click();

  await expect(page.getByRole("alert")).toContainText(
    "Incorrect email or password",
  );
});

/* ------------------------------------------------------------------ */
/*  2. Successful login                                                */
/* ------------------------------------------------------------------ */

test("successful login stores a token and redirects to the overview", async ({
  page,
}) => {
  await setupAuthMocks({ rejectLogin: false })({ page });
  await page.goto("/signin");

  await page.getByLabel("Email").fill(TEST_EMAIL);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign In" }).click();

  // After login the app redirects to the overview (/)
  await expect(page).toHaveURL(/\/$/);

  // Token should be stored in localStorage
  const token = await page.evaluate(() => localStorage.getItem("fern_token"));
  expect(token).toBe("e2e-test-token");

  // The user's name should appear in the header
  await expect(page.getByText("Amelia Park")).toBeVisible();
});

/* ------------------------------------------------------------------ */
/*  3. Protected redirect                                              */
/* ------------------------------------------------------------------ */

test("visiting a protected route redirects to sign-in and back after login", async ({
  page,
}) => {
  // First visit: no token, so /pets should redirect to /signin
  await page.addInitScript(() => localStorage.removeItem("fern_token"));
  await page.goto("/pets");

  // Should be redirected to /signin
  await expect(page).toHaveURL(/\/signin/);

  // Now sign in with valid credentials
  await page.getByLabel("Email").fill(TEST_EMAIL);
  await page.getByLabel("Password").fill(TEST_PASSWORD);

  // Mock the login endpoint for this navigation
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, json: body });

    const user = {
      id: 1,
      first_name: "Amelia",
      last_name: "Park",
      email: TEST_EMAIL,
      is_veterinarian: false,
    };

    if (path === "/auth/login" && request.method() === "POST")
      return json({ token: "e2e-test-token", user });
    if (path === "/users/me" && request.method() === "GET")
      return json(user);
    if (path === "/pets")
      return json({ data: [], total: 0, page: 1, limit: 12 });
    if (path === "/veterinarians")
      return json({ data: [], page: 1, limit: 20, total: 0 });
    return json({ error: { message: "Not implemented" } }, 404);
  });

  await page.getByRole("button", { name: "Sign In" }).click();

  // After login, should be redirected to /pets (the originally requested page)
  await expect(page).toHaveURL(/\/pets/);
});

/* ------------------------------------------------------------------ */
/*  4. Logout                                                          */
/* ------------------------------------------------------------------ */

test("logout clears the token and redirects to sign-in", async ({ page }) => {
  // Seed a valid token so the app loads as logged in.
  await page.addInitScript(() =>
    localStorage.setItem("fern_token", "e2e-test-token"),
  );

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, json: body });

    const user = {
      id: 1,
      first_name: "Amelia",
      last_name: "Park",
      email: TEST_EMAIL,
      is_veterinarian: false,
    };

    if (path === "/users/me" && request.method() === "GET")
      return json(user);
    if (path === "/auth/logout" && request.method() === "POST")
      return route.fulfill({ status: 204 });
    if (path === "/veterinarians")
      return json({ data: [], page: 1, limit: 20, total: 0 });
    if (path === "/pets")
      return json({ data: [], total: 0, page: 1, limit: 12 });
    return json({ error: { message: "Not implemented" } }, 404);
  });

  await page.goto("/");

  // Verify we are logged in
  await expect(page.getByText("Amelia Park")).toBeVisible();

  // Open the account menu and click Sign out
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();

  // Should be redirected to /signin
  await expect(page).toHaveURL(/\/signin/);

  // Token should be cleared
  const token = await page.evaluate(() => localStorage.getItem("fern_token"));
  expect(token).toBeNull();
});

/* ------------------------------------------------------------------ */
/*  5. Expired token                                                   */
/* ------------------------------------------------------------------ */

test("expired token is cleared on load and redirects to sign-in", async ({
  page,
}) => {
  // Seed a token that the server will treat as expired (401 on /users/me).
  await page.addInitScript(() =>
    localStorage.setItem("fern_token", "expired-token-123"),
  );

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "");
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, json: body });

    // /users/me returns 401 — simulating an expired token
    if (path === "/users/me" && request.method() === "GET")
      return json(
        { error: { message: "Invalid or expired token" } },
        401,
      );

    return json({ error: { message: "Not implemented" } }, 404);
  });

  // Navigate to any protected route
  await page.goto("/");

  // The app should clear the token and redirect to /signin
  await expect(page).toHaveURL(/\/signin/);

  // Token should be cleared from localStorage
  const token = await page.evaluate(() => localStorage.getItem("fern_token"));
  expect(token).toBeNull();
});

/* ------------------------------------------------------------------ */
/*  6. Mobile viewport – sign-in and register pages                    */
/* ------------------------------------------------------------------ */

/**
 * Verifies that the sign-in and register pages render correctly without
 * horizontal overflow at common mobile and desktop widths. The brand panel
 * hides at ≤860 px and the two-column name fields stack at ≤480 px.
 */
async function expectNoOverflow(page: import("@playwright/test").Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
}

for (const width of [320, 390, 768, 1280, 1440]) {
  test(`sign-in and register pages fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });

    // Mock minimal API so the app doesn't crash on load
    await page.route("**/api/v1/**", async (route) => {
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, json: body });
      return json({ error: { message: "Not implemented" } }, 404);
    });

    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    // --- Sign-in page ---
    await page.goto("/signin");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
    await expectNoOverflow(page);

    // On mobile the brand panel is hidden and the mobile logo is shown
    // The mobile brand contains the "fern" text inside the main element.
    // We use text matching because CSS modules hash the class names.
    if (width <= 860) {
      const mobileBrand = page.getByRole("main").getByText("fern");
      await expect(mobileBrand.first()).toBeVisible();
    }

    // --- Register page ---
    await page.goto("/register");
    await expect(
      page.getByRole("heading", { name: "Create your account" }),
    ).toBeVisible();
    await expect(page.getByLabel("First name")).toBeVisible();
    await expect(page.getByLabel("Last name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(
      page.getByLabel("Password"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create account" }),
    ).toBeVisible();
    await expectNoOverflow(page);

    // On narrow screens the name fields should stack (single column)
    if (width <= 480) {
      const firstRect = await page.getByLabel("First name").boundingBox();
      const lastRect = await page.getByLabel("Last name").boundingBox();
      expect(firstRect).not.toBeNull();
      expect(lastRect).not.toBeNull();
      // They should not be side-by-side: the last name field starts below the first
      expect(lastRect!.y).toBeGreaterThan(firstRect!.y + firstRect!.height / 2);
    }

    expect(errors).toEqual([]);
  });
}
