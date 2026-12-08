import { test, expect } from "@playwright/test";

test("complete runner registration, onboarding, manual run, and dashboard flow", async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Display name").fill("E2E Runner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("RunnerPass123!");
  await page.getByRole("button", { name: /Create Account/i }).click();

  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByRole("button", { name: /Next: Schedule & Goals/i }).click();
  await page.getByRole("button", { name: /Next: Readiness & Notes/i }).click();
  await page.getByRole("button", { name: /Finish Setup/i }).click();

  await expect(page).toHaveURL(/\/home/);
  await expect(page.getByText(/Beginner Runner/i)).toBeVisible();

  await page.goto("/run");
  await page.getByRole("tab", { name: "Manual Entry" }).click();
  await page.getByLabel("Distance (km)").fill("5");
  await page.getByLabel("Duration (minutes)").fill("30");
  await page.getByRole("button", { name: /Save Manual Run/i }).click();
  await expect(page.getByText(/Manual run logged/i)).toBeVisible();
});
