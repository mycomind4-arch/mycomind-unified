import { expect, test } from "@playwright/test";

test("starter renders its server-rendered home page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("MyComind App");
  await expect(
    page.getByRole("heading", { name: "MyComind App" }),
  ).toBeVisible();
  await expect(
    page.getByText("TanStack Start application shell loaded"),
  ).toBeVisible();
});

test("the shared UI package hydrates on the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await expect(
    page.getByRole("heading", { name: "Shared UI component library" }),
  ).toBeVisible();
  await expect(page.locator("section").filter({ hasText: "Shared UI component library" }).getByText("Connected", { exact: true })).toBeVisible();
});

test("the PDF engine reads a local PDF and shared button works", async ({ page }) => {
  await page.goto("/pdf");
  await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
  await page.getByTestId("pdf-file").setInputFiles("e2e/fixtures/sample.pdf");
  await expect(page.getByTestId("pdf-result")).toHaveText("sample.pdf: 1 page");

  await page.getByRole("button", { name: "Test shared button" }).click();
  await expect(page.getByTestId("pdf-button-count")).toHaveText("Button clicks: 1");
});

test("unknown routes render the app's not-found page", async ({ page }) => {
  await page.goto("/this-route-does-not-exist");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Return to the home page" }),
  ).toHaveAttribute("href", "/");
});

test("the five foundation engines complete their local integration smoke test", async ({ page }) => {
  await page.goto("/foundations");
  await expect(page.getByRole("heading", { name: "Five reusable engines." })).toBeVisible();
  await page.getByRole("button", { name: "Run all five engines" }).click();
  const results = page.getByTestId("foundation-results");
  await expect(results).toBeVisible();
  await expect(results).toContainText("Tenant authorization and scoped repository passed");
  await expect(results).toContainText("Schema validation passed");
  await expect(results).toContainText("Search returned");
  await expect(results).toContainText("In-app adapter delivered once");
  await expect(results).toContainText("secret redaction passed");
  await expect(results).toContainText("All five foundation engines passed");
});

test("legal workbench connects document, evidence, workflow and legal UI packages", async ({ page }) => {
  await page.goto("/legal-workbench");
  await expect(page.getByRole("heading", { name: "Legal evidence workbench" })).toBeVisible();
  await expect(page.getByText("Document validation", { exact: true })).toBeVisible();
  await expect(page.getByText("Valid shape", { exact: true })).toBeVisible();
  await expect(page.getByText("CP2000 response workflow", { exact: true })).toBeVisible();
  await expect(page.getByText("Appeal SSDI Denial", { exact: true })).toBeVisible();
  await expect(page.getByText("Appeal SSI Denial", { exact: true })).toBeVisible();
  await expect(page.getByText("Fictional demonstration data only.")).toBeVisible();
  await expect(page.getByText("Fictional notice excerpt")).toBeVisible();
  await expect(page.getByText("Python companion", { exact: false })).toBeVisible();
});
