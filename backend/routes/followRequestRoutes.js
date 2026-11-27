const dataStore = require("../dataStore");
const { parseJsonBody, sendJson, sendError } = require("../utils/bodyParser");
const { requireAuth } = require("../middleware/auth");

function registerFollowRequestRoutes(router) {
  // GET /api/follow-requests
  router.get("/api/follow-requests", async (req, res) => {
    if (!(await requireAuth(req, res))) return;

    try {
      const requests = dataStore.getPendingFollowRequests(req.user.id);

      return sendJson(res, 200, {
        success: true,
        requests,
      });
    } catch (error) {
      console.error("Get follow requests error:", error);
      return sendError(res, 500, "Failed to fetch follow requests");
    }
  });

  // PATCH /api/follow-requests/:id
  router.patch("/api/follow-requests/:id", async (req, res) => {
    if (!(await requireAuth(req, res))) return;

    try {
      const body = await parseJsonBody(req);
      const action = body.action;

      if (!["accept", "reject"].includes(action)) {
        return sendError(res, 400, "Action must be accept or reject");
      }

      const result = dataStore.respondToFollowRequest(
        req.params.id,
        req.user.id,
        action,
      );

      if (!result) {
        return sendError(
          res,
          404,
          "Follow request not found or already processed",
        );
      }

      return sendJson(res, 200, {
        success: true,
        message:
          action === "accept"
            ? "Follow request accepted"
            : "Follow request rejected",
        result,
      });
    } catch (error) {
      console.error("Respond to follow request error:", error);
      return sendError(res, 500, "Failed to process follow request");
    }
  });
}

module.exports = { registerFollowRequestRoutes };
