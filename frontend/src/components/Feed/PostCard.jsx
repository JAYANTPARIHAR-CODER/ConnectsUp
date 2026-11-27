import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Send,
  Trash2,
  Flag,
  Copy,
  Pin,
  PinOff,
  Archive,
} from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Avatar from "../Common/Avatar";

export default function PostCard({ post, onDelete, onUpdate }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [hasLiked, setHasLiked] = useState(post.hasLiked);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [hasSaved, setHasSaved] = useState(Boolean(post.hasSaved));
  const [isSaving, setIsSaving] = useState(false);
  const saveRequestInFlight = useRef(false);
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [showHeartAnim, setShowHeartAnim] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isPinned, setIsPinned] = useState(Boolean(post.isPinned));

  // Comments state
  const [comments, setComments] = useState([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);

  const images =
    post.images && post.images.length > 0
      ? post.images
      : [
          "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=80",
        ];
  const currentImage = images[currentImgIndex];

  const imageSrc = currentImage.startsWith("http")
    ? currentImage
    : `http://localhost:3000${currentImage}`;
  const isOwner = user?.id === post.userId;

  // Toggle Like
  const handleLike = async () => {
    try {
      const res = hasLiked
        ? await api.unlikePost(post.id)
        : await api.likePost(post.id);
      if (res.success) {
        setHasLiked(res.liked);
        setLikesCount(res.likesCount);
      }
    } catch (err) {
      showToast(err.message || "Error updating like", "error");
    }
  };

  // Double tap to like
  const handleDoubleTap = () => {
    if (!hasLiked) {
      handleLike();
    }
    setShowHeartAnim(true);
    setTimeout(() => setShowHeartAnim(false), 900);
  };

  // Toggle Save
  const handleSave = async () => {
    if (saveRequestInFlight.current) return;

    const previousSavedState = hasSaved;
    const nextSavedState = !previousSavedState;
    saveRequestInFlight.current = true;
    setIsSaving(true);
    setHasSaved(nextSavedState);

    try {
      const res = nextSavedState
        ? await api.savePost(post.id)
        : await api.unsavePost(post.id);
      if (!res.success) throw new Error(res.error || "Failed to update saved post");

      const savedState =
        typeof res.isSaved === "boolean" ? res.isSaved : Boolean(res.saved);
      setHasSaved(savedState);
      showToast(
        savedState ? "Saved to bookmarks" : "Removed from bookmarks",
        "info",
      );
      if (onUpdate) onUpdate({ ...post, hasSaved: savedState });
    } catch (err) {
      setHasSaved(previousSavedState);
      showToast(err.message || "Error updating saved post", "error");
    } finally {
      saveRequestInFlight.current = false;
      setIsSaving(false);
    }
  };

  // Copy link
  const handleCopyLink = () => {
    const url = `${window.location.origin}/post/${post.id}`;
    navigator.clipboard.writeText(url).then(() => {
      showToast("Post link copied to clipboard!", "success");
      setShowMenu(false);
    });
  };

  // Report post
  const handleReport = async () => {
    try {
      await api.reportPost(post.id);
      showToast("Post reported for review", "info");
      setShowMenu(false);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  // Delete post
  const handleDelete = async () => {
    if (window.confirm("Are you sure you want to delete this post?")) {
      try {
        await api.deletePost(post.id);
        showToast("Post deleted", "success");
        if (onDelete) onDelete(post.id);
      } catch (err) {
        showToast(err.message, "error");
      }
    }
  };

  const handlePin = async () => {
    try {
      const res = await api.pinPost(post.id, !isPinned);
      if (res.success) {
        setIsPinned(!isPinned);
        showToast(isPinned ? "Post unpinned" : "Post pinned", "success");
        setShowMenu(false);
        if (onUpdate) onUpdate(res.post);
      }
    } catch (err) {
      showToast(err.message, "error");
      setShowMenu(false);
    }
  };

  const handleArchive = async () => {
    try {
      await api.archivePost(post.id);
      showToast("Post archived", "success");
      setShowMenu(false);
      if (onDelete) onDelete(post.id);
    } catch (err) {
      showToast(err.message, "error");
      setShowMenu(false);
    }
  };

  // Load comments
  const loadComments = async () => {
    try {
      const res = await api.getComments(post.id);
      if (res.success) {
        setComments(res.comments);
        setCommentsLoaded(true);
        setShowComments(true);
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  // Add comment
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;

    try {
      const res = await api.addComment(
        post.id,
        newCommentText.trim(),
        replyingTo?.id,
      );
      if (res.success) {
        setComments((prev) => [...prev, res.comment]);
        setCommentsCount((prev) => prev + 1);
        setNewCommentText("");
        setReplyingTo(null);
        setShowComments(true);
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  // Format caption with clickable hashtags
  const renderCaption = (text) => {
    if (!text) return null;
    const parts = text.split(/(#[a-zA-Z0-9_]+)/g);
    return parts.map((part, index) => {
      if (part.startsWith("#")) {
        return (
          <Link
            key={index}
            to={`/search?q=${encodeURIComponent(part)}`}
            style={{
              color: "var(--brand-purple)",
              fontWeight: 600,
              marginRight: "3px",
            }}
          >
            {part}
          </Link>
        );
      }
      return part;
    });
  };

  return (
    <article
      className="card"
      style={{
        width: "100%",
        maxWidth: "630px",
        marginBottom: "24px",
        backgroundColor: "var(--bg-primary)",
        position: "relative",
      }}
    >
      {/* 1. Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Avatar
            src={post.author?.avatar}
            username={post.author?.username}
            size="sm"
            linkToProfile={true}
          />
          <div>
            <Link
              to={`/profile/${post.author?.username}`}
              style={{
                fontWeight: 700,
                fontSize: "14px",
                color: "var(--text-primary)",
              }}
            >
              {post.author?.username}
            </Link>
            <span
              style={{
                fontSize: "11px",
                color: "var(--text-secondary)",
                marginLeft: "6px",
              }}
            >
              •{" "}
              {new Date(post.createdAt).toLocaleDateString([], {
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
        </div>

        {/* 3-dots Menu */}
        <div style={{ position: "relative" }}>
          <button
            onClick={() => setShowMenu(!showMenu)}
            style={{ padding: "6px", color: "var(--text-secondary)" }}
          >
            <MoreHorizontal size={20} />
          </button>

          {showMenu && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                right: 0,
                backgroundColor: "var(--bg-primary)",
                border: "1px solid var(--border-color)",
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--shadow-md)",
                width: "160px",
                zIndex: 20,
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
              }}
            >
              <button
                onClick={handleCopyLink}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 14px",
                  fontSize: "13px",
                  color: "var(--text-primary)",
                  textAlign: "left",
                }}
                className="nav-link"
              >
                <Copy size={16} />
                <span>Copy Link</span>
              </button>

              <button
                onClick={handleReport}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 14px",
                  fontSize: "13px",
                  color: "var(--text-secondary)",
                  textAlign: "left",
                }}
                className="nav-link"
              >
                <Flag size={16} />
                <span>Report Post</span>
              </button>

              {isOwner && (
                <>
                  <button
                    onClick={handlePin}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "10px 14px",
                      fontSize: "13px",
                      color: "var(--text-primary)",
                      textAlign: "left",
                    }}
                    className="nav-link"
                  >
                    {isPinned ? <PinOff size={16} /> : <Pin size={16} />}
                    <span>{isPinned ? "Unpin from Profile" : "Pin to Profile"}</span>
                  </button>
                  <button
                    onClick={handleArchive}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "10px 14px",
                      fontSize: "13px",
                      color: "var(--text-primary)",
                      textAlign: "left",
                    }}
                    className="nav-link"
                  >
                    <Archive size={16} />
                    <span>Archive</span>
                  </button>
                <button
                  onClick={handleDelete}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 14px",
                    fontSize: "13px",
                    color: "var(--brand-red)",
                    textAlign: "left",
                    borderTop: "1px solid var(--border-light)",
                  }}
                  className="nav-link"
                >
                  <Trash2 size={16} />
                  <span>Delete</span>
                </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. Media Image Carousel */}
      <div
        style={{
          position: "relative",
          width: "100%",
          paddingTop: "100%", // 1:1 Aspect Ratio Instagram Style
          backgroundColor: "#000000",
          cursor: "pointer",
        }}
        onDoubleClick={handleDoubleTap}
      >
        <img
          src={imageSrc}
          alt={post.caption || "Post image"}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />

        {/* Double tap Heart Animation */}
        {showHeartAnim && (
          <div
            className="heart-burst-animate"
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              color: "#ffffff",
              pointerEvents: "none",
              filter: "drop-shadow(0 0 12px rgba(255, 0, 128, 0.8))",
            }}
          >
            <Heart size={90} fill="#ff0080" stroke="none" />
          </div>
        )}

        {/* Multi-image arrows */}
        {images.length > 1 && (
          <>
            {currentImgIndex > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentImgIndex((prev) => prev - 1);
                }}
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "10px",
                  transform: "translateY(-50%)",
                  background: "rgba(255,255,255,0.7)",
                  borderRadius: "50%",
                  padding: "6px",
                  display: "flex",
                }}
              >
                <ChevronLeft size={20} color="#18181b" />
              </button>
            )}

            {currentImgIndex < images.length - 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentImgIndex((prev) => prev + 1);
                }}
                style={{
                  position: "absolute",
                  top: "50%",
                  right: "10px",
                  transform: "translateY(-50%)",
                  background: "rgba(255,255,255,0.7)",
                  borderRadius: "50%",
                  padding: "6px",
                  display: "flex",
                }}
              >
                <ChevronRight size={20} color="#18181b" />
              </button>
            )}

            {/* Dots */}
            <div
              style={{
                position: "absolute",
                bottom: "10px",
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                gap: "5px",
              }}
            >
              {images.map((_, i) => (
                <div
                  key={i}
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "50%",
                    backgroundColor:
                      i === currentImgIndex
                        ? "#ffffff"
                        : "rgba(255,255,255,0.4)",
                    transition: "all 0.2s",
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* 3. Action Bar */}
      <div style={{ padding: "12px 16px 8px 16px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <button
              onClick={handleLike}
              style={{
                display: "flex",
                alignItems: "center",
                color: hasLiked ? "#ef4444" : "var(--text-primary)",
                transition: "transform 0.15s ease",
              }}
              className="action-btn"
            >
              <Heart
                size={24}
                fill={hasLiked ? "#ef4444" : "none"}
                strokeWidth={hasLiked ? 0 : 2}
              />
            </button>

            <button
              onClick={() => {
                if (!commentsLoaded) loadComments();
                else setShowComments(!showComments);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                color: "var(--text-primary)",
              }}
              className="action-btn"
            >
              <MessageCircle size={24} />
            </button>

            <button
              onClick={handleCopyLink}
              style={{
                display: "flex",
                alignItems: "center",
                color: "var(--text-primary)",
              }}
              className="action-btn"
            >
              <Share2 size={24} />
            </button>
          </div>

          <button
            onClick={handleSave}
            disabled={isSaving}
            aria-label={hasSaved ? "Unsave post" : "Save post"}
            aria-busy={isSaving}
            style={{
              display: "flex",
              alignItems: "center",
              color: hasSaved ? "var(--text-primary)" : "var(--text-secondary)",
              opacity: isSaving ? 0.6 : 1,
            }}
            className="action-btn"
          >
            <Bookmark
              size={24}
              fill={hasSaved ? "var(--text-primary)" : "none"}
            />
          </button>
        </div>

        {/* Likes Count */}
        <div style={{ marginTop: "8px", fontWeight: 700, fontSize: "14px" }}>
          {likesCount} {likesCount === 1 ? "like" : "likes"}
        </div>

        {/* Caption */}
        {post.caption && (
          <div style={{ marginTop: "6px", fontSize: "14px", lineHeight: 1.4 }}>
            <Link
              to={`/profile/${post.author?.username}`}
              style={{
                fontWeight: 700,
                marginRight: "6px",
                color: "var(--text-primary)",
              }}
            >
              {post.author?.username}
            </Link>
            <span>{renderCaption(post.caption)}</span>
          </div>
        )}

        {/* View Comments Link */}
        {commentsCount > 0 && (
          <button
            onClick={() => {
              if (!commentsLoaded) loadComments();
              else setShowComments(!showComments);
            }}
            style={{
              marginTop: "6px",
              fontSize: "13px",
              color: "var(--text-secondary)",
              display: "block",
            }}
          >
            {showComments
              ? "Hide comments"
              : `View all ${commentsCount} comments`}
          </button>
        )}

        {/* Comments Section */}
        {showComments && (
          <div
            style={{
              marginTop: "10px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            {comments.map((comment) => (
              <div
                key={comment.id}
                style={{
                  fontSize: "13px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "8px",
                }}
              >
                <Avatar src={comment.author?.avatar} size="xs" />
                <div style={{ flex: 1 }}>
                  <Link
                    to={`/profile/${comment.author?.username}`}
                    style={{ fontWeight: 700, marginRight: "6px" }}
                  >
                    {comment.author?.username}
                  </Link>
                  <span>{comment.text}</span>
                  <div
                    style={{
                      display: "flex",
                      gap: "12px",
                      marginTop: "2px",
                      fontSize: "11px",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <span>
                      {new Date(comment.createdAt).toLocaleDateString()}
                    </span>
                    <button
                      onClick={() => {
                        setReplyingTo(comment);
                        setNewCommentText(`@${comment.author?.username} `);
                      }}
                      style={{
                        color: "var(--text-secondary)",
                        fontWeight: 600,
                      }}
                    >
                      Reply
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Add Comment Input Bar */}
      <form
        onSubmit={handleAddComment}
        style={{
          display: "flex",
          alignItems: "center",
          padding: "10px 16px",
          borderTop: "1px solid var(--border-light)",
          marginTop: "6px",
        }}
      >
        <input
          type="text"
          placeholder={
            replyingTo
              ? `Replying to @${replyingTo.author?.username}...`
              : "Add a comment..."
          }
          value={newCommentText}
          onChange={(e) => setNewCommentText(e.target.value)}
          style={{
            flex: 1,
            border: "none",
            fontSize: "13px",
            backgroundColor: "transparent",
            color: "var(--text-primary)",
          }}
        />
        <button
          type="submit"
          disabled={!newCommentText.trim()}
          style={{
            color: "var(--brand-purple)",
            fontWeight: 700,
            fontSize: "13px",
            opacity: newCommentText.trim() ? 1 : 0.4,
            cursor: newCommentText.trim() ? "pointer" : "default",
          }}
        >
          Post
        </button>
      </form>

      <style>{`
        .action-btn:hover {
          transform: scale(1.1);
        }
      `}</style>
    </article>
  );
}
