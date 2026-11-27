import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Heart, CheckCircle2, UserCheck } from "lucide-react";

import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { useToast } from "../context/ToastContext";

import NotificationItem from "../components/Notifications/NotificationItem";
import Loader from "../components/Common/Loader";
import EmptyState from "../components/Common/EmptyState";
import Avatar from "../components/Common/Avatar";

export default function NotificationsPage() {
  const { setNotificationsCount } = useAuth();
  const { onNotification } = useSocket();
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [followRequests, setFollowRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingRequests, setProcessingRequests] = useState([]);

  // Fetch notifications and pending follow requests
  const fetchData = useCallback(async () => {
    try {
      const [notifsResult, requestsResult] = await Promise.allSettled([
        api.getNotifications(),
        api.getFollowRequests(),
      ]);

      // Regular notifications
      if (notifsResult.status === "fulfilled") {
        const data = notifsResult.value;

        if (data.success) {
          // Follow requests are displayed separately.
          const regularNotifications = (data.notifications || []).filter(
            (notification) => notification.type !== "follow_request",
          );

          setNotifications(regularNotifications);

          setNotificationsCount(
            regularNotifications.filter((notification) => !notification.isRead)
              .length,
          );
        }
      } else {
        console.error("Notifications fetch error:", notifsResult.reason);
      }

      // Pending follow requests
      if (requestsResult.status === "fulfilled") {
        const data = requestsResult.value;

        if (data.success) {
          setFollowRequests(data.requests || []);
        }
      } else {
        console.error("Follow requests fetch error:", requestsResult.reason);

        showToast(
          requestsResult.reason?.message || "Failed to fetch follow requests",
          "error",
        );
      }
    } catch (error) {
      console.error("Fetch notifications error:", error);
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [setNotificationsCount, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Listen for real-time notifications
  useEffect(() => {
    const unsubscribe = onNotification((newNotif) => {
      if (newNotif.type === "follow_request") {
        // Refresh pending follow requests.
        fetchData();
        return;
      }

      setNotifications((prev) => {
        // Prevent duplicate notifications.
        if (prev.some((item) => item.id === newNotif.id)) {
          return prev;
        }

        return [newNotif, ...prev];
      });

      if (!newNotif.isRead) {
        setNotificationsCount((prev) => prev + 1);
      }
    });

    return unsubscribe;
  }, [onNotification, fetchData, setNotificationsCount]);

  // Mark all notifications as read
  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();

      setNotifications((prev) =>
        prev.map((notification) => ({
          ...notification,
          isRead: true,
        })),
      );

      setNotificationsCount(0);

      showToast("All notifications marked as read", "info");
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  // Accept or reject a follow request
  const handleFollowRequest = async (requestId, action) => {
    if (processingRequests.includes(requestId)) {
      return;
    }

    try {
      setProcessingRequests((prev) => [...prev, requestId]);

      const response = await api.respondFollowRequest(requestId, action);

      if (response.success) {
        setFollowRequests((prev) =>
          prev.filter((request) => request.id !== requestId),
        );

        showToast(
          action === "accept"
            ? "Follow request accepted"
            : "Follow request rejected",
          "success",
        );

        // Refresh notifications and request list.
        await fetchData();
      }
    } catch (error) {
      console.error("Follow request action failed:", error);
      showToast(error.message, "error");
    } finally {
      setProcessingRequests((prev) => prev.filter((id) => id !== requestId));
    }
  };

  // Mark an individual notification as read
  const handleNotificationRead = (id) => {
    setNotifications((prev) =>
      prev.map((notification) =>
        notification.id === id
          ? { ...notification, isRead: true }
          : notification,
      ),
    );

    setNotificationsCount((prev) => Math.max(0, prev - 1));
  };

  return (
    <div
      style={{
        width: "100%",
        maxWidth: "680px",
        padding: "24px 16px",
        margin: "0 auto",
      }}
    >
      {/* Page Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "20px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Heart size={22} color="var(--brand-pink)" />

          <h2 style={{ fontSize: "20px", fontWeight: 700 }}>Notifications</h2>
        </div>

        {notifications.some((n) => !n.isRead) && (
          <button
            onClick={handleMarkAllRead}
            style={{
              fontSize: "13px",
              fontWeight: 600,
              color: "var(--brand-purple)",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <CheckCircle2 size={16} />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Pending Follow Requests */}
      {followRequests.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: "20px",
            padding: "16px",
            backgroundColor: "var(--bg-primary)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "14px",
              fontWeight: 700,
              fontSize: "14px",
            }}
          >
            <UserCheck size={18} color="var(--brand-blue)" />

            <span>Follow Requests ({followRequests.length})</span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            {followRequests.map((req) => {
              const isProcessing = processingRequests.includes(req.id);
              const follower = req.follower;

              return (
                <div
                  key={req.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  {/* Request Sender */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <Avatar
                      src={follower?.avatar}
                      size="sm"
                      linkToProfile={true}
                      username={follower?.username}
                    />

                    <div>
                      <Link
                        to={`/profile/${follower?.username}`}
                        style={{
                          fontWeight: 700,
                          fontSize: "13px",
                          display: "block",
                          color: "var(--text-primary)",
                          textDecoration: "none",
                        }}
                      >
                        {follower?.username || "Unknown user"}
                      </Link>

                      <span
                        style={{
                          fontSize: "11px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {follower?.name || ""}
                      </span>

                      {req.createdAt && (
                        <span
                          style={{
                            display: "block",
                            fontSize: "11px",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {new Date(req.createdAt).toLocaleString(undefined, {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Confirm and Delete Buttons */}
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                    }}
                  >
                    <button
                      onClick={() => handleFollowRequest(req.id, "accept")}
                      className="btn btn-primary btn-sm"
                      disabled={isProcessing}
                    >
                      {isProcessing ? "Please wait..." : "Confirm"}
                    </button>

                    <button
                      onClick={() => handleFollowRequest(req.id, "reject")}
                      className="btn btn-secondary btn-sm"
                      disabled={isProcessing}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Regular Notifications */}
      <div
        className="card"
        style={{
          backgroundColor: "var(--bg-primary)",
        }}
      >
        {loading ? (
          <Loader text="Loading your notifications..." />
        ) : notifications.length === 0 && followRequests.length === 0 ? (
          <EmptyState
            icon={<Heart size={32} />}
            title="No notifications yet"
            message="When you get likes, comments, and new followers, they will appear right here."
          />
        ) : notifications.length === 0 ? (
          <div
            style={{
              padding: "20px",
              textAlign: "center",
              color: "var(--text-secondary)",
              fontSize: "13px",
            }}
          >
            No other notifications yet.
          </div>
        ) : (
          notifications.map((item) => (
            <NotificationItem
              key={item.id}
              notification={item}
              onRead={handleNotificationRead}
              onRequestHandled={fetchData}
            />
          ))
        )}
      </div>
    </div>
  );
}
