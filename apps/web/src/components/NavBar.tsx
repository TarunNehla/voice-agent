import { useEffect, useRef, useState } from "react";
import { signOut } from "../lib/auth-client";

type Props = {
  userName?: string | null;
  userEmail?: string | null;
  active: "start" | "sessions" | "detail" | "call";
  onStart: () => void;
  onSessions: () => void;
};

export function NavBar({ userName, userEmail, active, onStart, onSessions }: Props) {
  const initial = (userName || userEmail || "U")[0].toUpperCase();
  const sessionsActive = active === "sessions" || active === "detail";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function onDocClick(event: MouseEvent) {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <div className="nav-header" role="banner">
      <button className="nav-brand" onClick={onStart} type="button" aria-label="Go to practice">
        <div className="nav-logo-box">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none">
            <rect x="4" y="1.5" width="8" height="10" rx="4" fill="var(--primary-brand)"/>
            <path d="M1.5 9a6.5 6.5 0 0013 0" stroke="var(--primary-brand)" strokeWidth="1.4" strokeLinecap="round"/>
          </svg>
        </div>
        <span>Artio</span>
      </button>

      <nav className="nav-links" aria-label="Primary navigation">
        <button
          type="button"
          className={`nav-link ${active === "start" ? "active" : ""}`}
          onClick={onStart}
        >
          Practice
        </button>
        <button
          type="button"
          className={`nav-link ${sessionsActive ? "active" : ""}`}
          onClick={onSessions}
        >
          Sessions
        </button>
      </nav>

      <div className="nav-user-wrap" ref={menuRef}>
        <button
          type="button"
          className="nav-user"
          onClick={() => setMenuOpen((open) => !open)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="Account menu"
        >
          {initial}
        </button>
        {menuOpen ? (
          <div className="nav-user-menu" role="menu">
            <button
              type="button"
              role="menuitem"
              className="nav-user-menu-item"
              onClick={() => {
                setMenuOpen(false);
                void signOut();
              }}
            >
              Sign out
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
