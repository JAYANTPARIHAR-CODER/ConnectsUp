import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, UserPlus, MessageCircle, Film } from "lucide-react";
import { api } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import Avatar from "../Common/Avatar";

export default function NotificationItem({
  notification,
  onRead,
  onRequestHandled,
}) {
  const { showToast } = useToast();
  const [isHandled, setIsHandled] = useState(false);
  const [handling, setHandling] = useState(false);

  const handleClick = async () => {
    if (!notification.isRead) {
      try {
        await api.markNotificationRead(notification.id);
        if (onRead) onRead(notification.id);
      } catch (e) {}
    }
  };

  const handleRequest = async (e, action) => {
    e.stopPropagation();
    setHandling(true);
    try {
      const res = await api.respondFollowRequest(notification.refId, action);
      if (res.success) {
        setIsHandled(true);
        showToast(
          action === "accept"
            ? "Follow request accepted"
            : "Follow request declined",
          "info",
        );
        if (onRequestHandled) onRequestHandled(notification.id);
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setHandling(false);
    }
  };

  const renderIcon = () => {
    switch (notification.type) {
      case "like":
      case "reel_like":
        return <Heart size={14} fill="#ef4444" stroke="none" />;
      case "comment":
      case "reel_comment":
        return <MessageCircle size={14} color="var(--brand-purple)" />;
      case "follow":
      case "follow_request":
      case "follow_accept":
        return <UserPlus size={14} color="var(--brand-blue)" />;
      default:
        return null;
    }
  };

  return (
    <div
      onClick={handleClick}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 16px",
        backgroundColor: notification.isRead
          ? "#ffffff"
          : "rgba(121, 40, 202, 0.04)",
        borderBottom: "1px solid var(--border-light)",
        cursor: "pointer",
        transition: "background-color 0.15s ease",
      }}
      className="notif-item"
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}
      >
        <div style={{ position: "relative" }}>
          <Avatar
            src={notification.sender?.avatar}
            username={notification.sender?.username}
            size="md"
            linkToProfile={true}
          />
          <div
            style={{
              position: "absolute",
              bottom: "-2px",
              right: "-2px",
              backgroundColor: "#ffffff",
              borderRadius: "50%",
              padding: "2px",
              display: "flex",
              boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
            }}
          >
            {renderIcon()}
          </div>
        </div>

        <div style={{ fontSize: "13px", lineHeight: 1.4 }}>
          <Link
            to={`/profile/${notification.sender?.username}`}
            style={{
              fontWeight: 700,
              color: "var(--text-primary)",
              marginRight: "4px",
            }}
          >
            {notification.sender?.username}
          </Link>
          <span style={{ color: "var(--text-primary)" }}>
            {notification.text}
          </span>
          <span
            style={{
              display: "block",
              fontSize: "11px",
              color: "var(--text-muted)",
              marginTop: "2px",
            }}
          >
            {new Date(notification.createdAt).toLocaleDateString([], {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      </div>

      {/* Follow Request Action Buttons */}
      {notification.type === "follow_request" && !isHandled && (
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            onClick={(e) => handleRequest(e, "accept")}
            disabled={handling}
            className="btn btn-primary btn-sm"
          >
            Confirm
          </button>
          <button
            onClick={(e) => handleRequest(e, "reject")}
            disabled={handling}
            className="btn btn-secondary btn-sm"
          >
            Delete
          </button>
        </div>
      )}

      {isHandled && (
        <span
          style={{
            fontSize: "12px",
            color: "var(--text-secondary)",
            fontWeight: 500,
          }}
        >
          Responded
        </span>
      )}

      <style>{`
        .notif-item:hover {
          background-color: var(--bg-hover) !important;
        }
      `}</style>
    </div>
  );
}
