import React, { useEffect, useState } from "react";
import { api } from "../services/api";
import { useToast } from "../context/ToastContext";
import Avatar from "../components/Common/Avatar";
import Loader from "../components/Common/Loader";
import Button from "../components/Common/Button";

export default function CloseFriendsPage() {
  const { showToast } = useToast();
  const [following, setFollowing] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const auth = await api.getMe();
        const [followingRes, closeRes] = await Promise.all([
          api.getFollowing(auth.user.id),
          api.getCloseFriends(),
        ]);
        setFollowing(followingRes.following || []);
        setSelected(new Set((closeRes.users || []).map((u) => u.id)));
      } catch (err) {
        showToast(err.message || "Failed to load Close Friends", "error");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [showToast]);

  const toggle = (id) => {
    setSelected((current) => {
      const next = new Set(current);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.updateCloseFriends([...selected]);
      showToast("Close Friends updated", "success");
    } catch (err) {
      showToast(err.message || "Failed to update Close Friends", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader text="Loading Close Friends..." />;
  const visible = following.filter((u) =>
    `${u.username} ${u.name}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div style={{ width: "100%", maxWidth: "620px", margin: "0 auto", padding: "24px 16px" }}>
      <h1 style={{ fontSize: "24px", marginBottom: "8px" }}>Close Friends</h1>
      <p style={{ color: "var(--text-secondary)", marginBottom: "18px" }}>
        Choose people who can view your Close Friends stories.
      </p>
      <input
        className="input-field"
        placeholder="Search users..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ width: "100%", marginBottom: "14px" }}
      />
      <div className="card" style={{ padding: "8px" }}>
        {visible.map((u) => (
          <label key={u.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px", cursor: "pointer" }}>
            <Avatar src={u.avatar} username={u.username} size="sm" />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{u.username}</div>
              <div style={{ color: "var(--text-secondary)", fontSize: "13px" }}>{u.name}</div>
            </div>
            <input type="checkbox" checked={selected.has(u.id)} onChange={() => toggle(u.id)} />
          </label>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "16px" }}>
        <Button variant="primary" loading={saving} onClick={save}>Save</Button>
      </div>
    </div>
  );
}
