import IconAtom from "@tabler/icons-react/icons/IconAtom";
import IconBook from "@tabler/icons-react/icons/IconBook";
import IconBuildingCommunity from "@tabler/icons-react/icons/IconBuildingCommunity";
import IconCategory from "@tabler/icons-react/icons/IconCategory";
import IconClipboardCheck from "@tabler/icons-react/icons/IconClipboardCheck";
import IconCode from "@tabler/icons-react/icons/IconCode";
import IconLanguage from "@tabler/icons-react/icons/IconLanguage";
import IconMath from "@tabler/icons-react/icons/IconMath";
import IconTools from "@tabler/icons-react/icons/IconTools";
import type { ComponentType } from "react";

const icons: Record<string, ComponentType<{ size?: number; "aria-hidden"?: boolean }>> = {
  math: IconMath,
  atom: IconAtom,
  language: IconLanguage,
  code: IconCode,
  "building-community": IconBuildingCommunity,
  "clipboard-check": IconClipboardCheck,
  tools: IconTools,
  category: IconCategory,
};

export function CategoryIcon({
  name,
  size = 22,
}: {
  name: string | null;
  size?: number;
}) {
  const Icon = (name && icons[name]) || IconBook;
  return <Icon size={size} aria-hidden />;
}

const iconByCategoryName: Record<string, string> = {
  Mathematics: "math",
  Science: "atom",
  Languages: "language",
  "Computer Science": "code",
  "Social Studies": "building-community",
  "Exam Preparation": "clipboard-check",
  "Skills and Vocational": "tools",
  Other: "category",
};

export function iconForCategoryName(name: string): string {
  return iconByCategoryName[name] ?? "category";
}

export const tintClass: Record<string, string> = {
  sky: "sky",
  mint: "mint",
  lilac: "lilac",
  butter: "butter",
  peach: "peach",
};

export function tintFor(tint: string): string {
  return tintClass[tint] ?? "sky";
}
