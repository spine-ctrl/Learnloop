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
const exploreCss = readCss("../pages/explore/ExplorePage.module.css");
const filtersCss = readCss("../pages/explore/ExploreFilters.module.css");
const topicsCss = readCss("../pages/topics/TopicsPage.module.css");
const resourceCardCss = readCss("../components/resources/ResourceCard.module.css");
const resourcePageCss = readCss("../pages/resource/ResourcePage.module.css");
const resourcePreviewCss = readCss("../components/resources/ResourcePreview.module.css");
const actionDockCss = readCss("../components/resources/ActionDock.module.css");
const communityCss = readCss("../components/resources/community.module.css");
const uploadCss = readCss("../pages/uploads/upload.module.css");
const libraryCss = readCss("../pages/library/library.module.css");
const updatesCss = readCss("../pages/updates/UpdatesPage.module.css");
const profileCss = readCss("../pages/profile/ContributorPage.module.css");
const settingsCss = readCss("../pages/settings/settings.module.css");
const profileSettingsCss = readCss("../pages/settings/profileSettings.module.css");
const securitySettingsCss = readCss("../pages/settings/securitySettings.module.css");
const adminShellCss = readCss("../components/admin/admin.module.css");
const adminOverviewCss = readCss("../pages/admin/adminOverview.module.css");
const moderationCss = readCss("../pages/admin/moderation.module.css");
const reportsCss = readCss("../pages/admin/reports.module.css");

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

  it("keeps Explore, Topics and resource cards inside a 375 px viewport", () => {
    for (const css of [exploreCss, topicsCss]) {
      expectRule(css, ".page", "width: 100%");
      expectRule(css, ".page", "min-width: 0");
      expectRule(css, ".page", "max-width: 90rem");
      expectRule(css, ".page", "margin-inline: auto");
      expect(css).not.toContain("overflow-wrap: anywhere");
    }
    expectRule(exploreCss, ".head", "grid-template-columns: minmax(0, 1fr)");
    expectRule(exploreCss, ".search input", "width: 100%");
    expectRule(exploreCss, ".search input", "min-width: 0");
    expectRule(exploreCss, ".layout", "grid-template-columns: minmax(0, 1fr)");
    expectRule(exploreCss, ".grid", "grid-template-columns: repeat(2, minmax(0, 1fr))");
    expectRule(exploreCss, ".grid", "grid-template-columns: minmax(0, 1fr)");
    expectRule(exploreCss, ".sheet", "width: min(34rem, 100%)");
    expectRule(filtersCss, ".panel", "min-width: 0");
    expectRule(topicsCss, ".grid", "grid-template-columns: repeat(4, minmax(0, 1fr))");
    expectRule(topicsCss, ".grid", "grid-template-columns: minmax(0, 1fr)");
    expectRule(resourceCardCss, ".card", "min-width: 0");
    expectRule(resourceCardCss, ".title", "overflow-wrap: break-word");
    expectRule(resourceCardCss, ".uploaderName", "min-width: 0");
    expect(resourceCardCss).not.toContain("overflow-wrap: anywhere");
  });

  it("keeps the resource page, dock and community panels inside 375 px", () => {
    for (const css of [resourcePageCss, resourcePreviewCss, actionDockCss, communityCss]) {
      expect(css).not.toContain("overflow-wrap: anywhere");
    }
    expectRule(resourcePageCss, ".page", "width: 100%");
    expectRule(resourcePageCss, ".page", "min-width: 0");
    expectRule(resourcePageCss, ".page", "max-width: 90rem");
    expectRule(resourcePageCss, ".page", "margin-inline: auto");
    expectRule(resourcePageCss, ".layout", "grid-template-columns: minmax(0, 1fr)");
    expectRule(resourcePageCss, ".title", "overflow-wrap: break-word");
    expectRule(resourcePageCss, ".details div", "min-width: 0");
    expectRule(resourcePageCss, ".relatedGrid", "grid-template-columns: minmax(0, 1fr)");
    expectRule(actionDockCss, ".dock", "flex-wrap: wrap");
    expectRule(actionDockCss, ".round", "width: 44px");
    expectRule(communityCss, ".textarea", "width: 100%");
    expectRule(communityCss, ".guestNote", "flex-wrap: wrap");
    expectRule(resourcePreviewCss, ".previewFrame iframe", "width: 100%");
  });

  it("keeps the upload wizard, uploads list and edit form inside 375 px", () => {
    expect(uploadCss).not.toContain("overflow-wrap: anywhere");
    expectRule(uploadCss, ".page", "width: 100%");
    expectRule(uploadCss, ".page", "min-width: 0");
    expectRule(uploadCss, ".page", "max-width: 66rem");
    expectRule(uploadCss, ".page", "margin-inline: auto");
    expectRule(uploadCss, ".formGrid", "grid-template-columns: minmax(0, 1fr)");
    expectRule(uploadCss, ".dropZone", "min-width: 0");
    expectRule(uploadCss, ".summary div", "grid-template-columns: minmax(0, 1fr)");
    expectRule(uploadCss, ".uploadCard", "min-width: 0");
    expectRule(uploadCss, ".uploadMeta", "flex-wrap: wrap");
    expectRule(uploadCss, ".outcome", "flex-direction: column");
    expectRule(uploadCss, ".title", "overflow-wrap: break-word");
  });

  it("keeps the library, collections and study path inside 375 px", () => {
    expect(libraryCss).not.toContain("overflow-wrap: anywhere");
    expectRule(libraryCss, ".page", "width: 100%");
    expectRule(libraryCss, ".page", "min-width: 0");
    expectRule(libraryCss, ".page", "max-width: 72rem");
    expectRule(libraryCss, ".page", "margin-inline: auto");
    expectRule(libraryCss, ".head", "flex-wrap: wrap");
    expectRule(libraryCss, ".title", "overflow-wrap: break-word");
    expectRule(libraryCss, ".savedList", "grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr))");
    expectRule(libraryCss, ".collectionGrid", "grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr))");
    expect(libraryCss).toMatch(/\.savedCard,\s*\.collectionCard\s*\{[^}]*min-width: 0/);
    expectRule(libraryCss, ".path", "grid-template-columns: repeat(2, minmax(0, 1fr))");
    expectRule(libraryCss, ".path", "grid-template-columns: minmax(0, 1fr)");
    expectRule(libraryCss, ".pathWrap", "min-width: 0");
    expectRule(libraryCss, ".collectionHead", "flex-wrap: wrap");
    expectRule(libraryCss, ".collectionHeadMain", "min-width: 0");
    expectRule(libraryCss, ".pathCard", "min-width: 0");
    expectRule(libraryCss, ".pathTitle", "overflow-wrap: break-word");
    expectRule(libraryCss, ".pickRow", "width: 100%");
  });
  it("keeps updates, contributor profiles and settings inside 375 px", () => {
    for (const css of [updatesCss, profileCss, settingsCss]) {
      expect(css).not.toContain("overflow-wrap: anywhere");
      expectRule(css, ".page", "width: 100%");
      expectRule(css, ".page", "min-width: 0");
      expectRule(css, ".page", "margin-inline: auto");
      expectRule(css, ".title", "overflow-wrap: break-word");
    }
    expectRule(updatesCss, ".page", "max-width: 64rem");
    expectRule(updatesCss, ".head", "flex-wrap: wrap");
    expectRule(updatesCss, ".card", "min-width: 0");
    expectRule(updatesCss, ".cardTitle", "overflow-wrap: break-word");
    expectRule(updatesCss, ".cardHead", "flex-wrap: wrap");
    expectRule(updatesCss, ".pager", "flex-wrap: wrap");

    expectRule(profileCss, ".page", "max-width: 72rem");
    expectRule(profileCss, ".hero", "flex-wrap: wrap");
    expectRule(profileCss, ".heroCopy", "min-width: 0");
    expectRule(profileCss, ".meta", "flex-wrap: wrap");
    expectRule(profileCss, ".grid", "grid-template-columns: minmax(0, 1fr)");
    expectRule(profileCss, ".skeletonHead", "flex-wrap: wrap");

    expectRule(settingsCss, ".page", "max-width: 64rem");
    expectRule(settingsCss, ".head", "flex-wrap: wrap");
    expectRule(settingsCss, ".panel", "min-width: 0");
    expectRule(settingsCss, ".panelHead", "flex-wrap: wrap");
    expectRule(settingsCss, ".formGrid", "grid-template-columns: minmax(0, 1fr)");
    expectRule(settingsCss, ".details", "grid-template-columns: minmax(0, 1fr)");
    expectRule(profileSettingsCss, ".subjectGrid", "grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr))");
    expectRule(profileSettingsCss, ".chipRow", "flex-wrap: wrap");
    expectRule(profileSettingsCss, ".subject", "min-width: 0");
    expectRule(securitySettingsCss, ".session", "flex-wrap: wrap");
    expectRule(securitySettingsCss, ".sessionCopy", "min-width: 0");
  });

  it("keeps the admin overview, moderation queue and reports inside 375 px", () => {
    for (const css of [adminShellCss, adminOverviewCss, moderationCss, reportsCss]) {
      expect(css).not.toContain("overflow-wrap: anywhere");
    }

    expectRule(adminShellCss, ".page", "width: 100%");
    expectRule(adminShellCss, ".page", "min-width: 0");
    expectRule(adminShellCss, ".page", "max-width: 90rem");
    expectRule(adminShellCss, ".page", "margin-inline: auto");
    expectRule(adminShellCss, ".title", "overflow-wrap: break-word");
    expectRule(adminShellCss, ".layout", "grid-template-columns: 14rem minmax(0, 1fr)");
    expectRule(adminShellCss, ".layout", "grid-template-columns: minmax(0, 1fr)");
    expectRule(adminShellCss, ".nav", "flex-wrap: wrap");
    expectRule(adminShellCss, ".navLink", "min-height: 44px");

    expectRule(adminOverviewCss, ".tiles", "grid-template-columns: repeat(4, minmax(0, 1fr))");
    expectRule(adminOverviewCss, ".tiles", "grid-template-columns: minmax(0, 1fr)");
    expectRule(adminOverviewCss, ".tile", "min-width: 0");
    expectRule(adminOverviewCss, ".tileLabel", "overflow-wrap: break-word");
    expectRule(adminOverviewCss, ".bars", "grid-template-columns: repeat(14, minmax(0, 1fr))");
    expectRule(adminOverviewCss, ".barGroup", "min-width: 0");
    expectRule(adminOverviewCss, ".columns", "grid-template-columns: minmax(0, 1fr)");
    expectRule(adminOverviewCss, ".rankTitle", "overflow-wrap: break-word");

    for (const css of [moderationCss, reportsCss]) {
      expectRule(css, ".card", "min-width: 0");
      expectRule(css, ".cardTitle", "overflow-wrap: break-word");
      expectRule(css, ".details", "grid-template-columns: repeat(2, minmax(0, 1fr))");
      expectRule(css, ".details", "grid-template-columns: minmax(0, 1fr)");
      expectRule(css, ".pager", "flex-wrap: wrap");
    }
    expectRule(moderationCss, ".checklist", "min-width: 0");
    expectRule(moderationCss, ".cardMeta", "overflow-wrap: break-word");
    expectRule(reportsCss, ".reason", "overflow-wrap: break-word");
    expectRule(reportsCss, ".auditList li", "overflow-wrap: break-word");
  });
});

