const dataStore = require('../dataStore');
const { parseJsonBody, sendJson, sendError } = require('../utils/bodyParser');
const { requireAuth } = require('../middleware/auth');

function registerConversationRoutes(router) {
  // GET /api/conversations - List conversations
  router.get('/api/conversations', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const list = dataStore.getConversations(req.user.id);
    return sendJson(res, 200, {
      success: true,
      conversations: list,
    });
  });

  // POST /api/conversations - Create or find conversation with target user
  router.post('/api/conversations', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const body = await parseJsonBody(req);
    const { targetUserId } = body;

    if (!targetUserId) {
      return sendError(res, 400, 'targetUserId is required');
    }

    if (targetUserId === req.user.id) {
      return sendError(res, 400, 'Cannot message yourself');
    }

    const targetUser = dataStore.getUserById(targetUserId);
    if (!targetUser) {
      return sendError(res, 404, 'User not found');
    }

    const conversation = dataStore.getOrCreateConversation(req.user.id, targetUserId);

    return sendJson(res, 200, {
      success: true,
      conversation: {
        id: conversation.id,
        otherUser: dataStore.toSafeUser(targetUser, req.user.id),
      },
    });
  });

  // GET /api/conversations/:id/messages - Message history
  router.get('/api/conversations/:id/messages', async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
      const messages = dataStore.getMessages(req.params.id, req.user.id);
      return sendJson(res, 200, {
        success: true,
        messages,
      });
    } catch (err) {
      return sendError(res, 403, err.message);
    }
  });

  // POST /api/conversations/:id/messages - Send message
  router.post('/api/conversations/:id/messages', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const body = await parseJsonBody(req);
    const { text } = body;

    if (!text || !text.trim()) {
      return sendError(res, 400, 'Message text cannot be empty');
    }

    try {
      const message = dataStore.addMessage(req.params.id, req.user.id, text.trim());
      return sendJson(res, 201, {
        success: true,
        message,
      });
    } catch (err) {
      return sendError(res, 400, err.message);
    }
  });

  // PATCH /api/conversations/:id/read - Mark conversation as read
  router.patch('/api/conversations/:id/read', async (req, res) => {
    if (!requireAuth(req, res)) return;

    const conv = dataStore.conversations.get(req.params.id);
    if (!conv || !conv.participants.includes(req.user.id)) {
      return sendError(res, 404, 'Conversation not found');
    }

    for (const msg of dataStore.messages.values()) {
      if (msg.conversationId === req.params.id && msg.receiverId === req.user.id) {
        msg.isRead = true;
      }
    }

    return sendJson(res, 200, {
      success: true,
      message: 'Marked conversation as read',
    });
  });
}

module.exports = { registerConversationRoutes };
