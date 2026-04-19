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

  const handleSelect = (fn: () => void) => {
    setMenuOpen(false);
    fn();
  };

  const onDetailOrSessions = active === "sessions" || active === "detail";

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
            {userEmail ? (
              <div className="nav-user-menu-header">
                <div className="nav-user-menu-name">{userName || "Signed in"}</div>
                <div className="nav-user-menu-email">{userEmail}</div>
              </div>
            ) : null}
            <button
              type="button"
              role="menuitem"
              className={`nav-user-menu-item ${active === "start" ? "active" : ""}`}
              onClick={() => handleSelect(onStart)}
            >
              Practice
            </button>
            <button
              type="button"
              role="menuitem"
              className={`nav-user-menu-item ${onDetailOrSessions ? "active" : ""}`}
              onClick={() => handleSelect(onSessions)}
            >
              Sessions
            </button>
            <div className="nav-user-menu-sep" />
            <button
              type="button"
              role="menuitem"
              className="nav-user-menu-item"
              onClick={() => handleSelect(() => void signOut())}
            >
              Sign out
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
