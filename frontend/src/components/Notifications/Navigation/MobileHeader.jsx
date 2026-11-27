import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, MessageCircle, Sun, Moon } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";

export default function MobileHeader() {
  const { unreadCounts } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <header
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "52px",
        backgroundColor: "var(--bg-primary)",
        borderBottom: "1px solid var(--border-color)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 16px",
        zIndex: 90,
      }}
      className="mobile-header-root"
    >
      <div onClick={() => navigate("/")} style={{ cursor: "pointer" }}>
        <span className="brand-text" style={{ fontSize: "26px" }}>
          ConnectUp
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <button
          onClick={toggleTheme}
          style={{
            display: "flex",
            padding: "4px",
            color: "var(--text-primary)",
          }}
          title={isDark ? "Switch to Light" : "Switch to Dark"}
        >
          {isDark ? (
            <Sun size={22} color="#f59e0b" />
          ) : (
            <Moon size={22} color="var(--brand-purple)" />
          )}
        </button>

        <Link
          to="/notifications"
          style={{ position: "relative", display: "flex" }}
        >
          <Heart size={24} />
          {unreadCounts.notifications > 0 && (
            <span
              className="badge badge-count"
              style={{
                position: "absolute",
                top: "-4px",
                right: "-6px",
                fontSize: "9px",
              }}
            >
              {unreadCounts.notifications}
            </span>
          )}
        </Link>

        <Link to="/messages" style={{ position: "relative", display: "flex" }}>
          <MessageCircle size={24} />
          {unreadCounts.messages > 0 && (
            <span
              className="badge badge-count"
              style={{
                position: "absolute",
                top: "-4px",
                right: "-6px",
                fontSize: "9px",
              }}
            >
              {unreadCounts.messages}
            </span>
          )}
        </Link>
      </div>

      <style>{`
        @media (min-width: 769px) {
          .mobile-header-root {
            display: none !important;
          }
        }
      `}</style>
    </header>
  );
}
