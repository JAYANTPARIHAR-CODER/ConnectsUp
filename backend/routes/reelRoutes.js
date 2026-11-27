const dataStore = require('../dataStore');
const { parseJsonBody, sendJson, sendError } = require('../utils/bodyParser');
const { requireAuth, optionalAuth } = require('../middleware/auth');

function registerReelRoutes(router) {
  // GET /api/reels - Vertical Reels Feed
  router.get('/api/reels', async (req, res) => {
    optionalAuth(req);
    const viewerId = req.user ? req.user.id : null;
    const reels = dataStore.getReels(viewerId);

    return sendJson(res, 200, {
      success: true,
      reels,
    });
  });

  // POST /api/reels - Create Reel
  router.post('/api/reels', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const body = await parseJsonBody(req);
    const { videoUrl, caption } = body;

    if (!videoUrl) {
      return sendError(res, 400, 'Video file or URL is required for Reel');
    }

    const reel = dataStore.addReel(req.user.id, videoUrl, caption);

    return sendJson(res, 201, {
      success: true,
      message: 'Reel uploaded successfully',
      reel: {
        id: reel.id,
        videoUrl: reel.videoUrl,
        caption: reel.caption,
        likesCount: 0,
        hasLiked: false,
        commentsCount: 0,
        author: dataStore.toSafeUser(req.user, req.user.id),
        createdAt: reel.createdAt,
      },
    });
  });

  // POST /api/reels/:id/like - Like reel
  router.post('/api/reels/:id/like', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const result = dataStore.toggleLikeReel(req.params.id, req.user.id);
    if (!result) {
      return sendError(res, 404, 'Reel not found');
    }

    return sendJson(res, 200, {
      success: true,
      ...result,
    });
  });

  // DELETE /api/reels/:id/like - Unlike reel
  router.delete('/api/reels/:id/like', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const reel = dataStore.reels.get(req.params.id);
    if (!reel) {
      return sendError(res, 404, 'Reel not found');
    }

    reel.likes.delete(req.user.id);

    return sendJson(res, 200, {
      success: true,
      liked: false,
      likesCount: reel.likes.size,
    });
  });

  // GET /api/reels/:id/comments - Comments for reel
  router.get('/api/reels/:id/comments', async (req, res) => {
    optionalAuth(req);
    const reel = dataStore.reels.get(req.params.id);
    if (!reel) {
      return sendError(res, 404, 'Reel not found');
    }

    return sendJson(res, 200, {
      success: true,
      comments: reel.comments,
    });
  });

  // POST /api/reels/:id/comments - Add comment to reel
  router.post('/api/reels/:id/comments', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const body = await parseJsonBody(req);
    const { text } = body;

    if (!text || !text.trim()) {
      return sendError(res, 400, 'Comment text cannot be empty');
    }

    const comment = dataStore.addReelComment(req.params.id, req.user.id, text.trim());
    if (!comment) {
      return sendError(res, 404, 'Reel not found');
    }

    return sendJson(res, 201, {
      success: true,
      comment,
    });
  });
}

module.exports = { registerReelRoutes };
