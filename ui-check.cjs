const assert = require("node:assert/strict");

async function checkRealty(page) {
  page.setDefaultTimeout(8000);
  await page.goto("http://127.0.0.1:4176");
  await page.getByLabel("Username", { exact: true }).fill("realty");
  await page.getByLabel("Password", { exact: true }).fill("sample-realty-1");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("heading", { name: /Good / }).waitFor();

  const modules = [
    "Projects",
    "Units",
    "Leads",
    "Customers",
    "Bookings",
    "Payments",
    "Construction",
    "Purchase",
    "Stock",
    "Expenses",
    "Vehicles",
    "Maintenance",
    "Employees",
    "Masters",
    "Reports",
    "Users",
    "Settings",
  ];
  for (const name of modules) {
    await page.locator(".nav-item").filter({ hasText: name }).click();
    assert.equal(await page.locator(".page-head h1").textContent(), name);
    if (!["Reports", "Settings"].includes(name))
      assert.equal(await page.locator(".lookup").count(), 1);
  }

  // Projects and units
  await page.locator(".nav-item").filter({ hasText: "Projects" }).click();
  assert.match(await page.locator(".content").innerText(), /Projects/);
  assert.match(await page.locator(".content").innerText(), /Skyline Residency/);
  await page.locator("tbody tr").first().getByRole("button", { name: "View", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Code/);
  await page.locator(".modal-foot").getByRole("button", { name: "Close", exact: true }).click();
  await page.locator(".tools").getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("UI Check Project");
  await page.getByLabel("Project code").fill("UI-1");
  await page.getByLabel("Target completion").fill("2027-06-30");
  assert.equal(await page.locator("dialog[open]").count(), 1);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(await page.locator("dialog").count(), 0);

  await page.locator(".nav-item").filter({ hasText: "Units" }).click();
  const unitsText = await page.locator(".content").innerText();
  assert(unitsText.includes("Handed over"));
  assert(unitsText.includes("Blocked"));
  await page.locator("tbody tr").filter({ hasText: "Available" }).first().getByRole("button", { name: "Block", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Block unit/);
  await page.locator(".modal-body input").first().fill("UI hold");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator(".nav-item").filter({ hasText: "Units" }).click();
  await page.locator(".tools").getByRole("button", { name: "New unit" }).click();
  await page.getByLabel("Unit number").fill("UI-101");
  await page.getByLabel("Carpet area sqft").fill("1000");
  await page.getByLabel("Rate per sqft ₹").fill("6000");
  assert.match(await page.locator(".modal-body").innerText(), /Base price/);
  assert.match(await page.locator(".modal-body").innerText(), /6,00,000|₹6,00,000|6,000/);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  // Leads and customers
  await page.locator(".nav-item").filter({ hasText: "Leads" }).click();
  assert.match(await page.locator(".content").innerText(), /Open leads/);
  assert.match(await page.locator(".content").innerText(), /Harsh Vora/);
  await page.locator("tbody tr").filter({ hasText: "Dhaval Mehta" }).getByRole("button", { name: "Log follow-up", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Follow-up for/);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator("thead .sort").first().click();
  assert.equal(await page.locator("tbody tr td").first().textContent(), "#1");

  await page.locator(".nav-item").filter({ hasText: "Customers" }).click();
  assert.match(await page.locator(".content").innerText(), /Riya Sharma/);
  await page.locator("tbody tr").filter({ hasText: "Riya Sharma" }).getByRole("button", { name: "View", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Aadhaar/);
  await page.locator(".modal-foot").getByRole("button", { name: "Close", exact: true }).click();

  // Bookings, agreements, registration, handover and payments
  await page.locator(".nav-item").filter({ hasText: "Bookings" }).click();
  const bookingsText = await page.locator(".content").innerText();
  assert(bookingsText.includes("Active"));
  assert(bookingsText.includes("Outstanding"));
  await page.locator("tbody tr").filter({ hasText: "Handed Over" }).first().getByRole("button", { name: "View", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Outstanding balance/);
  assert.match(await page.locator(".modal-body").innerText(), /Handover/);
  await page.locator(".modal-foot").getByRole("button", { name: "Close", exact: true }).click();
  await page.locator(".tools").getByRole("button", { name: "New booking" }).click();
  const bookingSelects = page.locator(".modal-body select");
  await bookingSelects.nth(0).selectOption({ index: 1 });
  await bookingSelects.nth(1).selectOption({ index: 1 });
  assert.match(await page.locator(".modal-body").innerText(), /Agreement value/);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.locator(".nav-item").filter({ hasText: "Payments" }).click();
  const paymentsText = await page.locator(".content").innerText();
  assert(paymentsText.includes("Receipts"));
  assert(paymentsText.includes("Bank Transfer"));
  await page.locator("tbody tr").first().getByRole("button", { name: "View", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Booking/);
  await page.locator(".modal-foot").getByRole("button", { name: "Close", exact: true }).click();
  await page.locator("tbody tr").first().getByRole("button", { name: "Reverse receipt", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Reverse receipt/);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  // Construction
  await page.locator(".nav-item").filter({ hasText: "Construction" }).click();
  assert.match(await page.locator(".content").innerText(), /Completed/);
  await page.locator("tbody tr").filter({ hasText: "Delayed" }).first().getByRole("button", { name: "Update progress", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Update site progress/);
  assert.equal(await page.getByLabel("Progress %").inputValue(), "35");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  // Purchase and stock
  await page.locator(".nav-item").filter({ hasText: "Purchase" }).click();
  await page.locator("tbody tr").nth(1).getByRole("button", { name: "View", exact: true }).click();
  const poDetails = await page.locator(".modal-body").innerText();
  assert.match(poDetails, /Receipt 1/);
  assert.match(poDetails, /Payment 1/);
  await page.locator(".modal-foot").getByRole("button", { name: "Close", exact: true }).click();
  await page.locator("tbody tr").first().getByRole("button", { name: "Pay supplier", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Outstanding payable/);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator("tbody tr").filter({ hasText: "Part received" }).first().getByRole("button", { name: "Receive", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Landed/);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.locator(".nav-item").filter({ hasText: "Stock" }).click();
  assert(await page.getByRole("heading", { name: "Stock ledger" }).isVisible());
  const stockText = await page.locator(".content").innerText();
  assert(stockText.includes("Issued to site"));
  assert(stockText.includes("Write-off"));
  await page.locator(".tools").getByRole("button", { name: "Stock adjustment" }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Write-offs and site issues reduce stock/);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  // Expenses and vehicles
  await page.locator(".nav-item").filter({ hasText: "Expenses" }).click();
  await page.getByLabel("Through date").fill("2026-12-20");
  const expenseText = await page.locator(".content").innerText();
  assert(expenseText.includes("EMI"));
  assert(expenseText.includes("Unpaid"));
  await page.locator("tbody tr").first().getByRole("button", { name: "Update", exact: true }).click();
  assert.equal(await page.getByLabel("Payment status").inputValue(), "Paid");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  const expenseDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).first().click();
  const expenseDownload = await expenseDownloadPromise;
  assert.equal(expenseDownload.suggestedFilename(), "expenses-register.csv");

  await page.locator(".nav-item").filter({ hasText: "Vehicles" }).click();
  await page.getByLabel("Through date").fill("2026-12-20");
  assert(await page.getByRole("heading", { name: /Fleet spend/ }).isVisible());
  const fleetText = await page.locator(".fleet").innerText();
  assert((await page.locator(".content").innerText()).includes("Diesel"));
  assert(fleetText.includes("km/L"));
  await page.getByLabel("Report period").selectOption("range");
  await page.getByLabel("From date").fill("2026-12-01");
  await page.getByLabel("To date").fill("2026-12-20");
  assert.match(await page.locator(".fleet").innerText(), /2026-12-01 to 2026-12-20/);
  await page.getByLabel("Report period").selectOption("month");
  await page.getByLabel("Through date").fill("2026-12-20");

  // Maintenance and employees
  await page.locator(".nav-item").filter({ hasText: "Maintenance" }).click();
  assert.match(await page.locator(".content").innerText(), /Open jobs/);
  const maintenanceRow = page.locator("tbody tr").filter({ hasText: "Tower hoist" }).first();
  await maintenanceRow.getByRole("button", { name: "Complete", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /Complete Tower hoist/);
  await page.locator(".modal-foot").getByRole("button", { name: /Save · Complete/ }).click();
  await page.locator("tbody tr").filter({ hasText: "Tower hoist" }).getByText("Completed", { exact: true }).waitFor();

  await page.locator(".nav-item").filter({ hasText: "Employees" }).click();
  assert(await page.getByRole("heading", { name: "Payroll payments" }).isVisible());
  assert(await page.locator("tbody tr").filter({ hasText: "Suresh Yadav" }).getByText("Exited", { exact: true }).isVisible());
  await page.locator("tbody tr").filter({ hasText: "Asha Mehta" }).getByRole("button", { name: "Pay salary", exact: true }).waitFor();
  await page.locator("tbody tr").filter({ hasText: "Asha Mehta" }).getByRole("button", { name: "Bank details", exact: true }).click();
  assert.match(await page.locator(".modal-body").innerText(), /SBIN0001234|\*\*\*\*|Account/);
  await page.locator(".modal-foot").getByRole("button", { name: "Close", exact: true }).click();

  // Masters
  await page.locator(".nav-item").filter({ hasText: "Masters" }).click();
  const masterText = await page.locator(".content").innerText();
  assert(masterText.includes("Cement"));
  assert(masterText.includes("UnitType"));
  assert(!masterText.includes("Bajra"));
  assert.match(await page.locator(".business-panel").innerText(), /24AAACA1234F1Z9/);
  await page.getByRole("button", { name: "Business details", exact: true }).click();
  assert.equal(await page.getByLabel("GSTIN · 15 letters or numbers").inputValue(), "24AAACA1234F1Z9");
  assert.equal(await page.getByLabel("Invoice / receipt prefix").inputValue(), "ARY");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator(".tools").getByRole("button", { name: "New master" }).click();
  await page.locator(".modal-body select").first().selectOption("LeadSource");
  await page.getByLabel("Name", { exact: true }).fill("UI Test Source");
  await page.locator(".modal-foot").getByRole("button", { name: "Save · New master", exact: true }).click();
  const newSourceRow = page.locator("tbody tr").filter({ hasText: "UI Test Source" });
  await newSourceRow.waitFor();
  await newSourceRow.getByRole("button", { name: "Delete master", exact: true }).click();
  await page.locator(".modal-body").getByText("UI Test Source").waitFor();
  await page.locator(".modal-foot").getByRole("button", { name: "Delete master", exact: true }).click();
  await newSourceRow.waitFor({ state: "detached" });
  await page.locator(".tools").getByRole("button", { name: "New master" }).click();
  await page.locator(".modal-body select").first().selectOption("LeadSource");
  await page.getByLabel("Name", { exact: true }).fill("Website");
  await page.locator(".modal-foot").getByRole("button", { name: "Save · New master", exact: true }).click();
  await page.locator(".modal-body .form-error").waitFor();
  assert.match(await page.locator(".modal-body .form-error").innerText(), /already exists/i);
  await page.locator(".modal-foot").getByRole("button", { name: "Cancel", exact: true }).click();

  // Dashboard and reports
  await page.locator(".nav-item").filter({ hasText: "Dashboard" }).click();
  await page.getByLabel("Through date").fill("2026-12-20");
  for (const name of [
    "Follow-ups & collections",
    "Sales funnel",
    "Project portfolio",
    "Unit availability",
    "Bookings vs collections",
    "Recent collections",
  ])
    assert(await page.getByRole("heading", { name }).isVisible(), name);
  assert.match(await page.locator(".content").innerText(), /Skyline Residency/);
  const dashboardTiles = await page.locator(".stat-card").count();
  assert.equal(dashboardTiles, 5);
  await page.getByLabel("Report period").selectOption("quarter");
  assert.match(await page.locator(".period-scope-note").innerText(), /Last 3 months/);
  await page.getByLabel("Report period").selectOption("range");
  await page.getByLabel("From date").fill("2026-12-01");
  await page.getByLabel("To date").fill("2026-12-20");
  assert.match(await page.locator(".period-scope-note").innerText(), /2026-12-01 to 2026-12-20/);
  await page.getByLabel("Report period").selectOption("month");
  await page.getByLabel("Through date").fill("2026-12-20");

  await page.locator(".nav-item").filter({ hasText: "Reports" }).click();
  for (const name of [
    "Sales & collections summary",
    "Project performance",
    "Collections by mode",
    "Expenses by category",
    "Booking value & collections · month by month",
    "Lead funnel",
    "Site progress",
    "Material stock value",
  ])
    assert(await page.getByRole("heading", { name, exact: true }).isVisible(), name);
  const reportsText = await page.locator(".reports-page").innerText();
  assert(reportsText.includes("Net cash flow"));
  assert(reportsText.includes("Outstanding on active bookings"));
  assert(reportsText.includes("Registration cost in period"));
  const reportDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export report CSV", exact: true }).click();
  const reportDownload = await reportDownloadPromise;
  assert.equal(reportDownload.suggestedFilename(), "realty-reports.csv");
  await page.getByLabel("Report period").selectOption("quarter");
  assert.match(await page.locator(".reports-page").innerText(), /Last 3 months/);
  await page.getByLabel("Report period").selectOption("month");
  await page.getByLabel("Through date").fill("2026-12-20");

  // Global search and register filtering
  await page.locator(".nav-item").filter({ hasText: "Leads" }).click();
  await page.locator(".lookup").fill("Dhaval");
  assert.equal(await page.locator("tbody tr").count(), 1);
  await page.locator(".lookup").fill("");
  await page.getByLabel("Search all realty records").fill("Riya Sharma");
  await page.locator(".results button").filter({ hasText: "Customer ·" }).first().click();
  assert.equal(await page.locator(".lookup").inputValue(), "Riya Sharma");
  assert.equal(await page.locator(".page-head h1").textContent(), "Customers");
  await page.locator(".lookup").fill("");

  // Users register
  await page.locator(".nav-item").filter({ hasText: "Users" }).click();
  assert.match(await page.locator(".content").innerText(), /Accounts/);
  await page.locator(".tools").getByRole("button", { name: "Add user" }).click();
  assert.equal(await page.locator(".modal-body input[name=login]").count(), 1);
  assert(await page.getByLabel("Projects").isVisible());
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  // Settings: local workspace, backup and software updates
  await page.locator(".nav-item").filter({ hasText: "Settings" }).click();
  const settingsText = await page.locator(".content").innerText();
  assert(settingsText.includes("Local mode · this computer"));
  assert(settingsText.includes("realty.sqlite"));
  await page.getByRole("button", { name: /Backup & recovery/ }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download company backup" }).click();
  const backupDownload = await downloadPromise;
  assert(backupDownload.suggestedFilename().endsWith(".realty-backup.json"));
  await page.getByRole("button", { name: /Software updates/ }).click();
  await page.getByRole("button", { name: "Check for updates" }).click();
  await page.waitForFunction(() =>
    document.querySelector(".update-status")?.textContent.includes("1.0.0"),
  );
  assert((await page.locator(".update-status").innerText()).includes("1.0.0"));
  const settingsLayout = await page.evaluate(() => {
    const panel = document.querySelector(".settings-company-panel.update-hero");
    const actions = panel?.querySelector(".settings-license-actions");
    const status = panel?.querySelector(".update-status");
    return {
      panel: panel?.getBoundingClientRect().width || 0,
      actions: actions?.getBoundingClientRect().width || 0,
      buttons: [...(actions?.querySelectorAll(".btn") || [])].map(
        (button) => button.getBoundingClientRect().width
      ),
      status: status?.getBoundingClientRect().width || 0,
    };
  });
  assert(settingsLayout.buttons.length >= 2);
  assert(
    settingsLayout.buttons.every(
      (width) => width > 60 && width < settingsLayout.panel * 0.75
    ),
    `Settings action buttons should stay compact: ${JSON.stringify(settingsLayout)}`
  );
  assert(settingsLayout.status > 0 && settingsLayout.status <= settingsLayout.panel);

  // Responsive layouts
  for (const width of [960, 768, 760, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator(".nav-item").filter({ hasText: "Dashboard" }).click().catch(async () => {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page.locator(".nav-item").filter({ hasText: "Dashboard" }).click();
    });
    assert(await page.getByLabel("Search all realty records").isVisible());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (width <= 760) {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page.waitForTimeout(250);
      await page.locator(".nav-item").filter({ hasText: "Bookings" }).click();
      await page.waitForTimeout(250);
      assert.equal(
        await page.locator(".sidebar").evaluate((el) => el.classList.contains("open")),
        false
      );
      const table = await page.locator(".table-wrap").first().evaluate((el) => ({
        width: el.clientWidth,
        scroll: el.scrollWidth,
      }));
      assert(table.scroll > table.width, "Bookings register should scroll horizontally on small screens");
    }
    for (const name of [
      "Dashboard",
      "Projects",
      "Units",
      "Leads",
      "Bookings",
      "Payments",
      "Construction",
      "Purchase",
      "Stock",
      "Expenses",
      "Vehicles",
      "Maintenance",
      "Employees",
      "Masters",
      "Reports",
      "Settings",
    ]) {
      if (width <= 760) {
        await page.getByRole("button", { name: "Open navigation" }).click();
        await page.waitForTimeout(220);
      }
      await page.locator(".nav-item").filter({ hasText: name }).first().click();
      await page.waitForTimeout(230);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        `${name} overflows at ${width}px`
      );
      if (name === "Settings") {
        await page.getByRole("button", { name: /Software updates/ }).click();
        const compact = await page.evaluate(() => {
          const panel = document.querySelector(".settings-company-panel");
          const button = panel?.querySelector(".settings-license-actions .btn");
          return {
            panel: panel?.getBoundingClientRect().width || 0,
            button: button?.getBoundingClientRect().width || 0,
          };
        });
        assert(
          compact.button > 60 && compact.button < compact.panel * 0.85,
          `Settings action button stretches at ${width}px: ${JSON.stringify(compact)}`
        );
      }
    }
  }
  console.log(
    "Realty browser UI passed: all modules, workflows, search, sorting, drawers, date filters, reports, settings and responsive layouts"
  );
}

module.exports = { checkRealty };

if (require.main === module) {
  let chromium;
  try {
    chromium = require("playwright").chromium;
  } catch {
    chromium = require(
      process.env.PLAYWRIGHT_CORE ||
        "/Users/jaykumargori/.npm/_npx/31e32ef8478fbf80/node_modules/playwright-core"
    ).chromium;
  }
  (async () => {
    const browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    try {
      await checkRealty(page);
    } catch (error) {
      console.error(await page.locator("body").innerText());
      await page.screenshot({
        path: require("node:path").join(
          require("node:os").tmpdir(),
          "aartha-realty-ui-failure.png"
        ),
        fullPage: true,
      });
      throw error;
    } finally {
      await browser.close();
    }
  })().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
