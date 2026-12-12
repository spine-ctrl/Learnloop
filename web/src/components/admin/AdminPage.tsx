import IconAdjustmentsHorizontal from "@tabler/icons-react/icons/IconAdjustmentsHorizontal";
import IconFlag from "@tabler/icons-react/icons/IconFlag";
import IconLayoutGrid from "@tabler/icons-react/icons/IconLayoutGrid";
import IconLock from "@tabler/icons-react/icons/IconLock";
import type { ReactNode } from "react";
import { Navigate, NavLink, useLocation } from "react-router-dom";

import { useAuth } from "../../auth/AuthProvider";
import { SkeletonCard } from "../ui/Skeleton";
import { EmptyState } from "../ui/StatePanel";
import styles from "./admin.module.css";

const links = [
  { to: "/admin", label: "Overview", icon: IconLayoutGrid, end: true },
  {
    to: "/admin/moderation",
    label: "Moderation",
    icon: IconAdjustmentsHorizontal,
    end: false,
  },
  { to: "/admin/reports", label: "Reports", icon: IconFlag, end: false },
];

export function RequireStaff({ children }: { children: ReactNode }) {
  const { status, me } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className={styles.gateLoading} aria-label="Checking your role">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (status === "signed-out") {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  const staff = me?.user.role === "moderator" || me?.user.role === "admin";
  if (!staff) {
    return (
      <EmptyState
        icon={<IconLock size={28} aria-hidden="true" />}
        title="Staff only"
        description="The admin area is for moderators and administrators. If you think you should have access, ask the LearnLoop team."
      />
    );
  }

  return <>{children}</>;
}

function AdminNav() {
  return (
    <nav className={styles.nav} aria-label="Admin sections">
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) =>
              isActive ? `${styles.navLink} ${styles.navActive}` : styles.navLink
            }
          >
            <Icon size={20} aria-hidden="true" />
            <span>{link.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

export function AdminPage({
  title,
  lede,
  children,
}: {
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>Staff tools</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lede}>{lede}</p>
      </header>
      <div className={styles.layout}>
        <aside className={styles.aside}>
          <AdminNav />
        </aside>
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  );
}
