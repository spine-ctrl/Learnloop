import IconBell from "@tabler/icons-react/icons/IconBell";
import IconBookmark from "@tabler/icons-react/icons/IconBookmark";
import IconCompass from "@tabler/icons-react/icons/IconCompass";
import IconHome from "@tabler/icons-react/icons/IconHome";
import IconLayoutGrid from "@tabler/icons-react/icons/IconLayoutGrid";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import IconShieldCheck from "@tabler/icons-react/icons/IconShieldCheck";
import IconUser from "@tabler/icons-react/icons/IconUser";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { getUpdateCount } from "../api/updates";
import { useAuth } from "../auth/AuthProvider";
import { FeedbackDialog } from "../components/feedback/FeedbackDialog";
import { AccountMenu } from "./AccountMenu";
import styles from "./AppShell.module.css";
import chrome from "./AppShellChrome.module.css";
import mobile from "./AppShellMobile.module.css";

interface NavItem {
  to: string;
  label: string;
  icon: typeof IconHome;
  staffOnly?: boolean;
}

const primaryNav: NavItem[] = [
  { to: "/", label: "Home", icon: IconHome },
  { to: "/explore", label: "Explore", icon: IconCompass },
  { to: "/topics", label: "Topics", icon: IconLayoutGrid },
  { to: "/library", label: "Library", icon: IconBookmark },
  { to: "/admin", label: "Admin", icon: IconShieldCheck, staffOnly: true },
];

function visibleNav(staff: boolean): NavItem[] {
  return primaryNav.filter((item) => !item.staffOnly || staff);
}

function DesktopNav({ staff }: { staff: boolean }) {
  return (
    <nav className={chrome.centerNav} aria-label="Primary">
      {visibleNav(staff).map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              isActive ? `${chrome.navItem} ${chrome.navActive}` : chrome.navItem
            }
          >
            <Icon size={22} aria-hidden="true" />
            <span className={chrome.navLabel}>{item.label}</span>
            <span className={chrome.notch} aria-hidden="true" />
          </NavLink>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <NavLink to="/" className={chrome.brand} aria-label="LearnLoop home">
      <span className={chrome.brandMark} aria-hidden="true">
        <span className={chrome.loopOuter} />
        <span className={chrome.loopInner} />
      </span>
      <span className={chrome.brandName}>LearnLoop</span>
    </NavLink>
  );
}

function SignedOutActions() {
  return (
    <div className={chrome.actions}>
      <NavLink to="/login" className={chrome.outlinePill}>
        Log in
      </NavLink>
      <NavLink to="/register" className={chrome.whitePill}>
        Sign up
      </NavLink>
    </div>
  );
}

function SignedInActions() {
  return (
    <div className={chrome.actions}>
      <LinkToUpload />
      <AccountMenu />
    </div>
  );
}

function LinkToUpload() {
  return (
    <NavLink to="/upload" className={chrome.uploadPill}>
      <IconPlus size={20} aria-hidden="true" />
      Upload
    </NavLink>
  );
}

function Bell({ count }: { count: number }) {
  return (
    <NavLink to="/updates" className={chrome.bell} aria-label="Updates">
      <IconBell size={22} aria-hidden="true" />
      {count > 0 ? (
        <span className={chrome.badge}>{count > 99 ? "99+" : count}</span>
      ) : null}
    </NavLink>
  );
}

function MobileItem({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      className={({ isActive }) =>
        isActive ? `${mobile.mobileItem} ${mobile.mobileActive}` : mobile.mobileItem
      }
    >
      <Icon size={22} aria-hidden="true" />
      <span>{item.label}</span>
    </NavLink>
  );
}

function MobileNav({ staff, signedIn }: { staff: boolean; signedIn: boolean }) {
  const profile = { to: "/settings", label: "Profile", icon: IconUser };
  const last = staff ? primaryNav[4] : profile;
  const guestItems = [
    primaryNav[0],
    primaryNav[1],
    primaryNav[2],
    { to: "/login", label: "Log in", icon: IconUser },
  ];

  return (
    <nav className={mobile.mobileNav} aria-label="Mobile primary">
      {signedIn ? (
        <>
          <MobileItem item={primaryNav[0]} />
          <MobileItem item={primaryNav[1]} />
          <NavLink to="/upload" className={mobile.mobileUpload} aria-label="Upload a resource">
            <IconPlus size={24} aria-hidden="true" />
          </NavLink>
          <MobileItem item={primaryNav[3]} />
          <MobileItem item={last} />
        </>
      ) : (
        guestItems.map((item) => <MobileItem key={item.to} item={item} />)
      )}
    </nav>
  );
}

export function AppShell() {
  const { status, me } = useAuth();
  const location = useLocation();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const signedIn = status === "signed-in";
  const staff = me?.user.role === "moderator" || me?.user.role === "admin";
  const updateCount = useQuery({
    queryKey: ["updates-count"],
    queryFn: ({ signal }) => getUpdateCount(signal),
    enabled: signedIn,
    retry: false,
    staleTime: 60_000,
  });
  const count = updateCount.data ?? 0;

  return (
    <div className={styles.frame}>
      <header className={chrome.topbar}>
        <Brand />
        <DesktopNav staff={staff} />
        <NavLink to="/explore" className={chrome.searchButton} aria-label="Search">
          <IconSearch size={22} aria-hidden="true" />
        </NavLink>
        <div className={chrome.right}>
          <Bell count={count} />
          {signedIn ? <SignedInActions /> : <SignedOutActions />}
        </div>
      </header>

      <main className={styles.canvas}>
        {status === "loading" ? (
          <div className={styles.loadingBar} aria-label="Loading your account" />
        ) : null}
        <Outlet />
        <footer className={styles.footer}>
          <span>A calmer place to study.</span>
          <nav aria-label="Policies">
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/guidelines">Guidelines</Link>
            <button type="button" onClick={() => setFeedbackOpen(true)}>
              Feedback
            </button>
          </nav>
        </footer>
      </main>
      <FeedbackDialog
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        page={location.pathname}
      />

      <MobileNav staff={staff} signedIn={signedIn} />
    </div>
  );
}
