import IconButton from "@tabler/icons-react/icons/IconAdjustmentsHorizontal";
import { useState } from "react";

import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";
import { CheckboxField, SelectField, TextAreaField, TextField } from "../components/ui/Field";
import { IconButton as RoundButton } from "../components/ui/IconButton";
import { Pill, StatusPill } from "../components/ui/Pill";
import { SkeletonCard } from "../components/ui/Skeleton";
import { EmptyState, ErrorState } from "../components/ui/StatePanel";
import { Tabs } from "../components/ui/Tabs";
import { useToast } from "../components/ui/Toast";
import styles from "./StyleGuidePage.module.css";

const swatches = [
  ["Chrome", "var(--ll-chrome)"],
  ["Canvas", "var(--ll-canvas)"],
  ["Sky", "var(--ll-sky)"],
  ["Mint", "var(--ll-mint)"],
  ["Lilac", "var(--ll-lilac)"],
  ["Butter", "var(--ll-butter)"],
  ["Peach", "var(--ll-peach)"],
  ["Path", "var(--ll-path)"],
];

export function StyleGuidePage() {
  const [tab, setTab] = useState<"one" | "two">("one");
  const [open, setOpen] = useState(false);
  const { showToast } = useToast();

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>Internal reference</p>
        <h1 className={styles.title}>Style guide</h1>
        <p className={styles.lede}>
          Tokens and reusable pieces from the LearnLoop design system. This page
          is not part of the learner journey.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.heading}>Colour</h2>
        <div className={styles.swatches}>
          {swatches.map(([name, value]) => (
            <div className={styles.swatch} key={name}>
              <span className={styles.chip} style={{ background: value }} />
              <strong>{name}</strong>
              <small>{value.replace("var(--ll-", "").replace(")", "")}</small>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Type</h2>
        <p className={styles.display}>Find your next study session.</p>
        <p className={styles.pageTitle}>Page title</p>
        <p className={styles.sectionTitle}>Section heading</p>
        <p className={styles.cardTitle}>Card title</p>
        <p className={styles.body}>Body text stays comfortable and readable at 15–17px.</p>
        <p className={styles.meta}>Meta text for dates, counts and labels.</p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Buttons and pills</h2>
        <div className={styles.row}>
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete</Button>
          <Button loading>Working</Button>
        </div>
        <div className={styles.row}>
          <Pill tint="sky">Mathematics</Pill>
          <Pill tint="mint">Science</Pill>
          <Pill tint="lilac">Languages</Pill>
          <Pill tint="butter">Pending</Pill>
          <Pill tint="peach">Needs changes</Pill>
          <Pill tint="danger">Rejected</Pill>
          <Pill tint="chrome">Saved</Pill>
        </div>
        <div className={styles.row}>
          {["studied", "to_study", "published", "pending", "needs_changes", "rejected", "verified", "live", "scheduled"].map(
            (status) => (
              <StatusPill key={status} status={status} />
            ),
          )}
        </div>
        <div className={styles.row}>
          <RoundButton label="Example filters">
            <IconButton size={22} aria-hidden="true" />
          </RoundButton>
          <span className={styles.note}>Round icon action, 44px target.</span>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Forms</h2>
        <div className={styles.two}>
          <TextField label="Display name" placeholder="Aisha" hint="Shown on your profile." />
          <TextField label="Email" value="aisha@example.test" error="Use a school email." readOnly />
          <SelectField label="Grade" defaultValue="">
            <option value="" disabled>
              Choose a grade
            </option>
            <option value="9">Grade 9</option>
            <option value="10">Grade 10</option>
          </SelectField>
          <div className={styles.stack}>
            <CheckboxField label="Email me product updates" />
            <TextAreaField label="Note" placeholder="Tell the moderator what changed." />
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Tabs and cards</h2>
        <Tabs
          label="Example tabs"
          value={tab}
          onChange={setTab}
          items={[
            { id: "one", label: "Saved" },
            { id: "two", label: "Studied" },
          ]}
        />
        <div className={styles.cards}>
          <Card tint="sky">
            <p className={styles.cardTitle}>Sky card</p>
            <p className={styles.body}>Colour carries meaning, never decoration.</p>
          </Card>
          <Card tint="mint">
            <p className={styles.cardTitle}>Mint card</p>
            <p className={styles.body}>Success, published and studied states.</p>
          </Card>
          <Card>
            <p className={styles.cardTitle}>Surface card</p>
            <p className={styles.body}>Default container for lists and forms.</p>
          </Card>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Dialog and toast</h2>
        <div className={styles.row}>
          <Button onClick={() => setOpen(true)}>Open dialog</Button>
          <Button variant="secondary" onClick={() => showToast("Saved to your library.")}>
            Show toast
          </Button>
        </div>
        <Dialog
          open={open}
          title="Example dialog"
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setOpen(false)}>Confirm</Button>
            </>
          }
        >
          <p className={styles.body}>Dialogs use a 55% black overlay and a 32px radius.</p>
        </Dialog>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>States</h2>
        <div className={styles.cards}>
          <SkeletonCard />
          <Card tint="aside">
            <EmptyState
              title="Nothing here yet"
              description="Saved resources will appear here when you add them."
            />
          </Card>
          <Card>
            <ErrorState description="The API could not load this section." onRetry={() => undefined} />
          </Card>
        </div>
      </section>
    </div>
  );
}
