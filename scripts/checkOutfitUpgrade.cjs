// Build an isolated pilot using fixed examples. Never change the deployable dist.
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { readFileSync } = require("node:fs");
(async () => {
  const { build, preview } = await import("vite");
  const local = process.argv.includes("--local");
  const production = process.argv.includes("--production");
  const both = production || process.argv.includes("--both");
  const outDir = "node_modules/.cache/vesti-upgrade-check";
  await build({
    logLevel: "error",
    define: {
      "import.meta.env.VITE_OUTFIT_UPGRADES": JSON.stringify(String(!local)),
      "import.meta.env.VITE_WINTER_EXAMPLES": JSON.stringify(
        String(!production && !local),
      ),
      "import.meta.env.VITE_LOCAL_CATALOGS": JSON.stringify(
        String(local || both),
      ),
    },
    resolve: {
      alias: [
        {
          find: /^\.\/active\.json$/,
          replacement: resolve("tests/fixtures/winter-2026.json"),
        },
      ],
    },
    build: { outDir },
  });
  const headers = Object.fromEntries(
    readFileSync("public/_headers", "utf8")
      .split(/\r?\n\r?\n/)[0]
      .split(/\r?\n/)
      .slice(1)
      .map((line) => {
        const i = line.indexOf(":");
        return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
      }),
  );
  const server = await preview({
    build: { outDir },
    preview: { host: "127.0.0.1", port: 4283, strictPort: true, headers },
  });
  const assert = require("node:assert/strict");
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      channel: "chrome",
      chromiumSandbox: true,
    });
    const page = await browser.newPage({
      viewport: { width: Number(process.argv[2] || 390), height: 844 },
    });
    page.setDefaultTimeout(6000);
    await page.clock.setFixedTime(new Date("2027-01-03T12:00:00Z"));
    const errors = [];
    const outside = [];
    const inference = [];
    const diagnostics = new Set();
    const session = await page.context().newCDPSession(page);
    session.on("Audits.issueAdded", ({ issue }) => {
      diagnostics.add(
        issue.details.genericIssueDetails?.errorType ?? issue.code,
      );
    });
    await session.send("Audits.enable");
    page.on("request", (r) => {
      if (r.method() !== "GET" || /\.onnx\b|\/api\//.test(r.url()))
        inference.push(r.method() + " " + r.url());
      if (
        /^https?:/.test(r.url()) &&
        !r.url().startsWith("http://127.0.0.1:4283/")
      )
        outside.push(r.url());
    });
    page
      .on("pageerror", (e) => errors.push(String(e)))
      .on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
        if (m.type() === "warning") diagnostics.add(m.text());
      })
      .on("response", (r) => {
        if (r.status() >= 400) errors.push(r.status() + r.url());
      });
    await page.route("**/*", (route) =>
      route.request().url().startsWith("http://127.0.0.1:4283/")
        ? route.continue()
        : route.abort(),
    );
    await page.goto("http://127.0.0.1:4283/");
    await page.waitForSelector("button");
    const shopEntry = page.getByRole("button", {
      name: "Tiendas",
      exact: true,
    });
    const directory = page.getByRole("dialog", {
      name: "Tiendas",
      exact: true,
    });
    if (production) {
      await shopEntry.focus();
      await page.keyboard.press("Enter");
      await directory.waitFor();
      await directory.getByRole("listitem").first().waitFor();
      assert.equal(await directory.getByRole("listitem").count(), 11);
      assert.equal(await directory.getByRole("link").count(), 11);
      await directory.locator("[name=shopGarment]").fill("abrigo negro");
      await directory.locator("[name=shopLimit]").fill("45,50");
      await directory.locator("[name=shopTown]").fill("Málaga");
      assert.equal(await directory.getByRole("link").count(), 22);
      const link = async (name) =>
        new URL(
          await directory.getByRole("link", { name }).getAttribute("href"),
        );
      assert.equal(
        (await link(/Catálogo · Zara/)).searchParams.get("q"),
        "site:zara.com/es abrigo negro hasta 45,50 €",
      );
      assert.equal(
        (await link(/Mapa · Zara/)).searchParams.get("query"),
        "Zara, Málaga, España",
      );
      assert.ok(
        await directory.evaluate((d) => d.clientWidth >= d.scrollWidth),
      );
      await page.keyboard.press("Escape");
      await directory.waitFor({ state: "detached" });
      assert.ok(await shopEntry.evaluate((b) => b === document.activeElement));
      await page.goto("http://127.0.0.1:4283/#tiendas");
      await directory.waitFor();
      assert.equal(await directory.locator("[name=shopTown]").inputValue(), "");
      await page.keyboard.press("Escape");
      await directory.waitFor({ state: "detached" });
    }
    if (production) {
      const another = page.getByRole("button", {
        name: /^(Otra combinación|Otra opción)$/,
      });
      const menu = page.getByRole("dialog", { name: "Otra combinación" });
      const catalog = page.getByRole("dialog", { name: "Buscar en tiendas" });
      await page
        .getByRole("button", { name: "Probar con prendas de ejemplo" })
        .click();
      if (page.viewportSize().width <= 800)
        await page.getByRole("button", { name: "Crear", exact: true }).click();
      await another.waitFor();
      const current = page
        .locator('[data-panel="Crear"] [role="status"]')
        .filter({ hasText: "Camisa blanca" })
        .first();
      const initial = await current.innerText();
      await another.focus();
      await page.keyboard.press("Enter");
      await menu.waitFor();
      assert.ok(await menu.evaluate((d) => d.clientWidth >= d.scrollWidth));
      await menu.getByRole("button", { name: /Buscar en tiendas/ }).click();
      const field = (name) => catalog.locator("[name=" + name + "]");
      await field("matchAnchor").waitFor();
      assert.equal(await field("matchOccasion").inputValue(), "Cena");
      assert.ok((await field("matchAnchor").locator("option").count()) < 9);
      await field("matchAnchor").selectOption("example-0");
      await field("matchCategory").selectOption("bottom");
      await field("matchBudget").fill("0");
      assert.ok(
        await field("matchBudget").evaluate((input) => {
          const error = input.getAttribute("aria-describedby");
          return (
            input.matches('[aria-invalid="true"]') &&
            !!document.getElementById(error)?.textContent
          );
        }),
      );
      await field("matchBudget").fill("50");
      assert.equal(
        await field("matchBudget").getAttribute("aria-describedby"),
        null,
      );
      await field("matchShop").selectOption("Zara");
      await catalog.getByRole("button", { name: "Ver combinaciones" }).click();
      await catalog.locator("figure").first().waitFor();
      assert.ok(
        await catalog.getByText("Camisa blanca", { exact: true }).isVisible(),
      );
      const search = new URL(
        await catalog.getByRole("link").getAttribute("href"),
      );
      assert.match(search.searchParams.get("q"), /site:zara.com.*50,00 €/);
      const suggestion = catalog.locator("figure").last();
      const initialPiece = await suggestion.innerText();
      const nextPiece = catalog.locator("button[aria-pressed]").nth(1);
      await nextPiece.click();
      const selectedPiece = await suggestion.innerText();
      assert.notEqual(selectedPiece, initialPiece);
      await field("matchShop").selectOption("Mango");
      assert.equal(await suggestion.innerText(), selectedPiece);
      assert.equal(await nextPiece.getAttribute("aria-pressed"), "true");
      const changed = new URL(
        await catalog.getByRole("link").getAttribute("href"),
      );
      assert.match(
        changed.searchParams.get("q"),
        /site:shop.mango.com.*50,00 €/,
      );
      assert.equal(
        await page.evaluate(
          () => document.querySelectorAll("dialog[open]").length,
        ),
        1,
      );
      await page.keyboard.press("Escape");
      await catalog.waitFor({ state: "detached" });
      assert.equal(await current.innerText(), initial);
      assert.ok(
        await another.evaluate((button) => button === document.activeElement),
      );
      await another.click();
      await menu
        .getByRole("button", { name: /Usar el armario de ejemplo/ })
        .click();
      await menu.waitFor({ state: "detached" });
      assert.notEqual(await current.innerText(), initial);
      await page
        .getByRole("button", { name: "Salir del ejemplo", exact: true })
        .click();
    }
    if (production) {
      const add = page.locator("#welcome-add");
      const stillWelcoming = async () => {
        assert.equal(await page.locator("#welcome-title").count(), 1);
        assert.equal(
          await page.locator("nav, #wardrobe-title, #request").count(),
          0,
        );
      };
      await add.click();
      const intake = page.getByRole("dialog", { name: "Añadir prendas" });
      await intake.waitFor();
      await stillWelcoming();
      await page.keyboard.press("Escape");
      await intake.waitFor({ state: "detached" });
      await stillWelcoming();
      await add.click();
      await intake.locator("textarea").fill("Camisa blanca");
      await intake.getByRole("button", { name: "Revisar prendas" }).click();
      const review = page.getByRole("dialog", { name: "Revisar prendas" });
      await review.waitFor();
      await stillWelcoming();
      await review
        .getByRole("button", { name: "Guardar prenda", exact: true })
        .click();
      await page.locator("#wardrobe-title").waitFor();
      await page.reload();
      await page.locator("#wardrobe-title").waitFor();
    }
    const read = () =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const req = indexedDB.open("outfit-studio");
            req.onsuccess = () => {
              const r = req.result
                .transaction("wardrobe")
                .objectStore("wardrobe")
                .get("current");
              r.onsuccess = () => resolve(r.result);
            };
          }),
      );
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.open("outfit-studio");
          req.onsuccess = () => {
            const tx = req.result.transaction("wardrobe", "readwrite");
            const garments = [
              "Camisa",
              "Pantalón",
              "Mocasines",
              "Chaqueta",
            ].map((kind, i) => ({
              kind,
              name: kind + " Madrid",
              id: "local-" + i,
              color: "Negro",
              original: kind,
              details: "",
              photo:
                "data:image/svg+xml," +
                encodeURIComponent(
                  '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="80"><path d="M10 10 H50 V70 H10Z" fill="navy"/></svg>',
                ),
            }));
            tx.objectStore("wardrobe").put(
              {
                revision: 1,
                data: {
                  garments,
                  outfits: [
                    {
                      id: "one",
                      name: "Invierno",
                      garmentIds: garments.map((g) => g.id),
                    },
                  ],
                },
              },
              "current",
            );
            tx.oncomplete = () => resolve();
          };
        }),
    );
    await page.reload();
    if (production) {
      const original = await read();
      await shopEntry.click();
      await directory.waitFor();
      await directory
        .getByRole("button", { name: "Combinar con el catálogo" })
        .click();
      const match = page.getByRole("dialog", {
        name: "Combinar con el catálogo",
      });
      const select = (name) => match.locator("[name=" + name + "]");
      await select("matchAnchor").selectOption("local-0");
      await select("matchCategory").selectOption("bottom");
      await select("matchOccasion").selectOption("Oficina");
      await select("matchShop").selectOption("Zara");
      await select("matchBudget").fill("45,90");
      await match.getByRole("button", { name: "Ver combinaciones" }).click();
      const options = match.locator("button[aria-pressed]");
      await options.first().waitFor();
      assert.equal(await options.count(), 3);
      assert.ok(
        await match.getByText("Camisa Madrid", { exact: true }).isVisible(),
      );
      assert.ok((await match.locator("figure img").count()) >= 2);
      const retailer = match.getByRole("link");
      const query = async () =>
        new URL(await retailer.getAttribute("href")).searchParams.get("q");
      const first = await query();
      assert.match(first, /site:zara.com.*45,90 €/);
      assert.ok(!first.includes("Madrid"));
      await options.nth(1).click();
      assert.notEqual(await query(), first);
      assert.equal(await options.nth(1).getAttribute("aria-pressed"), "true");
      assert.ok(await match.evaluate((d) => d.clientWidth >= d.scrollWidth));
      await match.getByRole("button", { name: "Cambiar preferencias" }).click();
      assert.equal(await select("matchBudget").inputValue(), "45,90");
      await page.keyboard.press("Escape");
      await match.waitFor({ state: "detached" });
      assert.deepEqual(await read(), original);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await click("Guardados");
    await page
      .getByRole("button", { name: /^Invierno/ })
      .first()
      .click();
    await page.waitForSelector("dialog[open]");
    const before = await read();
    const localEntry = page.getByRole("button", {
      name: "Buscar en tiendas locales",
    });
    assert.equal(await localEntry.count(), Number(local || both));
    assert.equal(
      await page.getByRole("button", { name: "Mejora tu conjunto" }).count(),
      Number(!local),
    );
    if (both) {
      await localEntry.click();
      const localDialog = page.getByRole("dialog", {
        name: "Buscar en tiendas locales",
      });
      await localDialog.locator("[name=budget]").fill("45");
      await click("Ver qué cambiaría");
      await localDialog.locator("[name=shoppingCity]").waitFor();
      assert.equal(await localDialog.getByText(/Precios simulados/).count(), 0);
      await page.keyboard.press("Escape");
      await localDialog.waitFor({ state: "detached" });
      assert.deepEqual(await read(), before);
    }
    if (local) {
      const entry = page.getByRole("button", {
        name: "Buscar en tiendas locales",
      });
      await entry.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", {
        name: "Buscar en tiendas locales",
      });
      const field = (name) => dialog.locator("[name=" + name + "]");
      await field("budget").fill("45");
      await click("Ver qué cambiaría");
      await field("shoppingCity").fill("Málaga");
      await field("retailer").selectOption({ label: "H&M" });
      await field("priceLimit").fill("40");
      await field("estimate").fill("50");
      await dialog.getByText("Supera tu presupuesto en 5,00 €").waitFor();
      await field("estimate").fill("39,95");
      await click("Anotar precio para comparar");
      await field("retailer").selectOption({ label: "Zara" });
      await field("estimate").fill("42");
      await click("Anotar precio para comparar");
      await dialog.getByText("Precios por encima del tope · 1").waitFor();
      const catalog = await dialog.locator("a").first().getAttribute("href");
      const maps = await dialog.locator("a").last().getAttribute("href");
      assert.match(
        new URL(catalog).searchParams.get("q"),
        /site:zara.com.*40,00/,
      );
      assert.equal(
        new URL(maps).searchParams.get("query"),
        "Zara, Málaga, España",
      );
      assert.ok(
        await dialog.evaluate((el) => el.clientWidth >= el.scrollWidth),
      );
      await dialog.getByText("Ver antes y después").click();
      assert.equal(await dialog.locator("img").count(), 7);
      await dialog.getByText("Ver antes y después").click();
      await field("priceLimit").fill("45");
      await dialog.getByText("42,00 €", { exact: false }).first().waitFor();
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "detached" });
      await entry.click();
      await field("budget").fill("45");
      await click("Ver qué cambiaría");
      assert.equal(await field("shoppingCity").inputValue(), "");
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "detached" });
      await page.keyboard.press("Escape");
      const remove = page.getByRole("button", { name: "Eliminar Invierno" });
      await remove.focus();
      await page.keyboard.press("Enter");
      const confirm = page.getByRole("dialog", { name: "Eliminar conjunto" });
      await confirm.waitFor();
      assert.equal(
        await page.evaluate(() => document.activeElement.innerText),
        "Cancelar",
      );
      await page.keyboard.press("Escape");
      await confirm.waitFor({ state: "detached" });
      assert.ok(
        await remove.evaluate((button) => document.activeElement === button),
      );
      assert.deepEqual(await read(), before);
      await remove.click();
      await confirm
        .getByRole("button", { name: "Eliminar", exact: true })
        .click();
      await click("Deshacer");
      await remove.waitFor();
      assert.deepEqual((await read()).data, before.data);
    } else {
      const entry = page.getByRole("button", { name: "Mejora tu conjunto" });
      await entry.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Mejora tu conjunto" });
      const checkWidth = async () => {
        const geometry = await dialog.evaluate((d) => [
          d.clientWidth,
          d.scrollWidth,
          document.documentElement.scrollWidth,
          innerWidth,
        ]);
        assert.ok(
          geometry[0] >= geometry[1] && geometry[2] <= geometry[3],
          String(geometry),
        );
      };
      await dialog.locator("[name=budget]").fill("43,90");
      await checkWidth();
      const field = (name) => dialog.locator("[name=" + name + "]");
      await click("Ver qué cambiaría");
      await field("shipping").waitFor();
      await dialog.getByText(/Probador virtual desactivado/).waitFor();
      assert.equal(await dialog.locator('input[type="file"]').count(), 0);
      assert.equal(await field("shoppingCity").count(), 0);
      assert.equal(await dialog.locator("a").count(), 1);
      assert.equal(await dialog.getByText(/Precios simulados/).count(), 0);
      assert.equal(
        await field("retailer")
          .locator("option")
          .filter({ hasText: "Primark" })
          .count(),
        0,
      );
      assert.ok(
        await dialog
          .locator("input,select")
          .evaluateAll((fields) =>
            fields.every((f) => f.name && f.labels.length > 0),
          ),
      );
      await field("estimate").fill("50");
      await dialog
        .getByText(/Solo la prenda ya supera tu presupuesto en/)
        .waitFor();
      await field("estimate").fill("39,95");
      await click("Anotar precio para comparar");
      await dialog.getByText(/Envío pendiente/).waitFor();
      assert.equal(await dialog.getByText(/Te quedan/).count(), 0);
      await field("estimate").fill("39,95");
      await field("shipping").fill("-1");
      assert.equal(await dialog.locator("a").count(), 0);
      assert.ok(
        await dialog
          .getByRole("button", { name: "Anotar precio para comparar" })
          .isDisabled(),
      );
      await field("shipping").fill("3,95");
      const url = new URL(await dialog.locator("a").getAttribute("href"));
      assert.match(url.searchParams.get("q"), /hasta 39,95 €/);
      await click("Anotar precio para comparar");
      await dialog.getByText("Te quedan 0,00 €").waitFor();
      assert.equal(await dialog.locator("a").getAttribute("href"), url.href);
      assert.equal(await dialog.getByText(/Envío pendiente/).count(), 0);
      await checkWidth();
      await field("priceLimit").fill("43,89");
      await dialog.getByText("Precios por encima del tope · 1").waitFor();
      await field("estimate").fill("39,95");
      await field("shipping").fill("3,95");
      await dialog.getByText("Supera el tope de búsqueda.").waitFor();
      await field("retailer").selectOption({ label: "Zara" });
      assert.equal(await field("shipping").inputValue(), "");
      assert.equal(await field("estimate").inputValue(), "");
      await click("Cambiar preferencias");
      await field("channel").selectOption("local");
      await click("Ver qué cambiaría");
      await field("shoppingCity").waitFor();
      assert.equal(await field("shipping").count(), 0);
      assert.equal(await field("estimate").inputValue(), "");
      assert.equal(await dialog.locator("a").count(), 0);
      await click("Cambiar preferencias");
      await field("channel").selectOption("online");
      if (production) {
        assert.equal(await field("priceSource").count(), 0);
      } else {
        await field("priceSource").selectOption("sample");
        await click("Ver qué cambiaría");
        await dialog.getByText("34,90 €").first().waitFor();
        await checkWidth();
        await click("Probar otra opción (1/2)");
        await dialog.getByText("43,90 €").first().waitFor();
        await checkWidth();
        await dialog.locator("dl").scrollIntoViewIfNeeded();
        await checkWidth();
        await click("Cambiar preferencias");
        assert.ok(
          await dialog
            .locator("[name=budget]")
            .evaluate((e) => e === document.activeElement),
        );
        await dialog.locator("[name=occasion]").selectOption("Oficina");
        await dialog.locator("[name=budget]").fill("43,89");
        await click("Ver qué cambiaría");
        await dialog.getByText(/No hay una mejora/).waitFor();
        await click("Cambiar preferencias");
      }
      await dialog.locator('[value="local-3"]').check();
      await click("Ver qué cambiaría");
      await dialog.getByText(/Mantén tus capas/).waitFor();
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "detached" });
      assert.ok(await entry.evaluate((e) => document.activeElement === e));
      await page.reload();
      await page.waitForSelector("button");
      assert.deepEqual(await read(), before);
      if (
        !(await page
          .getByRole("button", { name: "Crear propuesta" })
          .isVisible())
      )
        await click("Crear");
      await click("Crear propuesta");
      await entry.waitFor();
      if (production) {
        await page
          .getByRole("button", { name: /^(Otra combinación|Otra opción)$/ })
          .click();
        const menu = page.getByRole("dialog", { name: "Otra combinación" });
        await menu
          .getByText("No hay otra combinación con tus filtros actuales.")
          .waitFor();
        await menu.getByRole("button", { name: /Buscar en tiendas/ }).click();
        const shops = page.getByRole("dialog", { name: "Buscar en tiendas" });
        await shops.locator("[name=matchAnchor]").waitFor();
        await shops.getByRole("button", { name: "Ver combinaciones" }).click();
        await shops.getByRole("link").waitFor();
        assert.deepEqual(await read(), before);
        await page.keyboard.press("Escape");
        await shops.waitFor({ state: "detached" });
      }
      await entry.click();
      await dialog.locator("[name=budget]").fill("50");
      if (!production) await field("priceSource").selectOption("sample");
      await dialog.locator("[name=channel]").selectOption("local");
      await click("Ver qué cambiaría");
      if (production) {
        await field("shoppingCity").waitFor();
        assert.equal(await dialog.getByText(/Precios simulados/).count(), 0);
      } else {
        await dialog.getByText("37,00 €").first().waitFor();
        assert.equal(
          await dialog.locator('a[target="_blank"]').getAttribute("href"),
          "https://www.primark.com/es-es",
        );
      }
      assert.deepEqual(await read(), before);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
    assert.deepEqual(inference, []);
    if (diagnostics.size) console.log("Browser diagnostics", [...diagnostics]);
    console.log("OK", page.viewportSize().width);
  } finally {
    await browser?.close();
    await server.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
