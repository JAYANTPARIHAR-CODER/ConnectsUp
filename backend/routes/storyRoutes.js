const dataStore = require('../dataStore');
const { parseJsonBody, sendJson, sendError } = require('../utils/bodyParser');
const { requireAuth, optionalAuth } = require('../middleware/auth');

function registerStoryRoutes(router) {
  // GET /api/stories - Active stories (< 24 hours old)
  router.get('/api/stories', async (req, res) => {
    optionalAuth(req);
    const viewerId = req.user ? req.user.id : null;
    const storiesGrouped = dataStore.getActiveStories(viewerId);

    return sendJson(res, 200, {
      success: true,
      stories: storiesGrouped,
    });
  });

  // POST /api/stories - Create Story
  router.post('/api/stories', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const body = await parseJsonBody(req);
    const { image } = body;

    if (!image) {
      return sendError(res, 400, 'Image URL or file is required for story');
    }

    const story = dataStore.addStory(req.user.id, image);

    return sendJson(res, 201, {
      success: true,
      message: 'Story posted successfully',
      story: {
        id: story.id,
        image: story.image,
        createdAt: story.createdAt,
        viewsCount: 0,
      },
    });
  });

  // POST /api/stories/:id/view - Track View
  router.post('/api/stories/:id/view', async (req, res) => {
    optionalAuth(req);
    const viewerId = req.user ? req.user.id : 'guest-' + (req.socket.remoteAddress || 'ip');
    const recorded = dataStore.recordStoryView(req.params.id, viewerId);

    if (!recorded) {
      return sendError(res, 404, 'Story not found or expired');
    }

    return sendJson(res, 200, {
      success: true,
      message: 'View recorded',
    });
  });
}

module.exports = { registerStoryRoutes };
