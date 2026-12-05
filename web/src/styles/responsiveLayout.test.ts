import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

function readCss(relativePath: string): string {
  return readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), "utf8");
}

const homeCss = readCss("../pages/PublicHomePage.module.css");
const categoriesCss = readCss("../pages/PublicHomeCategories.module.css");
const placeholderCss = readCss("../pages/PlaceholderPage.module.css");
const dashboardCss = readCss("../components/dashboard/dashboard.module.css");
const insightsCss = readCss("../components/dashboard/dashboardInsights.module.css");
const listsCss = readCss("../components/dashboard/dashboardLists.module.css");

function rulesFor(css: string, selector: string): string[] {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`, "g");
  const rules: string[] = [];
  for (const match of css.matchAll(pattern)) {
    rules.push(match[1].replace(/\s+/g, " ").trim());
  }
  return rules;
}

function expectRule(css: string, selector: string, declaration: string) {
  const rules = rulesFor(css, selector);
  expect(rules.length, `missing rule for ${selector}`).toBeGreaterThan(0);
  expect(
    rules.some((rule) => rule.includes(declaration)),
    `${selector} should contain "${declaration}"`,
  ).toBe(true);
}

describe("wide-screen layout guards", () => {
  it("centres the capped home and dashboard canvases", () => {
    for (const css of [homeCss, dashboardCss]) {
      expectRule(css, ".page", "width: 100%");
      expectRule(css, ".page", "max-width: 90rem");
      expectRule(css, ".page", "margin-inline: auto");
    }
  });

  it("centres the narrow placeholder panel instead of leaving it left-aligned", () => {
    expectRule(placeholderCss, ".panel", "width: 100%");
    expectRule(placeholderCss, ".panel", "margin-inline: auto");
  });

  it("keeps the eight subject cards on four, two and one columns", () => {
    expectRule(
      categoriesCss,
      ".grid",
      "grid-template-columns: repeat(4, minmax(0, 1fr))",
    );
    expect(categoriesCss).toContain("@media (max-width: 1199px)");
    expect(categoriesCss).toContain(
      "grid-template-columns: repeat(2, minmax(0, 1fr))",
    );
    expect(categoriesCss).toContain("grid-template-columns: minmax(0, 1fr)");
  });
});

describe("narrow-screen layout guards", () => {
  it("keeps the public home grid and search inside a 360 px viewport", () => {
    expectRule(homeCss, ".page", "min-width: 0");
    expectRule(homeCss, ".page", "grid-template-columns: minmax(0, 1fr)");
    expectRule(homeCss, ".hero", "grid-template-columns: minmax(0, 1fr)");
    expectRule(homeCss, ".search input", "width: 100%");
    expectRule(homeCss, ".section", "grid-template-columns: minmax(0, 1fr)");
  });

  it("keeps the dashboard grid and search inside a 360 px viewport", () => {
    expectRule(dashboardCss, ".page", "min-width: 0");
    expectRule(dashboardCss, ".page", "grid-template-columns: minmax(0, 1fr)");
    expectRule(dashboardCss, ".hero", "min-width: 0");
    expectRule(dashboardCss, ".search input", "width: 100%");
    expectRule(dashboardCss, ".aside", "grid-template-columns: minmax(0, 1fr)");
    expectRule(dashboardCss, ".layout", "grid-template-columns: minmax(0, 1fr)");
  });

  it("keeps every element inside the impact card's padding box", () => {
    expectRule(insightsCss, ".impactPanel", "container-type: inline-size");
    expectRule(insightsCss, ".impactBody", "min-width: 0");
    expectRule(insightsCss, ".impactCopy", "min-width: 0");
    expectRule(insightsCss, ".bars", "min-width: 0");
    expectRule(insightsCss, ".bars", "grid-template-columns: repeat(5, minmax(0, 1fr))");
    expectRule(insightsCss, ".barGroup", "min-width: 0");
    expectRule(dashboardCss, ".panelHead", "flex-wrap: wrap");
    expectRule(dashboardCss, ".panelTitle", "min-width: 0");
    expect(insightsCss).toContain("@container impact (max-width: 16rem)");
    expect(insightsCss).toContain("flex-direction: column");
  });

  it("keeps Mathematics whole when a subject card is at least 160 px wide", () => {
    expectRule(
      insightsCss,
      ".subjectGrid",
      "grid-template-columns: repeat(auto-fit, minmax(160px, 1fr))",
    );
    expectRule(insightsCss, ".subjectName", "overflow-wrap: break-word");
    expectRule(insightsCss, ".subjectName", "hyphens: manual");
    expect(insightsCss).toContain("@container (max-width: 200px)");
    expectRule(insightsCss, ".subjectName", "padding-right: 0");
    for (const css of [dashboardCss, insightsCss, listsCss]) {
      expect(css).not.toContain("overflow-wrap: anywhere");
    }
  });
});
