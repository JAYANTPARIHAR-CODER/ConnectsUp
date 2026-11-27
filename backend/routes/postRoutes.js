const User = require("../models/User");
const Post = require("../models/Post");
const Comment = require("../models/Comment");

// GET /api/users/:username/posts - Profile Posts from MongoDB
router.get("/api/users/:username/posts", async (req, res) => {
  optionalAuth(req);

  const username = decodeURIComponent(req.params.username);
  const viewerId = req.user ? req.user.id.toString() : null;

  try {
    // 1. Find profile user directly in MongoDB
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

    // 2. Check account privacy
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

    // 3. Get profile posts from MongoDB
    const mongoPosts = await Post.find({
      userId: profileUser._id,
    }).sort({ createdAt: -1 });

    // 4. Get saved post IDs of logged-in user
    let savedPostIds = [];

    if (viewerId) {
      const viewer = await User.findById(viewerId).select("savedPosts");

      if (viewer) {
        savedPostIds = viewer.savedPosts.map((id) => id.toString());
      }
    }

    // 5. Format posts for frontend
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

          author: {
            id: profileUserId,
            username: profileUser.username,
            name: profileUser.name,
            avatar: profileUser.avatar,
            isPrivate: profileUser.isPrivate,
          },

          createdAt: post.createdAt,
        };
      }),
    );

    // 6. Return response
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
