import React, { useEffect, useState } from "react";
import { Clock3, Trash2 } from "lucide-react";
import { NavLink } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import EmptyState from "../components/Common/EmptyState";
import Loader from "../components/Common/Loader";
import StoryViewer from "../components/Stories/StoryViewer";
import Button from "../components/Common/Button";

const audienceLabels = {
  everyone: "Public",
  followers: "Followers",
  close_friends: "Close Friends",
};

export default function StoryArchivePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [openingId, setOpeningId] = useState(null);
  const [activeStoryGroup, setActiveStoryGroup] = useState(null);

  const loadArchive = async (cursor = null, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");

    try {
      const result = await api.getStoryArchive(30, cursor);
      setStories((current) =>
        append ? [...current, ...(result.stories || [])] : result.stories || [],
      );
      setNextCursor(result.nextCursor || null);
      setHasMore(Boolean(result.hasMore));
    } catch (loadError) {
      setError(loadError.message || "Failed to load Story Archive");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadArchive();
  }, []);

  const openStory = async (story) => {
    setOpeningId(story.id);
    try {
      const result = await api.getArchivedStory(story.id);
      setActiveStoryGroup({
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          avatar: user.avatar,
        },
        stories: [result.story],
        hasUnviewed: false,
      });
    } catch (openError) {
      showToast(openError.message || "Could not open archived Story", "error");
    } finally {
      setOpeningId(null);
    }
  };

  const deleteStory = async (event, storyId) => {
    event.stopPropagation();
    if (!window.confirm("Delete this archived Story permanently?")) return;
    try {
      await api.deleteArchivedStory(storyId);
      setStories((current) => current.filter((story) => story.id !== storyId));
      showToast("Archived Story deleted", "success");
    } catch (deleteError) {
      showToast(deleteError.message || "Failed to delete archived Story", "error");
    }
  };

  return (
    <div style={{ width: "100%", maxWidth: "935px", margin: "0 auto", padding: "24px 16px" }}>
      <nav
        aria-label="Archive sections"
        style={{ display: "flex", gap: "20px", borderBottom: "1px solid var(--border-color)", marginBottom: "20px" }}
      >
        <NavLink to="/archive" style={({ isActive }) => ({
          padding: "10px 4px",
          color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
          borderBottom: isActive ? "2px solid var(--brand-purple)" : "2px solid transparent",
          fontWeight: 600,
          textDecoration: "none",
        })}>Posts Archive</NavLink>
        <NavLink to="/stories/archive" end style={({ isActive }) => ({
          padding: "10px 4px",
          color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
          borderBottom: isActive ? "2px solid var(--brand-purple)" : "2px solid transparent",
          fontWeight: 600,
          textDecoration: "none",
        })}>Stories Archive</NavLink>
      </nav>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
        <Clock3 size={22} color="var(--brand-purple)" />
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: 700 }}>Story Archive</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px" }}>
            Only you can see your expired Stories.
          </p>
        </div>
      </div>

      {loading ? (
        <Loader text="Loading Story Archive..." />
      ) : error ? (
        <EmptyState title="Unable to load Story Archive" message={error} />
      ) : stories.length === 0 ? (
        <EmptyState
          icon={<Clock3 size={32} />}
          title="No archived Stories yet"
          message="Stories are saved here after their 24-hour sharing period ends."
        />
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px" }}>
            {stories.map((story) => (
              <div
                key={story.id}
                role="button"
                tabIndex={0}
                onClick={() => openStory(story)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") openStory(story);
                }}
                aria-label={`Open archived Story from ${new Date(story.createdAt).toLocaleDateString()}`}
                style={{
                  position: "relative",
                  paddingTop: "150%",
                  borderRadius: "var(--radius-sm)",
                  overflow: "hidden",
                  background: "#111827",
                  cursor: "pointer",
                }}
              >
                {story.mediaType === "video" ? (
                  <video
                    src={story.mediaUrl}
                    muted
                    playsInline
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <img
                    src={story.mediaUrl}
                    alt={story.caption || "Archived Story"}
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                  />
                )}
                <div
                  style={{
                    position: "absolute",
                    left: "8px",
                    right: "8px",
                    bottom: "8px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "6px",
                    color: "#fff",
                    textShadow: "0 1px 3px rgba(0,0,0,.8)",
                    fontSize: "12px",
                  }}
                >
                  <span>{new Date(story.createdAt).toLocaleDateString()}</span>
                  <span
                    style={{
                      marginLeft: "auto",
                      padding: "4px 7px",
                      borderRadius: "10px",
                      background: "rgba(0,0,0,.65)",
                    }}
                  >
                    {audienceLabels[story.audience] || "Story"}
                  </span>
                  <button
                    type="button"
                    title="Delete archived Story"
                    aria-label="Delete archived Story"
                    onClick={(event) => deleteStory(event, story.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "7px",
                      borderRadius: "50%",
                      color: "#fff",
                      background: "rgba(0,0,0,.65)",
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                {openingId === story.id && (
                  <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(0,0,0,.35)" }}>
                    <Loader size="sm" text="" />
                  </div>
                )}
              </div>
            ))}
          </div>
          {hasMore && (
            <div style={{ display: "flex", justifyContent: "center", marginTop: "20px" }}>
              <Button
                variant="secondary"
                loading={loadingMore}
                onClick={() => loadArchive(nextCursor, true)}
              >
                Load more
              </Button>
            </div>
          )}
        </>
      )}

      {activeStoryGroup && (
        <StoryViewer
          storyGroup={activeStoryGroup}
          onClose={() => setActiveStoryGroup(null)}
        />
      )}
    </div>
  );
}
