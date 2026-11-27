import React, { useEffect, useState } from "react";
import { RotateCcw, Archive as ArchiveIcon } from "lucide-react";
import { NavLink } from "react-router-dom";
import { api } from "../services/api";
import { useToast } from "../context/ToastContext";
import Loader from "../components/Common/Loader";
import EmptyState from "../components/Common/EmptyState";

export default function ArchivePage() {
  const { showToast } = useToast();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getArchivedPosts();
      setPosts(res.posts || []);
    } catch (err) {
      setError(err.message || "Failed to load archived posts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const restore = async (id) => {
    try {
      await api.unarchivePost(id);
      setPosts((current) => current.filter((post) => post.id !== id));
      showToast("Post restored", "success");
    } catch (err) {
      showToast(err.message || "Failed to restore post", "error");
    }
  };

  return (
    <div style={{ width: "100%", maxWidth: "935px", margin: "0 auto", padding: "24px 16px" }}>
      <nav
        aria-label="Archive sections"
        style={{ display: "flex", gap: "20px", borderBottom: "1px solid var(--border-color)", marginBottom: "20px" }}
      >
        <NavLink to="/archive" end style={({ isActive }) => ({
          padding: "10px 4px",
          color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
          borderBottom: isActive ? "2px solid var(--brand-purple)" : "2px solid transparent",
          fontWeight: 600,
          textDecoration: "none",
        })}>Posts Archive</NavLink>
        <NavLink to="/stories/archive" style={({ isActive }) => ({
          padding: "10px 4px",
          color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
          borderBottom: isActive ? "2px solid var(--brand-purple)" : "2px solid transparent",
          fontWeight: 600,
          textDecoration: "none",
        })}>Stories Archive</NavLink>
      </nav>
      <h1 style={{ fontSize: "24px", marginBottom: "20px" }}>Posts Archive</h1>
      {loading ? (
        <Loader text="Loading archive..." />
      ) : error ? (
        <EmptyState title="Unable to load archive" message={error} />
      ) : !posts.length ? (
        <EmptyState
          icon={<ArchiveIcon size={32} />}
          title="No archived posts"
          message="Posts you archive will appear here."
        />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px" }}>
          {posts.map((post) => (
            <div key={post.id} style={{ position: "relative", paddingTop: "100%", borderRadius: "var(--radius-sm)", overflow: "hidden", background: "#111827" }}>
              <img
                src={(post.images && post.images[0]) || ""}
                alt={post.caption || "Archived post"}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
              />
              {post.caption && (
                <p
                  style={{
                    position: "absolute",
                    left: "8px",
                    right: "8px",
                    bottom: "48px",
                    margin: 0,
                    color: "#fff",
                    fontSize: "12px",
                    textShadow: "0 1px 3px rgba(0,0,0,.8)",
                    overflow: "hidden",
                    display: "-webkit-box",
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: "vertical",
                  }}
                >
                  {post.caption}
                </p>
              )}
              <button
                onClick={() => restore(post.id)}
                title="Restore post"
                style={{
                  position: "absolute",
                  right: "8px",
                  bottom: "8px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 10px",
                  borderRadius: "20px",
                  background: "rgba(0,0,0,0.75)",
                  color: "#fff",
                  fontSize: "12px",
                }}
              >
                <RotateCcw size={14} /> Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
