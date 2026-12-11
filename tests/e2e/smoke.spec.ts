import { test, expect } from "@playwright/test";

// Smoke tests — verify critical routes load without errors.
// Full authenticated flows require a live Supabase instance and are
// documented in docs/CONTRIBUTING.md under "Running e2e tests".

test("landing page loads and shows key copy", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Blocksmith/);
  await expect(page.getByText("Build websites from")).toBeVisible();
});

test("redirects unauthenticated users from /dashboard to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("redirects unauthenticated users from /library to login", async ({ page }) => {
  await page.goto("/library");
  await expect(page).toHaveURL(/\/login/);
});

test("redirects unauthenticated users from /explore to login", async ({ page }) => {
  await page.goto("/explore");
  await expect(page).toHaveURL(/\/login/);
});

test("redirects unauthenticated users from /sites to login", async ({ page }) => {
  await page.goto("/sites");
  await expect(page).toHaveURL(/\/login/);
});

test("login page renders all elements", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Sign in")).toBeVisible();
  await expect(page.getByRole("button", { name: /GitHub/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Sign in/i })).toBeVisible();
});

test("signup page renders form with required fields", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByText("Create an account")).toBeVisible();
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("button", { name: /Create account/i })).toBeVisible();
});

test("login page has link to signup", async ({ page }) => {
  await page.goto("/login");
  const signupLink = page.getByRole("link", { name: /sign up|create account/i });
  await expect(signupLink).toBeVisible();
});

test("signup page has link to login", async ({ page }) => {
  await page.goto("/signup");
  const loginLink = page.getByRole("link", { name: /sign in|log in/i });
  await expect(loginLink).toBeVisible();
});

test("404 page renders for unknown routes", async ({ page }) => {
  const response = await page.goto("/this-route-does-not-exist-xyz");
  expect(response?.status()).toBe(404);
});
