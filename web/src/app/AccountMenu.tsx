import IconChevronDown from "@tabler/icons-react/icons/IconChevronDown";
import IconLogout from "@tabler/icons-react/icons/IconLogout";
import IconSettings from "@tabler/icons-react/icons/IconSettings";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthProvider";
import { initialsFor } from "../lib/format";
import chrome from "./AppShellChrome.module.css";

export function AccountMenu() {
  const { me, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const name = me?.profile.display_name ?? "Learner";
  const detail = me?.user.role === "student" ? "Student" : me?.user.role;

  useEffect(() => {
    if (!open) {
      return;
    }

    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    function handlePointer(event: MouseEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className={chrome.menuWrap} ref={wrapRef}>
      <button
        type="button"
        ref={buttonRef}
        className={`${chrome.userChip} ${chrome.menuButton}`}
        aria-label="Open account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <span
          className={`${chrome.avatar} ${chrome[`tint-${me?.profile.avatar_tint ?? "mint"}`]}`}
        >
          {initialsFor(name)}
        </span>
        <span className={chrome.userText}>
          <strong>{name}</strong>
          <small>{detail}</small>
        </span>
        <IconChevronDown
          size={18}
          aria-hidden="true"
          className={open ? chrome.menuChevronOpen : chrome.menuChevron}
        />
      </button>

      {open ? (
        <div className={chrome.menu} role="menu" id={menuId} ref={menuRef}>
          <Link
            to="/settings"
            role="menuitem"
            className={chrome.menuItem}
            onClick={() => setOpen(false)}
          >
            <IconSettings size={20} aria-hidden="true" />
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            className={chrome.menuItem}
            onClick={() => void handleSignOut()}
            disabled={signingOut}
          >
            <IconLogout size={20} aria-hidden="true" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
