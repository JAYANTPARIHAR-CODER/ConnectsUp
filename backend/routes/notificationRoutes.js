const Notification = require("../models/Notification");
const { sendJson, sendError } = require("../utils/bodyParser");
const { requireAuth } = require("../middleware/auth");

function registerNotificationRoutes(router) {
  // GET /api/notifications
  router.get("/api/notifications", async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
      const notifications = await Notification.find({
        recipientId: req.user.id,
      })
        .populate("senderId", "username name avatar")
        .sort({ createdAt: -1 });

      const formattedNotifications = notifications.map((notification) => {
        const sender = notification.senderId;

        return {
          id: notification._id.toString(),
          recipientId: notification.recipientId.toString(),
          senderId: sender?._id?.toString(),
          sender: sender
            ? {
                id: sender._id.toString(),
                username: sender.username,
                name: sender.name,
                avatar: sender.avatar,
              }
            : null,
          type: notification.type,
          refId: notification.refId,
          text: notification.text,
          isRead: notification.isRead,
          createdAt: notification.createdAt,
        };
      });

      const unreadCount = formattedNotifications.filter(
        (notification) => !notification.isRead,
      ).length;

      return sendJson(res, 200, {
        success: true,
        notifications: formattedNotifications,
        unreadCount,
      });
    } catch (error) {
      console.error("Get notifications error:", error);
      return sendError(res, 500, "Failed to fetch notifications");
    }
  });

  // PATCH /api/notifications/read-all
  router.patch("/api/notifications/read-all", async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
      const result = await Notification.updateMany(
        {
          recipientId: req.user.id,
          isRead: false,
        },
        {
          $set: { isRead: true },
        },
      );

      return sendJson(res, 200, {
        success: true,
        message: `Marked ${result.modifiedCount} notifications as read`,
      });
    } catch (error) {
      console.error("Mark all notifications read error:", error);
      return sendError(res, 500, "Failed to mark notifications as read");
    }
  });

  // PATCH /api/notifications/:id/read
  router.patch("/api/notifications/:id/read", async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
      const marked = await Notification.findOneAndUpdate(
        {
          _id: req.params.id,
          recipientId: req.user.id,
        },
        {
          $set: { isRead: true },
        },
        { new: true },
      );

      if (!marked) {
        return sendError(res, 404, "Notification not found or unauthorized");
      }

      return sendJson(res, 200, {
        success: true,
        message: "Notification marked as read",
      });
    } catch (error) {
      console.error("Mark notification read error:", error);
      return sendError(res, 500, "Failed to mark notification as read");
    }
  });
}

module.exports = { registerNotificationRoutes };
