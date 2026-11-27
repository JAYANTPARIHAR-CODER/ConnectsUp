const dataStore = require('../dataStore');
const { parseJsonBody, sendJson, sendError } = require('../utils/bodyParser');
const { requireAuth, optionalAuth } = require('../middleware/auth');

function registerFollowRoutes(router) {
  // POST /api/users/:id/follow
  router.post('/api/users/:id/follow', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const targetUserId = req.params.id;
    if (targetUserId === req.user.id) {
      return sendError(res, 400, 'You cannot follow yourself');
    }

    const targetUser = dataStore.getUserById(targetUserId);
    if (!targetUser) {
      return sendError(res, 404, 'User not found');
    }

    try {
      const follow = dataStore.addFollow(req.user.id, targetUserId);
      return sendJson(res, 200, {
        success: true,
        status: follow.status, // 'accepted' or 'pending'
        message: follow.status === 'pending' ? 'Follow request sent' : 'Following user',
      });
    } catch (err) {
      return sendError(res, 400, err.message);
    }
  });

  // DELETE /api/users/:id/follow - Unfollow
  router.delete('/api/users/:id/follow', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const targetUserId = req.params.id;
    const removed = dataStore.removeFollow(req.user.id, targetUserId);

    return sendJson(res, 200, {
      success: true,
      removed,
      status: 'none',
    });
  });

  // GET /api/users/:id/followers
  router.get('/api/users/:id/followers', async (req, res) => {
    optionalAuth(req);
    const followers = dataStore.getFollowers(req.params.id);
    return sendJson(res, 200, {
      success: true,
      followers,
    });
  });

  // GET /api/users/:id/following
  router.get('/api/users/:id/following', async (req, res) => {
    optionalAuth(req);
    const following = dataStore.getFollowing(req.params.id);
    return sendJson(res, 200, {
      success: true,
      following,
    });
  });

  // GET /api/follow-requests - Pending requests for logged in user
  router.get('/api/follow-requests', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const requests = dataStore.getPendingFollowRequests(req.user.id);
    return sendJson(res, 200, {
      success: true,
      requests,
    });
  });

  // PATCH /api/follow-requests/:id - Accept or reject request
  router.patch('/api/follow-requests/:id', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const body = await parseJsonBody(req);
    const { action } = body; // 'accept' or 'reject'

    if (!['accept', 'reject'].includes(action)) {
      return sendError(res, 400, 'Action must be "accept" or "reject"');
    }

    const result = dataStore.respondToFollowRequest(req.params.id, req.user.id, action);
    if (!result) {
      return sendError(res, 404, 'Follow request not found or unauthorized');
    }

    return sendJson(res, 200, {
      success: true,
      action,
      result,
    });
  });
}

module.exports = { registerFollowRoutes };
