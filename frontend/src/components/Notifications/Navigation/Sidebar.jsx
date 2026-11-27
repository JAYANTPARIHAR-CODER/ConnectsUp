import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Home,
  Search,
  Compass,
  Film,
  MessageCircle,
  Heart,
  PlusSquare,
  ShieldCheck,
  LogOut,
  Sparkles,
  Sun,
  Moon,
  UserCheck,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";

import Avatar from "../../Common/Avatar";
import CreateModal from "../../Feed/CreatePostModal";

export default function Sidebar() {
  const { user, unreadCounts, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const navItems = [
    { label: "Home", path: "/", icon: Home },
    { label: "Search", path: "/search", icon: Search },
    { label: "Explore", path: "/explore", icon: Compass },
    { label: "Reels", path: "/reels", icon: Film },
    {
      label: "Messages",
      path: "/messages",
      icon: MessageCircle,
      badge: unreadCounts.messages > 0 ? unreadCounts.messages : null,
    },
    {
      label: "Notifications",
      path: "/notifications",
      icon: Heart,
      badge: unreadCounts.notifications > 0 ? unreadCounts.notifications : null,
    },
  ];

  return (
    <>
      <aside
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          bottom: 0,
          width: "var(--sidebar-width)",
          backgroundColor: "var(--bg-primary)",
          borderRight: "1px solid var(--border-color)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "24px 14px 20px 14px",
          zIndex: 100,
          transition: "width 0.2s ease",
        }}
        className="sidebar-desktop"
      >
        {/* Brand Header */}
        <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
          <div
            onClick={() => navigate("/")}
            style={{
              cursor: "pointer",
              padding: "0 12px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span className="brand-text">ConnectUp</span>
            <Sparkles
              size={16}
              color="var(--brand-pink)"
              style={{ marginTop: "-8px" }}
            />
          </div>

          {/* Nav List */}
          <nav style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? "active" : ""}`
                  }
                  style={({ isActive }) => ({
                    display: "flex",
                    alignItems: "center",
                    gap: "16px",
                    padding: "12px 14px",
                    borderRadius: "var(--radius-md)",
                    color: isActive
                      ? "var(--text-primary)"
                      : "var(--text-secondary)",
                    fontWeight: isActive ? 700 : 500,
                    transition: "all 0.15s ease",
                    position: "relative",
                  })}
                >
                  <div style={{ position: "relative", display: "flex" }}>
                    <Icon size={24} />
                    {item.badge && (
                      <span
                        className="badge badge-count"
                        style={{
                          position: "absolute",
                          top: "-6px",
                          right: "-8px",
                          fontSize: "10px",
                          border: "2px solid #ffffff",
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="nav-label">{item.label}</span>
                </NavLink>
              );
            })}

            {/* Create Button */}
            <button
              onClick={() => setIsCreateOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "16px",
                padding: "12px 14px",
                borderRadius: "var(--radius-md)",
                color: "var(--text-secondary)",
                fontWeight: 500,
                transition: "all 0.15s ease",
                width: "100%",
                textAlign: "left",
              }}
              className="nav-link"
            >
              <PlusSquare size={24} />
              <span className="nav-label">Create</span>
            </button>

            {/* Profile Link */}
            {user && (
              <NavLink
                to={`/profile/${user.username}`}
                className={({ isActive }) =>
                  `nav-link ${isActive ? "active" : ""}`
                }
                style={({ isActive }) => ({
                  display: "flex",
                  alignItems: "center",
                  gap: "16px",
                  padding: "10px 14px",
                  borderRadius: "var(--radius-md)",
                  color: isActive
                    ? "var(--text-primary)"
                    : "var(--text-secondary)",
                  fontWeight: isActive ? 700 : 500,
                })}
              >
                <Avatar src={user.avatar} size="xs" />
                <span className="nav-label">Profile</span>
              </NavLink>
            )}
          </nav>
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "4px",
            borderTop: "1px solid var(--border-light)",
            paddingTop: "12px",
          }}
        >
          <button
            onClick={toggleTheme}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              color: "var(--text-primary)",
              fontSize: "13px",
              fontWeight: 500,
              width: "100%",
              textAlign: "left",
            }}
            className="nav-link"
          >
            {isDark ? (
              <Sun size={20} color="#f59e0b" />
            ) : (
              <Moon size={20} color="var(--brand-purple)" />
            )}
            <span className="nav-label">
              {isDark ? "Light Theme" : "Dark Theme"}
            </span>
          </button>

          <NavLink
            to="/settings/privacy"
            style={({ isActive }) => ({
              display: "flex",
              alignItems: "center",
              gap: "16px",
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
              fontSize: "13px",
              fontWeight: 500,
            })}
            className="nav-link"
          >
            <ShieldCheck size={20} />
            <span className="nav-label">Privacy & Settings</span>
          </NavLink>

          <NavLink
            to="/settings/close-friends"
            className="nav-link"
            style={({ isActive }) => ({
              display: "flex",
              alignItems: "center",
              gap: "16px",
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
              fontSize: "13px",
              fontWeight: 500,
            })}
          >
            <UserCheck size={20} />
            <span className="nav-label">Close Friends</span>
          </NavLink>

          <button
            onClick={logout}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              color: "var(--brand-red)",
              fontSize: "13px",
              fontWeight: 500,
              width: "100%",
              textAlign: "left",
            }}
            className="nav-link"
          >
            <LogOut size={20} />
            <span className="nav-label">Log Out</span>
          </button>
        </div>
      </aside>

      <style>{`
        .nav-link:hover {
          background-color: var(--bg-secondary);
          color: var(--text-primary) !important;
        }
        .nav-link.active {
          background-color: var(--bg-hover);
        }
        @media (max-width: 1100px) {
          .nav-label {
            display: none;
          }
          .sidebar-desktop {
            align-items: center;
            padding: 24px 8px !important;
          }
          .brand-text {
            display: none !important;
          }
        }
        @media (max-width: 768px) {
          .sidebar-desktop {
            display: none !important;
          }
        }
      `}</style>

      {/* Create Modal */}
      {isCreateOpen && (
        <CreateModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
    </>
  );
}
