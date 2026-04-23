import { test, expect } from "@playwright/test";

// Golden paths for each of the six agents, exercised via the dashboard UI.
// Run against seed data (`pnpm db:seed`) and a dev server on :3000.

test.describe("Overview", () => {
  test("shows KPIs with accessible structure", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
    await expect(page.getByText("Active hires")).toBeVisible();
    await expect(page.getByText("Pending approvals")).toBeVisible();
    await expect(page.getByText("Fleet RAG")).toBeVisible();
  });
});

test.describe("Onboarding agent", () => {
  test("lists customers with their onboarding status", async ({ page }) => {
    await page.goto("/customers");
    await expect(page.getByRole("heading", { name: "Customers" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Customers" })).toBeVisible();
    await expect(page.getByText("Aisha Patel")).toBeVisible();
  });
});

test.describe("Hire & Agreement agent", () => {
  test("search filters the Gantt and bars are keyboard-movable", async ({ page }) => {
    await page.goto("/hires");
    await page.getByLabel("Customer name or VRN").fill("LS19");
    await page.getByRole("button", { name: "Search" }).click();
    const bar = page.getByRole("button", { name: /Hire for Aisha Patel/ }).first();
    await bar.focus();
    await bar.press("ArrowRight");
    await expect(page.getByTestId("live-polite")).toContainText(/Aisha Patel/);
  });
});

test.describe("Fines & PCN agent", () => {
  test("table lists fines with challenge portal link", async ({ page }) => {
    await page.goto("/fines");
    await expect(page.getByRole("heading", { name: "Fines & PCNs" })).toBeVisible();
    await expect(page.getByText("LE12345678")).toBeVisible();
    const openPortal = page.getByRole("link", { name: /Open .* PCN challenge portal/ }).first();
    await expect(openPortal).toHaveAttribute("target", "_blank");
  });
});

test.describe("Fleet agent", () => {
  test("road-tax tab exposes V5C + VRN copy buttons and gov.uk link", async ({ page }) => {
    await page.goto("/fleet");
    await page.getByRole("tab", { name: "Road Tax" }).click();
    await expect(page.getByRole("button", { name: /Copy VRN LS19 ABC/ })).toBeVisible();
    const link = page.getByRole("link", { name: /Tax LS19 ABC on gov.uk/ });
    await expect(link).toHaveAttribute("href", "https://www.gov.uk/vehicle-tax");
  });
});

test.describe("Procurement agent", () => {
  test("lists strategies and top opportunities", async ({ page }) => {
    await page.goto("/procurement");
    await expect(page.getByRole("heading", { name: "Procurement" })).toBeVisible();
    await expect(page.getByText("Focus/Corsa salvage < £4k")).toBeVisible();
  });
});

test.describe("Analytics & Defleet agent", () => {
  test("overview reflects RAG pills for the fleet", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByLabel(/Risk Asset – Defleet/)).toBeVisible();
    await expect(page.getByLabel(/Good to Go – Infleet/)).toBeVisible();
  });
});

test.describe("Approvals queue", () => {
  test("a pending approval can be approved from the keyboard", async ({ page }) => {
    await page.goto("/approvals");
    await expect(page.getByRole("heading", { name: "Approval queue" })).toBeVisible();
    const row = page.getByRole("listitem").first();
    await row.focus();
    await row.press("A");
    await expect(page.getByText("Decision recorded: APPROVED")).toBeVisible();
  });
});
