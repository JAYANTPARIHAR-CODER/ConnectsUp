/**
 * In-Memory Data Store for ConnectUp
 *
 * IMPORTANT ARCHITECTURAL NOTE FOR COLLEGE VIVA:
 * As per specifications, no external database or caching layer (MongoDB, MySQL, Redis, etc.)
 * is utilized. All application state is preserved in server memory (RAM) using JavaScript
 * Map and Set collections for O(1) lookups and relational consistency.
 *
 * Limitations:
 * 1. Data resets on server restart.
 * 2. Uploaded filesystem files in /uploads/ remain intact on disk, but in-memory references reset.
 * 3. Multi-process clustering does not share in-memory state.
 */

const { generateId } = require("./utils/crypto");

class DataStore {
  constructor() {
    this.users = new Map(); // userId -> user
    this.usersByUsername = new Map(); // username.toLowerCase() -> userId
    this.usersByEmail = new Map(); // email.toLowerCase() -> userId
    this.sessions = new Map(); // token -> { userId, expiresAt }

    this.posts = new Map(); // postId -> post
    this.comments = new Map(); // commentId -> comment
    this.follows = new Map(); // followId -> follow
    this.stories = new Map(); // storyId -> story
    this.reels = new Map(); // reelId -> reel
    this.notifications = new Map(); // notifId -> notification
    this.conversations = new Map(); // convId -> conversation
    this.messages = new Map(); // messageId -> message
    this.savedPosts = new Map(); // userId -> Set<postId>
  }

  // ==================== AUTH & USERS ====================

  addUser(user) {
    this.users.set(user.id, user);
    this.usersByUsername.set(user.username.toLowerCase(), user.id);
    this.usersByEmail.set(user.email.toLowerCase(), user.id);
    if (!this.savedPosts.has(user.id)) {
      this.savedPosts.set(user.id, new Set());
    }
    return user;
  }

  getUserById(id) {
    return this.users.get(id) || null;
  }

  getUserByUsername(username) {
    if (!username) return null;
    const userId = this.usersByUsername.get(username.toLowerCase());
    return userId ? this.users.get(userId) : null;
  }

  getUserByEmail(email) {
    if (!email) return null;
    const userId = this.usersByEmail.get(email.toLowerCase());
    return userId ? this.users.get(userId) : null;
  }

  updateUser(id, updates) {
    const user = this.getUserById(id);
    if (!user) return null;

    if (
      updates.username &&
      updates.username.toLowerCase() !== user.username.toLowerCase()
    ) {
      this.usersByUsername.delete(user.username.toLowerCase());
      this.usersByUsername.set(updates.username.toLowerCase(), id);
    }

    if (
      updates.email &&
      updates.email.toLowerCase() !== user.email.toLowerCase()
    ) {
      this.usersByEmail.delete(user.email.toLowerCase());
      this.usersByEmail.set(updates.email.toLowerCase(), id);
    }

    Object.assign(user, updates);
    return user;
  }

  // Sessions
  createSession(token, userId, durationMs = 7 * 24 * 60 * 60 * 1000) {
    const expiresAt = Date.now() + durationMs;
    this.sessions.set(token, { userId, expiresAt });
    return { token, userId, expiresAt };
  }

  getSession(token) {
    const session = this.sessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  deleteSession(token) {
    return this.sessions.delete(token);
  }

  // Safe user representation (no password hash or salt returned to client)
  toSafeUser(user, currentUserId = null) {
    if (!user) return null;
    const followStatus = currentUserId
      ? this.getFollowStatus(currentUserId, user.id)
      : "none";
    const followersCount = this.getFollowersCount(user.id);
    const followingCount = this.getFollowingCount(user.id);
    const postsCount = Array.from(this.posts.values()).filter(
      (p) => p.userId === user.id,
    ).length;

    return {
      id: user.id,
      username: user.username,
      name: user.name,
      bio: user.bio || "",
      avatar: user.avatar || "",
      isPrivate: Boolean(user.isPrivate),
      createdAt: user.createdAt,
      followersCount,
      followingCount,
      postsCount,
      followStatus, // 'following' | 'pending' | 'none' | 'self'
    };
  }

  // ==================== FOLLOW SYSTEM ====================

  getFollowStatus(followerId, followingId) {
    if (followerId === followingId) return "self";
    for (const follow of this.follows.values()) {
      if (
        follow.followerId === followerId &&
        follow.followingId === followingId
      ) {
        return follow.status; // 'accepted' or 'pending'
      }
    }
    return "none";
  }

  isAllowedToViewUser(viewerId, targetUserId) {
    if (viewerId === targetUserId) return true;
    const target = this.getUserById(targetUserId);
    if (!target) return false;
    if (!target.isPrivate) return true;
    if (!viewerId) return false;
    return this.getFollowStatus(viewerId, targetUserId) === "accepted";
  }

  addFollow(followerId, followingId) {
    if (followerId === followingId) {
      throw new Error("You cannot follow yourself");
    }

    const targetUser = this.getUserById(followingId);
    if (!targetUser) {
      throw new Error("Target user not found");
    }

    // Check if already followed or pending
    for (const [id, f] of this.follows.entries()) {
      if (f.followerId === followerId && f.followingId === followingId) {
        return f;
      }
    }

    const isPending = Boolean(targetUser.isPrivate);
    const follow = {
      id: generateId(),
      followerId,
      followingId,
      status: isPending ? "pending" : "accepted",
      createdAt: new Date().toISOString(),
    };

    this.follows.set(follow.id, follow);

    // Create Notification
    this.createNotification({
      recipientId: followingId,
      senderId: followerId,
      type: isPending ? "follow_request" : "follow",
      refId: follow.id,
      text: isPending ? "requested to follow you" : "started following you",
    });

    return follow;
  }

  removeFollow(followerId, followingId) {
    for (const [id, f] of this.follows.entries()) {
      if (f.followerId === followerId && f.followingId === followingId) {
        this.follows.delete(id);
        return true;
      }
    }
    return false;
  }

  getFollowers(userId) {
    const list = [];
    for (const f of this.follows.values()) {
      if (f.followingId === userId && f.status === "accepted") {
        const u = this.getUserById(f.followerId);
        if (u) list.push(this.toSafeUser(u, userId));
      }
    }
    return list;
  }

  getFollowing(userId) {
    const list = [];
    for (const f of this.follows.values()) {
      if (f.followerId === userId && f.status === "accepted") {
        const u = this.getUserById(f.followingId);
        if (u) list.push(this.toSafeUser(u, userId));
      }
    }
    return list;
  }

  getFollowersCount(userId) {
    let count = 0;
    for (const f of this.follows.values()) {
      if (f.followingId === userId && f.status === "accepted") count++;
    }
    return count;
  }

  getFollowingCount(userId) {
    let count = 0;
    for (const f of this.follows.values()) {
      if (f.followerId === userId && f.status === "accepted") count++;
    }
    return count;
  }

  getPendingFollowRequests(userId) {
    const list = [];
    for (const f of this.follows.values()) {
      if (f.followingId === userId && f.status === "pending") {
        const u = this.getUserById(f.followerId);
        if (u) {
          list.push({
            id: f.id,
            follower: this.toSafeUser(u, userId),
            createdAt: f.createdAt,
          });
        }
      }
    }
    return list;
  }

  respondToFollowRequest(requestId, targetUserId, action) {
    const follow = this.follows.get(requestId);
    if (
      !follow ||
      follow.followingId !== targetUserId ||
      follow.status !== "pending"
    ) {
      return null;
    }

    if (action === "accept") {
      follow.status = "accepted";
      this.createNotification({
        recipientId: follow.followerId,
        senderId: targetUserId,
        type: "follow_accept",
        refId: follow.id,
        text: "accepted your follow request",
      });
      return follow;
    } else if (action === "reject") {
      this.follows.delete(requestId);
      return { rejected: true };
    }
    return null;
  }

  getSuggestedUsers(currentUserId, limit = 5) {
    const followingIds = new Set();
    followingIds.add(currentUserId);

    for (const f of this.follows.values()) {
      if (f.followerId === currentUserId) {
        followingIds.add(f.followingId);
      }
    }

    const suggestions = [];
    for (const user of this.users.values()) {
      if (!followingIds.has(user.id)) {
        suggestions.push(this.toSafeUser(user, currentUserId));
        if (suggestions.length >= limit) break;
      }
    }
    return suggestions;
  }

  // ==================== POSTS ====================

  createPost(data) {
    const post = {
      id: generateId(),
      userId: data.userId,
      caption: data.caption || "",
      images: Array.isArray(data.images)
        ? data.images
        : [data.images].filter(Boolean),
      likes: new Set(),
      saves: new Set(),
      reports: new Set(),
      createdAt: new Date().toISOString(),
    };
    this.posts.set(post.id, post);
    return post;
  }

  getPostById(postId) {
    return this.posts.get(postId) || null;
  }

  deletePost(postId, userId) {
    const post = this.posts.get(postId);
    if (!post) return false;
    if (post.userId !== userId) {
      throw new Error("Unauthorized to delete this post");
    }
    // Delete comments
    for (const [cId, comment] of this.comments.entries()) {
      if (comment.postId === postId) {
        this.comments.delete(cId);
      }
    }
    this.posts.delete(postId);
    return true;
  }

  toggleLikePost(postId, userId) {
    const post = this.posts.get(postId);
    if (!post) return null;

    const hasLiked = post.likes.has(userId);
    if (hasLiked) {
      post.likes.delete(userId);
    } else {
      post.likes.add(userId);
      // Notify owner if not self
      if (post.userId !== userId) {
        this.createNotification({
          recipientId: post.userId,
          senderId: userId,
          type: "like",
          refId: postId,
          text: "liked your post",
        });
      }
    }

    return {
      liked: !hasLiked,
      likesCount: post.likes.size,
    };
  }

  toggleSavePost(postId, userId) {
    const post = this.posts.get(postId);
    if (!post) return null;

    if (!this.savedPosts.has(userId)) {
      this.savedPosts.set(userId, new Set());
    }
    const userSaves = this.savedPosts.get(userId);
    const hasSaved = userSaves.has(postId);

    if (hasSaved) {
      userSaves.delete(postId);
      post.saves.delete(userId);
    } else {
      userSaves.add(postId);
      post.saves.add(userId);
    }

    return { saved: !hasSaved };
  }

  reportPost(postId, userId) {
    const post = this.posts.get(postId);
    if (!post) return null;
    post.reports.add(userId);
    return { reported: true, reportCount: post.reports.size };
  }

  toEnrichedPost(post, viewerId = null) {
    if (!post) return null;
    const author = this.getUserById(post.userId);
    const safeAuthor = this.toSafeUser(author, viewerId);
    const commentsCount = Array.from(this.comments.values()).filter(
      (c) => c.postId === post.id,
    ).length;
    const userSaves =
      viewerId && this.savedPosts.has(viewerId)
        ? this.savedPosts.get(viewerId)
        : null;

    return {
      id: post.id,
      userId: post.userId,
      caption: post.caption,
      images: post.images,
      likesCount: post.likes.size,
      hasLiked: viewerId ? post.likes.has(viewerId) : false,
      hasSaved: userSaves ? userSaves.has(post.id) : false,
      commentsCount,
      author: safeAuthor,
      createdAt: post.createdAt,
    };
  }

  getFeedPosts(viewerId) {
    const followingIds = new Set();
    followingIds.add(viewerId);

    for (const f of this.follows.values()) {
      if (f.followerId === viewerId && f.status === "accepted") {
        followingIds.add(f.followingId);
      }
    }

    // Get posts from followed users + own posts + public posts
    const allPosts = Array.from(this.posts.values());
    const feed = allPosts
      .filter((post) => {
        const author = this.getUserById(post.userId);
        if (!author) return false;
        // Include if viewer follows them or is self
        if (followingIds.has(post.userId)) return true;
        // Include public posts
        return !author.isPrivate;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((p) => this.toEnrichedPost(p, viewerId));

    return feed;
  }

  getExplorePosts(viewerId) {
    const allPosts = Array.from(this.posts.values());
    return allPosts
      .filter((p) => {
        const author = this.getUserById(p.userId);
        return author && !author.isPrivate;
      })
      .sort(
        (a, b) => b.likes.size + b.saves.size - (a.likes.size + a.saves.size),
      )
      .map((p) => this.toEnrichedPost(p, viewerId));
  }

  getUserPosts(username, viewerId) {
    const user = this.getUserByUsername(username);
    if (!user) return null;

    if (!this.isAllowedToViewUser(viewerId, user.id)) {
      return { isRestricted: true, posts: [] };
    }

    const posts = Array.from(this.posts.values())
      .filter((p) => p.userId === user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((p) => this.toEnrichedPost(p, viewerId));

    return { isRestricted: false, posts };
  }

  getUserSavedPosts(userId) {
    const savedIds = this.savedPosts.get(userId) || new Set();
    const posts = [];
    for (const postId of savedIds) {
      const p = this.posts.get(postId);
      if (p) {
        posts.push(this.toEnrichedPost(p, userId));
      }
    }
    return posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  // ==================== COMMENTS ====================

  addComment(postId, userId, text, parentCommentId = null) {
    const post = this.posts.get(postId);
    if (!post) throw new Error("Post not found");

    const comment = {
      id: generateId(),
      postId,
      userId,
      text,
      parentCommentId, // for nested replies
      likes: new Set(),
      createdAt: new Date().toISOString(),
    };

    this.comments.set(comment.id, comment);

    // Notify post owner if not self
    if (post.userId !== userId) {
      this.createNotification({
        recipientId: post.userId,
        senderId: userId,
        type: "comment",
        refId: postId,
        text: `commented: "${text.slice(0, 30)}${text.length > 30 ? "..." : ""}"`,
      });
    }

    return this.toEnrichedComment(comment, userId);
  }

  toEnrichedComment(comment, viewerId = null) {
    const author = this.getUserById(comment.userId);
    return {
      id: comment.id,
      postId: comment.postId,
      userId: comment.userId,
      text: comment.text,
      parentCommentId: comment.parentCommentId,
      likesCount: comment.likes ? comment.likes.size : 0,
      hasLiked: viewerId && comment.likes ? comment.likes.has(viewerId) : false,
      author: this.toSafeUser(author, viewerId),
      createdAt: comment.createdAt,
    };
  }

  getCommentsForPost(postId, viewerId) {
    const post = this.posts.get(postId);
    if (!post) return [];

    const list = Array.from(this.comments.values())
      .filter((c) => c.postId === postId)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((c) => this.toEnrichedComment(c, viewerId));

    return list;
  }

  // ==================== STORIES ====================

  addStory(userId, image) {
    const story = {
      id: generateId(),
      userId,
      image,
      views: new Set(),
      createdAt: new Date().toISOString(),
    };
    this.stories.set(story.id, story);
    return story;
  }

  getActiveStories(viewerId) {
    const now = Date.now();
    const twentyFourHours = 24 * 60 * 60 * 1000;

    const followingIds = new Set();
    if (viewerId) {
      followingIds.add(viewerId);
      for (const f of this.follows.values()) {
        if (f.followerId === viewerId && f.status === "accepted") {
          followingIds.add(f.followingId);
        }
      }
    }

    // Group stories by user
    const userStoriesMap = new Map();

    for (const story of this.stories.values()) {
      const storyAge = now - new Date(story.createdAt).getTime();
      // Hide stories older than 24h
      if (storyAge > twentyFourHours) continue;

      const author = this.getUserById(story.userId);
      if (!author) continue;

      // Access control: visible if viewer follows author, or is author, or author is public
      if (!followingIds.has(story.userId) && author.isPrivate) continue;

      if (!userStoriesMap.has(story.userId)) {
        userStoriesMap.set(story.userId, {
          user: this.toSafeUser(author, viewerId),
          stories: [],
          hasUnviewed: false,
        });
      }

      const item = {
        id: story.id,
        image: story.image,
        createdAt: story.createdAt,
        viewsCount: story.views.size,
        hasViewed: viewerId ? story.views.has(viewerId) : false,
      };

      if (!item.hasViewed && story.userId !== viewerId) {
        userStoriesMap.get(story.userId).hasUnviewed = true;
      }

      userStoriesMap.get(story.userId).stories.push(item);
    }

    // Sort: current user first if they have stories, then unviewed, then viewed
    const result = Array.from(userStoriesMap.values());
    result.sort((a, b) => {
      if (a.user.id === viewerId) return -1;
      if (b.user.id === viewerId) return 1;
      if (a.hasUnviewed && !b.hasUnviewed) return -1;
      if (!a.hasUnviewed && b.hasUnviewed) return 1;
      return 0;
    });

    return result;
  }

  recordStoryView(storyId, viewerId) {
    const story = this.stories.get(storyId);
    if (!story) return false;
    story.views.add(viewerId);
    return true;
  }

  // ==================== REELS ====================

  addReel(userId, videoUrl, caption) {
    const reel = {
      id: generateId(),
      userId,
      videoUrl,
      caption: caption || "",
      likes: new Set(),
      comments: [],
      createdAt: new Date().toISOString(),
    };
    this.reels.set(reel.id, reel);
    return reel;
  }

  getReels(viewerId) {
    const list = Array.from(this.reels.values())
      .filter((r) => {
        const author = this.getUserById(r.userId);
        if (!author) return false;
        return this.isAllowedToViewUser(viewerId, r.userId);
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => {
        const author = this.getUserById(r.userId);
        return {
          id: r.id,
          videoUrl: r.videoUrl,
          caption: r.caption,
          likesCount: r.likes.size,
          hasLiked: viewerId ? r.likes.has(viewerId) : false,
          commentsCount: r.comments.length,
          comments: r.comments.slice(-10), // latest 10
          author: this.toSafeUser(author, viewerId),
          createdAt: r.createdAt,
        };
      });

    return list;
  }

  toggleLikeReel(reelId, userId) {
    const reel = this.reels.get(reelId);
    if (!reel) return null;

    const hasLiked = reel.likes.has(userId);
    if (hasLiked) {
      reel.likes.delete(userId);
    } else {
      reel.likes.add(userId);
      if (reel.userId !== userId) {
        this.createNotification({
          recipientId: reel.userId,
          senderId: userId,
          type: "reel_like",
          refId: reelId,
          text: "liked your reel",
        });
      }
    }

    return {
      liked: !hasLiked,
      likesCount: reel.likes.size,
    };
  }

  addReelComment(reelId, userId, text) {
    const reel = this.reels.get(reelId);
    if (!reel) return null;

    const author = this.getUserById(userId);
    const comment = {
      id: generateId(),
      userId,
      text,
      author: this.toSafeUser(author, userId),
      createdAt: new Date().toISOString(),
    };

    reel.comments.push(comment);

    if (reel.userId !== userId) {
      this.createNotification({
        recipientId: reel.userId,
        senderId: userId,
        type: "reel_comment",
        refId: reelId,
        text: `commented on your reel: "${text.slice(0, 30)}"`,
      });
    }

    return comment;
  }

  // ==================== NOTIFICATIONS ====================

  createNotification(data) {
    // Avoid self-notification
    if (data.recipientId === data.senderId) return null;

    const notification = {
      id: generateId(),
      recipientId: data.recipientId,
      senderId: data.senderId,
      type: data.type, // 'follow' | 'follow_request' | 'follow_accept' | 'like' | 'comment' | 'message'
      refId: data.refId || null,
      text: data.text || "",
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    this.notifications.set(notification.id, notification);

    // If WebSocket server is attached, trigger real-time notification push
    if (this.onNotificationCreated) {
      this.onNotificationCreated(notification);
    }

    return notification;
  }

  getNotifications(userId) {
    const list = [];
    for (const notif of this.notifications.values()) {
      if (notif.recipientId === userId) {
        const sender = this.getUserById(notif.senderId);
        list.push({
          ...notif,
          sender: this.toSafeUser(sender, userId),
        });
      }
    }
    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  markNotificationRead(notificationId, userId) {
    const notif = this.notifications.get(notificationId);
    if (notif && notif.recipientId === userId) {
      notif.isRead = true;
      return true;
    }
    return false;
  }

  markAllNotificationsRead(userId) {
    let updated = 0;
    for (const notif of this.notifications.values()) {
      if (notif.recipientId === userId && !notif.isRead) {
        notif.isRead = true;
        updated++;
      }
    }
    return updated;
  }

  // ==================== MESSAGING & CONVERSATIONS ====================

  getOrCreateConversation(userAId, userBId) {
    if (userAId === userBId) {
      throw new Error("Cannot start conversation with yourself");
    }

    for (const conv of this.conversations.values()) {
      if (
        (conv.participants[0] === userAId &&
          conv.participants[1] === userBId) ||
        (conv.participants[0] === userBId && conv.participants[1] === userAId)
      ) {
        return conv;
      }
    }

    const conversation = {
      id: generateId(),
      participants: [userAId, userBId],
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    this.conversations.set(conversation.id, conversation);
    return conversation;
  }

  getConversations(userId) {
    const list = [];

    // Normalize the logged-in user's ID
    const currentUserId = String(userId);

    for (const conv of this.conversations.values()) {
      // Validate participants
      if (!Array.isArray(conv.participants) || conv.participants.length !== 2) {
        continue;
      }

      // Normalize participant IDs
      const participantIds = conv.participants.map((id) => String(id));

      // Skip conversations that don't belong to the logged-in user
      if (!participantIds.includes(currentUserId)) {
        continue;
      }

      // Find the other participant
      const otherUserId = participantIds.find((id) => id !== currentUserId);

      if (!otherUserId) continue;

      // Retrieve the correct user
      const otherUser = this.getUserById(otherUserId);

      if (!otherUser) {
        console.error("Conversation user not found:", {
          conversationId: conv.id,
          currentUserId,
          otherUserId,
          participants: participantIds,
        });
        continue;
      }

      // Find the latest message and unread count
      let lastMessage = null;
      let unreadCount = 0;

      for (const msg of this.messages.values()) {
        if (String(msg.conversationId) !== String(conv.id)) {
          continue;
        }

        if (
          !lastMessage ||
          new Date(msg.createdAt) > new Date(lastMessage.createdAt)
        ) {
          lastMessage = msg;
        }

        if (String(msg.receiverId) === currentUserId && !msg.isRead) {
          unreadCount++;
        }
      }

      // Prepare the conversation response
      list.push({
        id: conv.id,

        otherUser: this.toSafeUser(otherUser, currentUserId),

        lastMessage: lastMessage
          ? {
              text: lastMessage.text,
              senderId: lastMessage.senderId,
              createdAt: lastMessage.createdAt,
              isRead: lastMessage.isRead,
            }
          : null,

        unreadCount,
        updatedAt: conv.updatedAt,
      });
    }

    // Sort newest conversations first
    return list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  addMessage(conversationId, senderId, text) {
    const conv = this.conversations.get(conversationId);
    if (!conv || !conv.participants.includes(senderId)) {
      throw new Error("Conversation not found or unauthorized");
    }

    const receiverId = conv.participants.find((p) => p !== senderId);

    const message = {
      id: generateId(),
      conversationId,
      senderId,
      receiverId,
      text,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    this.messages.set(message.id, message);
    conv.updatedAt = message.createdAt;

    // Trigger real-time callback
    if (this.onMessageCreated) {
      this.onMessageCreated(message);
    }

    return message;
  }

  getMessages(conversationId, userId) {
    const conv = this.conversations.get(conversationId);
    if (!conv || !conv.participants.includes(userId)) {
      throw new Error("Conversation not found or unauthorized");
    }

    const msgs = [];
    for (const msg of this.messages.values()) {
      if (msg.conversationId === conversationId) {
        // Mark as read if user is the receiver
        if (msg.receiverId === userId) {
          msg.isRead = true;
        }
        msgs.push(msg);
      }
    }

    return msgs.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }

  // ==================== SEARCH ====================

  search(query, viewerId) {
    if (!query) return { users: [], posts: [], hashtags: [] };

    const q = query.trim().toLowerCase();
    const cleanTag = q.startsWith("#") ? q.slice(1) : q;

    // Search users
    const matchedUsers = [];
    for (const user of this.users.values()) {
      if (
        user.username.toLowerCase().includes(q) ||
        user.name.toLowerCase().includes(q)
      ) {
        matchedUsers.push(this.toSafeUser(user, viewerId));
      }
    }

    // Search posts & calculate hashtags
    const matchedPosts = [];
    const hashtagMap = new Map();

    for (const post of this.posts.values()) {
      const author = this.getUserById(post.userId);
      if (!author) continue;

      // Extract hashtags from caption
      const tags = (post.caption.match(/#([a-zA-Z0-9_]+)/g) || []).map((t) =>
        t.slice(1).toLowerCase(),
      );
      for (const tag of tags) {
        hashtagMap.set(tag, (hashtagMap.get(tag) || 0) + 1);
      }

      // Check access permission
      if (!this.isAllowedToViewUser(viewerId, post.userId)) continue;

      if (post.caption.toLowerCase().includes(q)) {
        matchedPosts.push(this.toEnrichedPost(post, viewerId));
      }
    }

    const trendingHashtags = Array.from(hashtagMap.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      users: matchedUsers.slice(0, 15),
      posts: matchedPosts.slice(0, 20),
      hashtags: trendingHashtags,
    };
  }
}

// Export singleton instance
const dataStore = new DataStore();
module.exports = dataStore;
