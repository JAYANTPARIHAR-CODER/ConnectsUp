import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Settings, Lock, MessageCircle, Archive } from "lucide-react";
import { api } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import Avatar from "../Common/Avatar";
import Button from "../Common/Button";
import FollowersModal from "./FollowersModal";

export default function ProfileHeader({
  profileUser,
  isSelf,
  onProfileUpdated,
}) {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [followStatus, setFollowStatus] = useState(
    profileUser.followStatus || "none",
  );
  const [followersCount, setFollowersCount] = useState(
    profileUser.followersCount || 0,
  );
  const [followersModalOpen, setFollowersModalOpen] = useState(false);
  const [followersModalType, setFollowersModalType] = useState("followers");

  const handleFollowToggle = async () => {
    try {
      if (followStatus === "following" || followStatus === "pending") {
        const res = await api.unfollowUser(profileUser.id);
        if (res.success) {
          setFollowStatus("none");
          if (followStatus === "following") {
            setFollowersCount((prev) => Math.max(0, prev - 1));
          }
          showToast("Unfollowed", "info");
          if (onProfileUpdated) onProfileUpdated();
        }
      } else {
        const res = await api.followUser(profileUser.id);
        if (res.success) {
          setFollowStatus(res.status);
          if (res.status === "following") {
            setFollowersCount((prev) => prev + 1);
          }
          showToast(res.message || "Followed", "success");
          if (onProfileUpdated) onProfileUpdated();
        }
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleStartMessage = async () => {
    try {
      const res = await api.startConversation(profileUser.id);
      if (res.success && res.conversation) {
        navigate(`/messages?conversationId=${res.conversation.id}`);
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <>
      <header
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "24px",
          padding: "24px 16px",
          maxWidth: "935px",
          width: "100%",
          margin: "0 auto",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: "32px" }}>
          {/* Avatar */}
          <div style={{ flexShrink: 0 }}>
            <Avatar src={profileUser.avatar} size="xxl" />
          </div>

          {/* Profile Information */}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "16px",
            }}
          >
            {/* Top row: username & actions */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "16px",
                flexWrap: "wrap",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <h2 style={{ fontSize: "20px", fontWeight: 600 }}>
                  {profileUser.username}
                </h2>
                {profileUser.isPrivate && (
                  <span
                    title="Private Account"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <Lock size={16} />
                  </span>
                )}
              </div>

              {isSelf ? (
                <div style={{ display: "flex", gap: "10px" }}>
                  <Link to="/edit-profile" className="btn btn-secondary btn-sm">
                    Edit Profile
                  </Link>
                  <Link
                    to="/archive"
                    className="btn btn-secondary btn-sm"
                    title="Archive"
                  >
                    <Archive size={16} />
                    <span>Archive</span>
                  </Link>
                  <Link
                    to="/settings/privacy"
                    className="btn btn-secondary btn-sm"
                    title="Privacy Settings"
                  >
                    <Settings size={16} />
                  </Link>
                </div>
              ) : (
                <div style={{ display: "flex", gap: "10px" }}>
                  <Button
                    variant={
                      followStatus === "following" || followStatus === "pending"
                        ? "secondary"
                        : "primary"
                    }
                    size="sm"
                    onClick={handleFollowToggle}
                  >
                    {followStatus === "following"
                      ? "Following"
                      : followStatus === "pending"
                        ? "Requested"
                        : "Follow"}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<MessageCircle size={16} />}
                    onClick={handleStartMessage}
                  >
                    Message
                  </Button>
                </div>
              )}
            </div>

            {/* Stats row */}
            <div style={{ display: "flex", gap: "32px", fontSize: "15px" }}>
              <div>
                <strong>{profileUser.postsCount || 0}</strong> posts
              </div>
              <div
                style={{ cursor: "pointer" }}
                onClick={() => {
                  setFollowersModalType("followers");
                  setFollowersModalOpen(true);
                }}
              >
                <strong>{followersCount}</strong> followers
              </div>
              <div
                style={{ cursor: "pointer" }}
                onClick={() => {
                  setFollowersModalType("following");
                  setFollowersModalOpen(true);
                }}
              >
                <strong>{profileUser.followingCount || 0}</strong> following
              </div>
            </div>

            {/* Bio & Full Name */}
            <div>
              <div style={{ fontWeight: 700, fontSize: "14px" }}>
                {profileUser.name}
              </div>
              {profileUser.bio && (
                <p
                  style={{
                    marginTop: "4px",
                    fontSize: "14px",
                    whiteSpace: "pre-wrap",
                    color: "var(--text-primary)",
                  }}
                >
                  {profileUser.bio}
                </p>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Followers / Following Modal */}
      {followersModalOpen && (
        <FollowersModal
          isOpen={followersModalOpen}
          onClose={() => setFollowersModalOpen(false)}
          userId={profileUser.id}
          type={followersModalType}
        />
      )}
    </>
  );
}
