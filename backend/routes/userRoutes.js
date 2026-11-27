const User = require("../models/User");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const dataStore = require("../dataStore");
const { parseJsonBody, sendJson, sendError } = require("../utils/bodyParser");
const { requireAuth, optionalAuth } = require("../middleware/auth");

function registerUserRoutes(router) {
  // ==========================================
  // GET /api/users/search?q=
  // Search users
  // ==========================================
  router.get("/api/users/search", async (req, res) => {
    optionalAuth(req);

    const query = (req.query.q || "").trim();

    try {
      const results = dataStore.search(query, req.user ? req.user.id : null);

      return sendJson(res, 200, {
        success: true,
        query,
        ...results,
      });
    } catch (error) {
      console.error("User search error:", error);
      return sendError(res, 500, "Failed to search users");
    }
  });

  // ==========================================
  // GET /api/users/suggested
  // Get suggested users
  // ==========================================
  router.get("/api/users/suggested", async (req, res) => {
    optionalAuth(req);

    const userId = req.user ? req.user.id : null;
    const limit = parseInt(req.query.limit, 10) || 5;

    try {
      const suggestions = dataStore.getSuggestedUsers(userId, limit);

      return sendJson(res, 200, {
        success: true,
        users: suggestions,
      });
    } catch (error) {
      console.error("Suggested users error:", error);
      return sendError(res, 500, "Failed to load suggested users");
    }
  });

  // ==========================================
  // GET /api/users/:username/posts
  // Get profile posts from MongoDB
  // ==========================================
  router.get("/api/users/:username/posts", async (req, res) => {
    optionalAuth(req);

    const viewerId = req.user ? req.user.id.toString() : null;

    try {
      const username = decodeURIComponent(req.params.username);

      const profileUser = await User.findOne({
        username: {
          $regex: `^${username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
      });

      if (!profileUser) {
        return sendError(res, 404, "User not found");
      }

      const profileUserId = profileUser._id.toString();

      const isSelf = viewerId === profileUserId;

      const isFollowing = viewerId
        ? profileUser.followers.some((id) => id.toString() === viewerId)
        : false;

      const isAllowed = !profileUser.isPrivate || isSelf || isFollowing;

      if (!isAllowed) {
        return sendJson(res, 200, {
          success: true,
          isRestricted: true,
          posts: [],
        });
      }

      const mongoPosts = await Post.find({
        userId: profileUser._id,
      }).sort({ createdAt: -1 });

      let savedPostIds = [];

      if (viewerId) {
        const viewer = await User.findById(viewerId).select("savedPosts");

        if (viewer) {
          savedPostIds = viewer.savedPosts.map((id) => id.toString());
        }
      }

      const safeAuthor = dataStore.toSafeUser(
        {
          ...profileUser.toObject(),
          id: profileUserId,
        },
        viewerId,
      );

      const formattedPosts = await Promise.all(
        mongoPosts.map(async (post) => {
          const likes = post.likes || [];

          const commentsCount = await Comment.countDocuments({
            post: post._id,
          });

          return {
            id: post._id.toString(),
            userId: profileUserId,
            caption: post.caption,
            images: post.images || [],
            likesCount: likes.length,

            hasLiked: viewerId
              ? likes.some((id) => id.toString() === viewerId)
              : false,

            hasSaved: savedPostIds.includes(post._id.toString()),

            commentsCount,
            createdAt: post.createdAt,
            author: safeAuthor,
          };
        }),
      );

      return sendJson(res, 200, {
        success: true,
        isRestricted: false,
        posts: formattedPosts,
      });
    } catch (error) {
      console.error("Get profile posts error:", error);
      return sendError(res, 500, "Failed to load profile posts");
    }
  });

  // ==========================================
  // GET /api/users/:username
  // Get user profile from MongoDB
  // ==========================================
  router.get("/api/users/:username", async (req, res) => {
    optionalAuth(req);

    const username = decodeURIComponent(req.params.username);
    const viewerId = req.user ? req.user.id.toString() : null;

    try {
      const escapedUsername = username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      const user = await User.findOne({
        username: {
          $regex: `^${escapedUsername}$`,
          $options: "i",
        },
      });

      if (!user) {
        return sendError(res, 404, "User not found");
      }

      const userId = user._id.toString();

      const isSelf = viewerId === userId;

      const isFollowing = viewerId
        ? user.followers.some((id) => id.toString() === viewerId)
        : false;

      const isAllowed = !user.isPrivate || isSelf || isFollowing;

      const safeUser = {
        id: userId,
        username: user.username,
        name: user.name,
        age: user.age,
        gender: user.gender,
        bio: user.bio,
        avatar: user.avatar,
        isPrivate: user.isPrivate,

        followersCount: user.followers.length,
        followingCount: user.following.length,

        isFollowing,

        isFollowedBy: viewerId
          ? user.following.some((id) => id.toString() === viewerId)
          : false,
      };

      return sendJson(res, 200, {
        success: true,
        user: safeUser,
        isAllowed,
        isSelf,
      });
    } catch (error) {
      console.error("Get user profile error:", error);
      return sendError(res, 500, "Failed to load user profile");
    }
  });

  // ==========================================
  // PATCH /api/users/me
  // Update profile
  // ==========================================
  router.patch("/api/users/me", async (req, res) => {
    if (!requireAuth(req, res)) return;

    const body = await parseJsonBody(req);

    const { name, bio, avatar, username, isPrivate } = body;

    const updates = {};

    if (name !== undefined) updates.name = name.trim();
    if (bio !== undefined) updates.bio = bio.trim();
    if (avatar !== undefined) updates.avatar = avatar;

    if (isPrivate !== undefined) {
      updates.isPrivate = Boolean(isPrivate);
    }

    if (
      username !== undefined &&
      username.trim().toLowerCase() !== req.user.username.toLowerCase()
    ) {
      const cleanUsername = username.trim().toLowerCase();

      const existing = dataStore.getUserByUsername(cleanUsername);

      if (existing && existing.id !== req.user.id) {
        return sendError(res, 409, "Username is already taken");
      }

      updates.username = cleanUsername;
    }

    const updatedUser = dataStore.updateUser(req.user.id, updates);

    return sendJson(res, 200, {
      success: true,
      message: "Profile updated successfully",
      user: dataStore.toSafeUser(updatedUser, req.user.id),
    });
  });

  // ==========================================
  // PATCH /api/users/me/privacy
  // Update account privacy
  // ==========================================
  router.patch("/api/users/me/privacy", async (req, res) => {
    if (!requireAuth(req, res)) return;

    const body = await parseJsonBody(req);
    const isPrivate = Boolean(body.isPrivate);

    const updated = dataStore.updateUser(req.user.id, { isPrivate });

    return sendJson(res, 200, {
      success: true,
      message: `Account privacy set to ${isPrivate ? "Private" : "Public"}`,
      isPrivate: updated.isPrivate,
    });
  });
}

module.exports = { registerUserRoutes };
