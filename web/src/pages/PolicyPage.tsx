import { Link } from "react-router-dom";

import styles from "./PolicyPage.module.css";

type PolicyKey = "privacy" | "terms" | "guidelines";

interface Section {
  heading: string;
  body: string[];
}

const policies: Record<PolicyKey, { title: string; intro: string; sections: Section[] }> = {
  privacy: {
    title: "Privacy",
    intro:
      "LearnLoop collects the smallest amount of information needed to run a shared study library.",
    sections: [
      {
        heading: "What we store",
        body: [
          "Your account email, display name and optional profile details such as grade, subjects, language, board, locality and school.",
          "Resources you upload, ratings, comments, saved items, collections and study status. Uploaded resources stay visible after account deletion unless you delete them first.",
        ],
      },
      {
        heading: "What other people see",
        body: [
          "Your display name, initials avatar, main subject and published resources. Your email, account status and private collections are never shown on public profiles.",
          "Moderators and administrators can see the information needed to review uploads, reports and feedback.",
        ],
      },
      {
        heading: "Your choices",
        body: [
          "You can export your account data and delete your account from settings. Deleting your account anonymises your profile and keeps shared resources unless you remove them first.",
          "Local development prints verification and password-reset tokens to the API console instead of sending email.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms of use",
    intro:
      "Use LearnLoop to share learning material you have the right to share, and treat other students with respect.",
    sections: [
      {
        heading: "Your account",
        body: [
          "Keep your password private. You are responsible for activity under your account.",
          "A verified email is required to upload, rate, comment, save items and create collections.",
        ],
      },
      {
        heading: "Content",
        body: [
          "Only upload material you created or are allowed to share. Do not upload personal data, malware or content that breaks the law.",
          "Moderators may approve, reject, hide or remove resources. Repeated problems can lead to suspension.",
        ],
      },
      {
        heading: "Availability",
        body: [
          "LearnLoop is a pilot service. Features may change while we learn from real use. We aim to keep the library available, but cannot promise uninterrupted access.",
        ],
      },
    ],
  },
  guidelines: {
    title: "Community guidelines",
    intro:
      "The library works when every contribution makes studying a little easier for someone else.",
    sections: [
      {
        heading: "Share useful material",
        body: [
          "Use a clear title and description. Add the right subject, grade and tags so the next student can find it.",
          "Do not upload duplicate files, answer keys sold elsewhere, or content you do not have permission to share.",
        ],
      },
      {
        heading: "Keep it safe",
        body: [
          "Remove personal information from documents before uploading. Report resources that expose private data or feel unsafe.",
          "Reports go to the moderation queue. Include a short note so the reviewer can act quickly.",
        ],
      },
      {
        heading: "Be kind",
        body: [
          "Reviews should explain what helped and what could improve. Attack the material, not the person who shared it.",
          "Harassment, hate speech and deliberate misinformation are removed.",
        ],
      },
    ],
  },
};

export function PolicyPage({ policy }: { policy: PolicyKey }) {
  const content = policies[policy];
  return (
    <article className={styles.page}>
      <p className={styles.eyebrow}>LearnLoop policy</p>
      <h1 className={styles.title}>{content.title}</h1>
      <p className={styles.intro}>{content.intro}</p>
      {content.sections.map((section) => (
        <section key={section.heading} className={styles.section}>
          <h2>{section.heading}</h2>
          {section.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      ))}
      <p className={styles.footer}>
        Questions? Send feedback from the app or read the <Link to="/guidelines">guidelines</Link>.
      </p>
    </article>
  );
}
