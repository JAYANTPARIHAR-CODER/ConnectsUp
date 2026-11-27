import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import { Home, Search, PlusSquare, Film } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import Avatar from "../../Common/Avatar";
import CreateModal from "../../Feed/CreatePostModal";

export default function MobileNav() {
  const { user } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  return (
    <>
      <nav
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          height: "52px",
          backgroundColor: "var(--bg-primary)",
          borderTop: "1px solid var(--border-color)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-around",
          zIndex: 90,
          padding: "0 8px",
        }}
        className="mobile-nav-root"
      >
        <NavLink
          to="/"
          style={({ isActive }) => ({
            color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
            display: "flex",
            padding: "8px",
          })}
        >
          <Home size={24} />
        </NavLink>

        <NavLink
          to="/search"
          style={({ isActive }) => ({
            color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
            display: "flex",
            padding: "8px",
          })}
        >
          <Search size={24} />
        </NavLink>

        <button
          onClick={() => setIsCreateOpen(true)}
          style={{
            display: "flex",
            padding: "8px",
            color: "var(--text-primary)",
          }}
        >
          <PlusSquare size={24} />
        </button>

        <NavLink
          to="/reels"
          style={({ isActive }) => ({
            color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
            display: "flex",
            padding: "8px",
          })}
        >
          <Film size={24} />
        </NavLink>

        {user && (
          <NavLink
            to={`/profile/${user.username}`}
            style={{ display: "flex", padding: "6px" }}
          >
            <Avatar src={user.avatar} size="xs" />
          </NavLink>
        )}
      </nav>

      <style>{`
        @media (min-width: 769px) {
          .mobile-nav-root {
            display: none !important;
          }
        }
      `}</style>

      {isCreateOpen && (
        <CreateModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
    </>
  );
}
