/**
 * ConnectUp — Plain Node.js Backend Server (MongoDB-backed)
 */

require("dotenv").config();
const Post = require("./models/Post");
const Comment = require("./models/Comment");
const Notification = require("./models/Notification");
const FollowRequest = require("./models/FollowRequest");
const Story = require("./models/Story");
const Conversation = require("./models/Conversation");
const Message = require("./models/Message");
const connectDB = require("./config/db");
const jwt = require("jsonwebtoken");
const User = require("./models/User");
const { setupMongoWebSocket } = require("./sockets/mongoWsServer");

const http = require("http");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { rankCandidates } = require("./utils/recommendations");

// In-memory data is now ONLY used for reels.
// Users, posts, comments, saved posts, notifications, follow requests,
// stories, conversations, and messages are MongoDB-backed.
const { reels } = require("./data");
const { registerFollowRequestRoutes } = require("./routes/followRequestRoutes");

const PORT = Number(process.env.PORT) || 3000;
const STORY_ARCHIVE_INTERVAL_MS = 60 * 1000;
const UPLOADS_DIR = path.join(__dirname, "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// ============================================================================
// HELPERS
// ============================================================================

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        resolve({});
      }
    });
  });
}

function mapMongoUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    name: user.name,
    age: user.age ?? null,
    gender: user.gender || "unspecified",
    bio: user.bio || "",
    avatar: user.avatar || "",
    isPrivate: Boolean(user.isPrivate),
    followers: (user.followers || []).map((id) => id.toString()),
    following: (user.following || []).map((id) => id.toString()),
    savedPosts: (user.savedPosts || []).map((id) => id.toString()),
  };
}

async function archiveExpiredStories(now = new Date(), userId = null) {
  const filter = {
    expiresAt: { $lte: now },
    archivedAt: null,
  };
  if (userId) filter.userId = userId;

  return Story.updateMany(filter, { $set: { archivedAt: now } });
}

async function archiveExpiredStoriesSafely() {
  try {
    const result = await archiveExpiredStories();
    if (result.modifiedCount > 0) {
      console.log(`Archived ${result.modifiedCount} expired Story(ies)`);
    }
  } catch (error) {
    console.error("Scheduled Story archive error:", error);
  }
}

/**
 * Returns the authenticated user as a Mongo document, or null.
 * Async because it queries MongoDB.
 */
async function getAuthUser(req) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) return null;

    const token = authHeader.slice(7).trim();
    if (!token) return null;

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const mongoUser = await User.findById(decoded.userId);
    return mongoUser || null;
  } catch (error) {
    return null;
  }
}

/**
 * Async safe-user projection backed by MongoDB.
 */
async function toSafeUser(user, viewerId = null) {
  if (!user) return null;

  const userId = user._id ? user._id.toString() : user.id?.toString();
  if (!userId) return null;

  const viewerIdStr = viewerId ? viewerId.toString() : null;

  const followers = (user.followers || []).map((id) => id.toString());
  const following = (user.following || []).map((id) => id.toString());

  const isFollowing = viewerIdStr ? followers.includes(viewerIdStr) : false;
  const isFollowedBy = viewerIdStr ? following.includes(viewerIdStr) : false;

  // Persistent follow requests
  const isPending = viewerIdStr
    ? Boolean(
        await FollowRequest.exists({
          followerId: viewerIdStr,
          targetUserId: userId,
        }),
      )
    : false;

  const postsCount = await Post.countDocuments({
    userId,
    isArchived: { $ne: true },
  });

  return {
    id: userId,
    username: user.username,
    name: user.name,
    age: user.age ?? null,
    gender: user.gender || "unspecified",
    bio: user.bio || "",
    avatar: user.avatar || "",
    isPrivate: Boolean(user.isPrivate),
    followersCount: followers.length,
    followingCount: following.length,
    postsCount,
    isFollowing,
    isFollowedBy,
    isMutual: isFollowing && isFollowedBy,
    followStatus:
      viewerIdStr === userId
        ? "self"
        : isFollowing
          ? "following"
          : isPending
            ? "pending"
            : "none",
  };
}

/**
 * Async post enrichment backed by MongoDB.
 */
async function enrichPost(post, viewerId = null) {
  const postId = post._id ? post._id.toString() : post.id?.toString();

  const userId = post.userId?._id
    ? post.userId._id.toString()
    : post.userId.toString();

  const viewerIdStr = viewerId ? viewerId.toString() : null;

  const [author, viewer, commentsCount] = await Promise.all([
    post.userId && post.userId.username
      ? post.userId // already populated
      : User.findById(userId),
    viewerIdStr ? User.findById(viewerIdStr) : null,
    Comment.countDocuments({ post: postId }),
  ]);

  const likes = (post.likes || []).map((id) =>
    id?._id ? id._id.toString() : id.toString(),
  );

  const safeAuthor = await toSafeUser(author, viewerIdStr);

  const hasSaved = viewer
    ? (viewer.savedPosts || []).some((id) => id.toString() === postId)
    : false;

  return {
    id: postId,
    userId,
    caption: post.caption || "",
    images: post.images || [],
    isPinned: Boolean(post.isPinned),
    isArchived: Boolean(post.isArchived),
    likesCount: likes.length,
    hasLiked: viewerIdStr ? likes.includes(viewerIdStr) : false,
    hasSaved,
    commentsCount,
    author: safeAuthor,
    createdAt: post.createdAt,
  };
}

// ============================================================================
// MAIN HTTP SERVER
// ============================================================================

const server = http.createServer(async (req, res) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    });
    return res.end();
  }

  const parsedUrl = new URL(
    req.url,
    `http://${req.headers.host || "localhost:3000"}`,
  );
  const pathname = parsedUrl.pathname;
  const method = req.method;
  const query = Object.fromEntries(parsedUrl.searchParams.entries());

  // Serve uploaded files
  if (method === "GET" && pathname.startsWith("/uploads/")) {
    const fileName = path.basename(pathname);
    const filePath = path.join(UPLOADS_DIR, fileName);

    if (fs.existsSync(filePath)) {
      const ext = path.extname(filePath).toLowerCase();
      let contentType = "image/jpeg";
      if (ext === ".png") contentType = "image/png";
      else if (ext === ".webp") contentType = "image/webp";
      else if (ext === ".gif") contentType = "image/gif";
      else if (ext === ".mp4") contentType = "video/mp4";

      res.writeHead(200, {
        "Content-Type": contentType,
        "Access-Control-Allow-Origin": "*",
      });
      return fs.createReadStream(filePath).pipe(res);
    }
    return sendJson(res, 404, { error: "File not found" });
  }

  // Health check (MongoDB counts)
  if (method === "GET" && pathname === "/api/health") {
    const [usersCount, postsCount, storiesCount] = await Promise.all([
      User.countDocuments(),
      Post.countDocuments(),
      Story.countDocuments({ expiresAt: { $gt: new Date() } }),
    ]);
    return sendJson(res, 200, {
      status: "ok",
      message: "ConnectUp Backend is running smoothly",
      usersCount,
      postsCount,
      storiesCount,
      reelsCount: reels.length,
    });
  }

  // --------------------------------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------------------------------

  if (method === "POST" && pathname === "/api/auth/signup") {
    try {
      const body = await parseBody(req);
      const {
        username,
        email,
        password,
        name,
        bio,
        isPrivate,
        age,
        gender,
        avatar,
      } = body;

      if (!username || !email || !password || !name) {
        return sendJson(res, 400, {
          success: false,
          error: "Username, name, email and password are required",
        });
      }

      const cleanUsername = String(username).trim().toLowerCase();
      const cleanEmail = String(email).trim().toLowerCase();

      if (password.length < 6) {
        return sendJson(res, 400, {
          success: false,
          error: "Password must be at least 6 characters long",
        });
      }

      const existing = await User.findOne({
        $or: [{ username: cleanUsername }, { email: cleanEmail }],
      });
      if (existing) {
        return sendJson(res, 409, {
          success: false,
          error:
            existing.username === cleanUsername
              ? "Username is already taken"
              : "Email is already registered",
        });
      }

      let userAvatar = avatar;
      if (!userAvatar) {
        if (gender === "female") {
          userAvatar =
            "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80";
        } else if (gender === "male") {
          userAvatar = "/avatars/user-avatar-custom.png";
        } else {
          userAvatar =
            "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80";
        }
      }

      const mongoUser = await User.create({
        username: cleanUsername,
        email: cleanEmail,
        password,
        name: String(name).trim(),
        bio: bio || "",
        age: age === "" || age == null ? null : Number(age),
        gender: gender || "unspecified",
        avatar: userAvatar,
        isPrivate: Boolean(isPrivate),
      });

      const token = jwt.sign(
        { userId: mongoUser._id.toString() },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      );

      return sendJson(res, 201, {
        success: true,
        message: "Registered successfully",
        token,
        user: await toSafeUser(mongoUser, mongoUser._id.toString()),
      });
    } catch (error) {
      console.error("Signup error:", error);
      if (error.code === 11000) {
        return sendJson(res, 409, {
          success: false,
          error: "Username or email is already registered",
        });
      }
      if (error.name === "ValidationError") {
        return sendJson(res, 400, { success: false, error: error.message });
      }
      return sendJson(res, 500, {
        success: false,
        error: "Unable to create account",
      });
    }
  }

  if (method === "POST" && pathname === "/api/auth/login") {
    try {
      const body = await parseBody(req);
      const { identifier, username, email, password } = body;
      const loginTarget = String(identifier || username || email || "")
        .trim()
        .toLowerCase();

      if (!loginTarget || !password) {
        return sendJson(res, 400, {
          success: false,
          error: "Username/email and password are required",
        });
      }

      const mongoUser = await User.findOne({
        $or: [{ username: loginTarget }, { email: loginTarget }],
      }).select("+password");

      if (!mongoUser || !(await mongoUser.comparePassword(password))) {
        return sendJson(res, 401, {
          success: false,
          error: "Invalid username or password",
        });
      }

      const token = jwt.sign(
        { userId: mongoUser._id.toString() },
        process.env.JWT_SECRET,
        { expiresIn: "7d" },
      );

      return sendJson(res, 200, {
        success: true,
        message: "Login successful",
        token,
        user: await toSafeUser(mongoUser, mongoUser._id.toString()),
      });
    } catch (error) {
      console.error("Login error:", error);
      return sendJson(res, 500, { success: false, error: "Unable to log in" });
    }
  }

  if (method === "GET" && pathname === "/api/auth/me") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, {
        success: false,
        error: "Not authenticated or token expired",
      });
    }

    const [unreadNotifications, unreadMessages] = await Promise.all([
      Notification.countDocuments({
        recipientId: currentUser._id,
        isRead: false,
      }),
      Message.countDocuments({
        receiverId: currentUser._id,
        isRead: false,
      }),
    ]);

    return sendJson(res, 200, {
      success: true,
      user: await toSafeUser(currentUser, currentUser._id.toString()),
      counts: { unreadNotifications, unreadMessages },
    });
  }

  if (method === "POST" && pathname === "/api/auth/logout") {
    return sendJson(res, 200, {
      success: true,
      message: "Logged out. Remove the token on the client.",
    });
  }

  // --------------------------------------------------------------------------
  // FEED & POSTS
  // --------------------------------------------------------------------------

  // GET /api/posts — Home feed
  if (method === "GET" && pathname === "/api/posts") {
    try {
      const currentUser = await getAuthUser(req);
      const viewerId = currentUser ? currentUser._id.toString() : null;

      const mongoPosts = await Post.find({ isArchived: { $ne: true } })
        .sort({ createdAt: -1 })
        .populate("userId");

      const followingIds = currentUser
        ? new Set((currentUser.following || []).map((id) => id.toString()))
        : new Set();

      const visible = mongoPosts.filter((post) => {
        const author = post.userId;
        if (!author) return false;
        const authorId = author._id.toString();

        if (
          currentUser &&
          (followingIds.has(authorId) || authorId === viewerId)
        ) {
          return true;
        }
        return !author.isPrivate;
      });

      const feed = await Promise.all(
        visible.map((post) => enrichPost(post, viewerId)),
      );

      return sendJson(res, 200, { success: true, posts: feed });
    } catch (error) {
      console.error("Get home feed error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to load posts",
      });
    }
  }

  // GET /api/posts/explore
  if (method === "GET" && pathname === "/api/posts/explore") {
    try {
      const currentUser = await getAuthUser(req);
      const viewerId = currentUser ? currentUser._id.toString() : null;

      const mongoPosts = await Post.find({ isArchived: { $ne: true } }).populate("userId");

      const visible = mongoPosts
        .filter((post) => post.userId && !post.userId.isPrivate)
        .sort((a, b) => (b.likes || []).length - (a.likes || []).length);

      const explorePosts = await Promise.all(
        visible.map((post) => enrichPost(post, viewerId)),
      );

      return sendJson(res, 200, { success: true, posts: explorePosts });
    } catch (error) {
      console.error("Explore feed error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to load explore feed",
      });
    }
  }

  // POST /api/posts — create post
  if (method === "POST" && pathname === "/api/posts") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    try {
      const body = await parseBody(req);
      const { caption, images } = body;

      const postImages = Array.isArray(images)
        ? images
        : [images].filter(Boolean);

      const newPost = await Post.create({
        userId: currentUser._id,
        caption: caption || "",
        images: postImages,
        likes: [],
      });

      return sendJson(res, 201, {
        success: true,
        message: "Post created successfully",
        post: await enrichPost(newPost, currentUser._id.toString()),
      });
    } catch (error) {
      console.error("Create post error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to create post",
      });
    }
  }

  // POST /api/posts/:id/save — Save (MongoDB only)
  const savePostMatch = pathname.match(/^\/api\/posts\/([^/]+)\/save$/);
  if (method === "POST" && savePostMatch) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const postId = savePostMatch[1];
    if (!/^[a-fA-F0-9]{24}$/.test(postId)) {
      return sendJson(res, 400, { error: "Invalid post ID" });
    }

    try {
      const post = await Post.findById(postId);
      if (!post || post.isArchived) {
        return sendJson(res, 404, { error: "Post not found" });
      }

      const author = await User.findById(post.userId).select(
        "isPrivate followers",
      );
      if (!author) return sendJson(res, 404, { error: "Post not found" });

      const isOwner = author._id.toString() === currentUser._id.toString();
      const isFollowing = (author.followers || []).some(
        (id) => id.toString() === currentUser._id.toString(),
      );
      if (author.isPrivate && !isOwner && !isFollowing) {
        return sendJson(res, 404, { error: "Post not found" });
      }

      const update = await User.updateOne(
        { _id: currentUser._id },
        { $addToSet: { savedPosts: post._id } },
      );
      if (update.matchedCount === 0) {
        return sendJson(res, 401, { error: "Authentication required" });
      }

      return sendJson(res, 200, {
        success: true,
        saved: true,
        isSaved: true,
      });
    } catch (error) {
      console.error("Save post error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to save post",
      });
    }
  }

  // DELETE /api/posts/:id/save — Unsave (MongoDB only)
  if (method === "DELETE" && savePostMatch) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const postId = savePostMatch[1];
    if (!/^[a-fA-F0-9]{24}$/.test(postId)) {
      return sendJson(res, 400, { error: "Invalid post ID" });
    }

    try {
      const update = await User.updateOne(
        { _id: currentUser._id },
        { $pull: { savedPosts: new mongoose.Types.ObjectId(postId) } },
      );
      if (update.matchedCount === 0) {
        return sendJson(res, 401, { error: "Authentication required" });
      }

      return sendJson(res, 200, {
        success: true,
        saved: false,
        isSaved: false,
      });
    } catch (error) {
      console.error("Unsave post error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to unsave post",
      });
    }
  }

  // GET /api/users/me/saved-posts — Saved posts for the authenticated user
  if (method === "GET" && pathname === "/api/users/me/saved-posts") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    try {
      const savedPostIds = (currentUser.savedPosts || [])
        .map((id) => id.toString())
        .filter((id) => /^[a-fA-F0-9]{24}$/.test(id))
        .reverse();

      const savedPostDocs = savedPostIds.length
        ? await Post.find({
            _id: { $in: savedPostIds },
            isArchived: { $ne: true },
          }).populate("userId", "username name avatar isPrivate followers following")
        : [];
      const orderedPosts = savedPostIds
        .map((id) =>
          savedPostDocs.find((post) => post._id.toString() === id),
        )
        .filter(Boolean);
      const visiblePosts = orderedPosts.filter((post) => {
        const author = post.userId;
        if (!author) return false;
        if (!author.isPrivate) return true;
        if (author._id.toString() === currentUser._id.toString()) return true;
        return (author.followers || []).some(
          (id) => id.toString() === currentUser._id.toString(),
        );
      });
      const posts = await Promise.all(
        visiblePosts.map(async (post) => ({
          ...(await enrichPost(post, currentUser._id.toString())),
          isSaved: true,
        })),
      );

      return sendJson(res, 200, {
        success: true,
        posts,
        total: posts.length,
      });
    } catch (error) {
      console.error("Get saved posts error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to load saved posts",
      });
    }
  }

  // GET /api/users/:username — profile
  const userProfileMatch = pathname.match(
    /^\/api\/users\/(?!search$|suggested$|me$)([^/]+)$/,
  );

  if (method === "GET" && userProfileMatch) {
    try {
      const username = decodeURIComponent(userProfileMatch[1]);
      const currentUser = await getAuthUser(req);

      const user = await User.findOne({
        username: { $regex: `^${username}$`, $options: "i" },
      });

      if (!user) {
        return sendJson(res, 404, {
          success: false,
          error: "User not found",
        });
      }

      const viewerId = currentUser ? currentUser._id.toString() : null;
      const isOwner = viewerId === user._id.toString();
      const isFollowing = currentUser
        ? (user.followers || []).some((id) => id.toString() === viewerId)
        : false;

      if (user.isPrivate && !isOwner && !isFollowing) {
        return sendJson(res, 200, {
          success: true,
          isRestricted: true,
          user: await toSafeUser(user, viewerId),
          posts: [],
        });
      }

      const mongoPosts = await Post.find({
        userId: user._id,
        isArchived: { $ne: true },
      }).sort({ isPinned: -1, createdAt: -1 });

      const formattedPosts = await Promise.all(
        mongoPosts.map((post) => enrichPost(post, viewerId)),
      );

      return sendJson(res, 200, {
        success: true,
        isRestricted: false,
        user: await toSafeUser(user, viewerId),
        posts: formattedPosts,
      });
    } catch (error) {
      console.error("Get user profile error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to load user profile",
      });
    }
  }

  // POST /api/posts/:id/like
  const likeRouteMatch = pathname.match(/^\/api\/posts\/([^/]+)\/like$/);

  if (method === "POST" && likeRouteMatch) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const postId = likeRouteMatch[1];
    const viewerId = currentUser._id.toString();

    try {
      const existingPost = await Post.findById(postId);
      if (!existingPost) {
        return sendJson(res, 404, { error: "Post not found" });
      }

      const alreadyLiked = (existingPost.likes || []).some(
        (id) => id.toString() === viewerId,
      );

      const updatedPost = alreadyLiked
        ? existingPost
        : await Post.findByIdAndUpdate(
            postId,
            { $addToSet: { likes: currentUser._id } },
            { new: true },
          );

      if (!updatedPost) {
        return sendJson(res, 404, { error: "Post not found" });
      }

      if (!alreadyLiked && existingPost.userId.toString() !== viewerId) {
        try {
          await Notification.create({
            recipientId: existingPost.userId,
            senderId: currentUser._id,
            type: "like",
            refId: postId,
            text: "liked your post",
          });
        } catch (notifErr) {
          console.error("Notification create error:", notifErr);
        }
      }

      return sendJson(res, 200, {
        success: true,
        liked: true,
        likesCount: updatedPost.likes.length,
      });
    } catch (error) {
      console.error("Like post error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to like post",
      });
    }
  }

  // DELETE /api/posts/:id/like
  if (method === "DELETE" && likeRouteMatch) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const postId = likeRouteMatch[1];

    try {
      const post = await Post.findByIdAndUpdate(
        postId,
        { $pull: { likes: currentUser._id } },
        { new: true },
      );

      if (!post) return sendJson(res, 404, { error: "Post not found" });

      return sendJson(res, 200, {
        success: true,
        liked: false,
        likesCount: post.likes.length,
      });
    } catch (error) {
      console.error("Unlike post error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to unlike post",
      });
    }
  }

  // GET /api/posts/:id/comments
  const getCommentsMatch = pathname.match(/^\/api\/posts\/([^/]+)\/comments$/);

  if (method === "GET" && getCommentsMatch) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const postId = getCommentsMatch[1];

    try {
      const post = await Post.findById(postId);
      if (!post) return sendJson(res, 404, { error: "Post not found" });

      const dbComments = await Comment.find({ post: postId })
        .populate("author", "username name avatar")
        .sort({ createdAt: 1 });

      const formatted = dbComments.map((comment) => ({
        id: comment._id.toString(),
        postId: comment.post.toString(),
        userId: comment.author?._id?.toString(),
        text: comment.text,
        parentCommentId: comment.parentComment
          ? comment.parentComment.toString()
          : null,
        likes: (comment.likes || []).map((id) => id.toString()),
        createdAt: comment.createdAt,
        author: comment.author
          ? {
              id: comment.author._id.toString(),
              username: comment.author.username,
              name: comment.author.name,
              avatar: comment.author.avatar,
            }
          : null,
      }));

      return sendJson(res, 200, { success: true, comments: formatted });
    } catch (error) {
      console.error("Get comments error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to fetch comments",
      });
    }
  }

  // POST /api/posts/:id/comments
  if (method === "POST" && getCommentsMatch) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const postId = getCommentsMatch[1];
    const body = await parseBody(req);

    if (!body.text || !body.text.trim()) {
      return sendJson(res, 400, {
        error: "Comment text cannot be empty",
      });
    }

    if (body.text.trim().length > 1000) {
      return sendJson(res, 400, {
        error: "Comment cannot exceed 1000 characters",
      });
    }

    try {
      const post = await Post.findById(postId);
      if (!post) return sendJson(res, 404, { error: "Post not found" });

      const newComment = await Comment.create({
        post: post._id,
        author: currentUser._id,
        text: body.text.trim(),
        parentComment: body.parentCommentId || null,
      });

      const postAuthorId = post.userId.toString();
      const viewerId = currentUser._id.toString();

      if (postAuthorId !== viewerId) {
        try {
          await Notification.create({
            recipientId: post.userId,
            senderId: currentUser._id,
            type: "comment",
            refId: postId,
            text: `commented: "${body.text.trim().slice(0, 30)}"`,
          });
        } catch (notifErr) {
          console.error("Notification create error:", notifErr);
        }
      }

      return sendJson(res, 201, {
        success: true,
        comment: {
          id: newComment._id.toString(),
          postId: newComment.post.toString(),
          userId: newComment.author.toString(),
          text: newComment.text,
          parentCommentId: newComment.parentComment
            ? newComment.parentComment.toString()
            : null,
          likes: [],
          createdAt: newComment.createdAt,
          author: await toSafeUser(currentUser, viewerId),
        },
      });
    } catch (error) {
      console.error("Add comment error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to add comment",
      });
    }
  }

  // PATCH /api/posts/:id/pin
  if (method === "PATCH" && pathname.match(/^\/api\/posts\/([^/]+)\/pin$/)) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) return sendJson(res, 401, { error: "Authentication required" });

    const postId = pathname.split("/")[3];
    if (!/^[a-fA-F0-9]{24}$/.test(postId)) {
      return sendJson(res, 400, { error: "Invalid post ID" });
    }

    try {
      const post = await Post.findById(postId);
      if (!post) return sendJson(res, 404, { error: "Post not found" });
      if (post.userId.toString() !== currentUser._id.toString()) {
        return sendJson(res, 403, { error: "You can only pin your own posts" });
      }

      if (post.isArchived) {
        return sendJson(res, 400, { error: "Archived posts cannot be pinned" });
      }

      const body = await parseBody(req);
      if (typeof body.isPinned !== "boolean") {
        return sendJson(res, 400, { error: "isPinned must be a boolean" });
      }
      const isPinned = body.isPinned;

      if (isPinned && !post.isPinned) {
        const pinnedCount = await Post.countDocuments({
          userId: currentUser._id,
          isPinned: true,
          isArchived: { $ne: true },
        });
        if (pinnedCount >= 3) {
          return sendJson(res, 400, { error: "You can pin a maximum of 3 posts" });
        }
      }

      post.isPinned = isPinned;
      await post.save();
      return sendJson(res, 200, {
        success: true,
        message: isPinned ? "Post pinned" : "Post unpinned",
        post: await enrichPost(post, currentUser._id.toString()),
      });
    } catch (error) {
      console.error("Pin post error:", error);
      return sendJson(res, 500, { error: "Failed to update pinned post" });
    }
  }

  // PATCH /api/posts/:id/archive and /unarchive
  const archiveMatch = pathname.match(/^\/api\/posts\/([^/]+)\/(archive|unarchive)$/);
  if (method === "PATCH" && archiveMatch) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) return sendJson(res, 401, { error: "Authentication required" });

    const postId = archiveMatch[1];
    if (!/^[a-fA-F0-9]{24}$/.test(postId)) {
      return sendJson(res, 400, { error: "Invalid post ID" });
    }

    try {
      const post = await Post.findById(postId);
      if (!post) return sendJson(res, 404, { error: "Post not found" });
      if (post.userId.toString() !== currentUser._id.toString()) {
        return sendJson(res, 403, { error: "You can only archive your own posts" });
      }

      post.isArchived = archiveMatch[2] === "archive";
      if (post.isArchived) post.isPinned = false;
      await post.save();
      return sendJson(res, 200, {
        success: true,
        message: post.isArchived ? "Post archived" : "Post restored",
        post: await enrichPost(post, currentUser._id.toString()),
      });
    } catch (error) {
      console.error("Archive post error:", error);
      return sendJson(res, 500, { error: "Failed to update archived post" });
    }
  }

  // GET /api/users/me/archived-posts
  if (method === "GET" && pathname === "/api/users/me/archived-posts") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) return sendJson(res, 401, { error: "Authentication required" });

    const dbPosts = await Post.find({
      userId: currentUser._id,
      isArchived: true,
    }).sort({ createdAt: -1 });
    const posts = await Promise.all(
      dbPosts.map((post) => enrichPost(post, currentUser._id.toString())),
    );
    return sendJson(res, 200, { success: true, posts });
  }

  // DELETE /api/posts/:id
  if (method === "DELETE" && pathname.match(/^\/api\/posts\/([^/]+)$/)) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, {
        success: false,
        error: "Authentication required",
      });
    }

    const postId = pathname.split("/")[3];

    try {
      const post = await Post.findById(postId);
      if (!post) {
        return sendJson(res, 404, {
          success: false,
          error: "Post not found",
        });
      }

      if (post.userId.toString() !== currentUser._id.toString()) {
        return sendJson(res, 403, {
          success: false,
          error: "You can only delete your own posts",
        });
      }

      await Post.findByIdAndDelete(postId);
      await Comment.deleteMany({ post: postId });
      await User.updateMany(
        { savedPosts: post._id },
        { $pull: { savedPosts: post._id } },
      );

      return sendJson(res, 200, {
        success: true,
        message: "Post deleted successfully",
      });
    } catch (error) {
      console.error("Delete post error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to delete post",
      });
    }
  }

  // POST /api/posts/:id/report
  if (method === "POST" && pathname.match(/^\/api\/posts\/([^/]+)\/report$/)) {
    return sendJson(res, 200, {
      success: true,
      message: "Post reported for review",
    });
  }

  // --------------------------------------------------------------------------
  // USER SEARCH / SUGGESTED
  // --------------------------------------------------------------------------

  // GET /api/users/search?q=
  if (method === "GET" && pathname === "/api/users/search") {
    const currentUser = await getAuthUser(req);
    const viewerId = currentUser ? currentUser._id.toString() : null;
    const q = (query.q || "").trim();

    let matchedUsers = [];
    let matchedPosts = [];

    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

      const [dbUsers, dbPosts] = await Promise.all([
        User.find({ $or: [{ username: regex }, { name: regex }] }).limit(30),
        Post.find({
          caption: regex,
          isArchived: { $ne: true },
        }).limit(30).populate("userId"),
      ]);

      matchedUsers = await Promise.all(
        dbUsers.map((u) => toSafeUser(u, viewerId)),
      );

      matchedPosts = await Promise.all(
        dbPosts.map((p) => enrichPost(p, viewerId)),
      );
    }

    const hashtags = [
      { tag: "design", count: 12 },
      { tag: "coding", count: 18 },
      { tag: "react", count: 15 },
      { tag: "fitness", count: 8 },
      { tag: "travel", count: 6 },
    ];

    return sendJson(res, 200, {
      success: true,
      users: matchedUsers,
      posts: matchedPosts,
      hashtags,
    });
  }

  // GET /api/users/suggested
  if (method === "GET" && pathname === "/api/users/suggested") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, {
        success: false,
        error: "Authentication required",
      });
    }

    try {
      const requestedLimit = Number.parseInt(query.limit, 10);
      const limit = Number.isFinite(requestedLimit)
        ? Math.min(Math.max(requestedLimit, 1), 20) : 5;
      const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
      const viewerId = currentUser._id.toString();
      const followingIds = (currentUser.following || []).map((id) => id.toString());
      const pendingIds = await FollowRequest.distinct("targetUserId", { followerId: currentUser._id });
      const excluded = new Set([viewerId, ...followingIds, ...pendingIds.map(String)]);
      const graphIds = new Set();
      const followedUsers = followingIds.length
        ? await User.find({ _id: { $in: followingIds } }).select("following").lean() : [];
      for (const followed of followedUsers) for (const id of followed.following || []) graphIds.add(String(id));
      const signals = [];
      if (graphIds.size) signals.push({ _id: { $in: [...graphIds] } });
      const viewerConnections = [...new Set([...(currentUser.following || []), ...(currentUser.followers || [])])];
      if (viewerConnections.length) signals.push({ followers: { $in: viewerConnections } }, { following: { $in: followingIds } });
      signals.push({ following: currentUser._id });
      if ((currentUser.interests || []).length) signals.push({ interests: { $in: currentUser.interests } });
      const baseQuery = { _id: { $nin: [...excluded] }, isActive: { $ne: false } };
      let candidates = await User.find(signals.length ? { ...baseQuery, $or: signals } : baseQuery)
        .select("username name age gender bio avatar isPrivate followers following interests")
        .limit(1000).lean();
      // New users still receive a bounded, public profile-safe fallback list.
      if (!candidates.length) candidates = await User.find(baseQuery)
        .select("username name age gender bio avatar isPrivate followers following interests")
        .sort({ createdAt: -1 }).limit(1000).lean();
      const ranked = rankCandidates(currentUser, candidates, { pendingIds });
      // Deterministic offset paging keeps refreshes stable while allowing load-more.
      const pageItems = ranked.slice((page - 1) * limit, page * limit);
      const pageIds = pageItems.map(({ candidate }) => candidate._id);
      const postCounts = pageIds.length ? await Post.aggregate([
        { $match: { userId: { $in: pageIds }, isArchived: { $ne: true } } },
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]) : [];
      const postCountByUser = new Map(postCounts.map((entry) => [String(entry._id), entry.count]));
      const recommendations = pageItems.map(({ candidate, mutualFollowersCount, reason, score }) => ({
        user: { id: String(candidate._id), username: candidate.username, name: candidate.name,
          age: candidate.age ?? null, gender: candidate.gender || "unspecified", bio: candidate.bio || "",
          avatar: candidate.avatar || "", isPrivate: Boolean(candidate.isPrivate),
          followersCount: (candidate.followers || []).length, followingCount: (candidate.following || []).length,
          postsCount: postCountByUser.get(String(candidate._id)) || 0,
          isFollowing: false, isMutual: false,
          followStatus: "none", isFollowedBy: (candidate.following || []).some((id) => String(id) === viewerId) },
        mutualFollowersCount, reason, score,
      }));
      return sendJson(res, 200, { success: true, users: recommendations.map((item) => item.user), recommendations,
        pagination: { page, limit, hasMore: page * limit < ranked.length } });
    } catch (error) {
      console.error("Suggested users error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to load suggested users",
      });
    }
  }

  // GET /api/users/:id/followers
  if (
    method === "GET" &&
    pathname.match(/^\/api\/users\/([^/]+)\/followers$/)
  ) {
    const targetId = pathname.split("/")[3];
    const targetUser = await User.findById(targetId).catch(() => null);
    if (!targetUser) return sendJson(res, 404, { error: "User not found" });

    const currentUser = await getAuthUser(req);
    const viewerId = currentUser ? currentUser._id.toString() : null;

    const ids = (targetUser.followers || [])
      .map((id) => id.toString())
      .filter((id) => /^[a-fA-F0-9]{24}$/.test(id));

    const followerDocs = ids.length
      ? await User.find({ _id: { $in: ids } })
      : [];
    const followersList = await Promise.all(
      followerDocs.map((u) => toSafeUser(u, viewerId)),
    );

    return sendJson(res, 200, { success: true, followers: followersList });
  }

  // GET /api/users/:id/following
  if (method === "GET" && pathname === "/api/users/me/following") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, {
        success: false,
        error: "Authentication required",
      });
    }

    try {
      const pendingIds = await FollowRequest.distinct("targetUserId", {
        followerId: currentUser._id,
      });
      const pendingIdSet = new Set(pendingIds.map((id) => id.toString()));
      const followingIds = (currentUser.following || [])
        .map((id) => id.toString())
        .filter(
          (id) => /^[a-fA-F0-9]{24}$/.test(id) && !pendingIdSet.has(id),
        );
      const requestedLimit = Number.parseInt(query.limit, 10);
      const limit = Number.isFinite(requestedLimit)
        ? Math.min(Math.max(requestedLimit, 1), 100)
        : null;
      const idsToFetch = limit ? followingIds.slice(0, limit) : followingIds;
      const [total, followedUsers] = await Promise.all([
        User.countDocuments({ _id: { $in: followingIds } }),
        idsToFetch.length
          ? User.find({ _id: { $in: idsToFetch } }).select(
              "username name avatar isPrivate followers following",
            )
          : [],
      ]);
      const usersById = new Map(
        followedUsers.map((followedUser) => [
          followedUser._id.toString(),
          followedUser,
        ]),
      );
      const users = await Promise.all(
        idsToFetch
          .map((id) => usersById.get(id))
          .filter(Boolean)
          .map((followedUser) => toSafeUser(followedUser, currentUser._id)),
      );

      return sendJson(res, 200, {
        success: true,
        following: users,
        total,
      });
    } catch (error) {
      console.error("Get current user's following list error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to load following list",
      });
    }
  }

  // GET /api/users/:id/following
  if (
    method === "GET" &&
    pathname.match(/^\/api\/users\/([^/]+)\/following$/)
  ) {
    const targetId = pathname.split("/")[3];
    const targetUser = await User.findById(targetId).catch(() => null);
    if (!targetUser) return sendJson(res, 404, { error: "User not found" });

    const currentUser = await getAuthUser(req);
    const viewerId = currentUser ? currentUser._id.toString() : null;

    const ids = (targetUser.following || [])
      .map((id) => id.toString())
      .filter((id) => /^[a-fA-F0-9]{24}$/.test(id));

    const followingDocs = ids.length
      ? await User.find({ _id: { $in: ids } })
      : [];
    const followingList = await Promise.all(
      followingDocs.map((u) => toSafeUser(u, viewerId)),
    );

    return sendJson(res, 200, { success: true, following: followingList });
  }

  // GET /api/users/:id/posts
  if (method === "GET" && pathname.match(/^\/api\/users\/([^/]+)\/posts$/)) {
    const profileParam = pathname.split("/")[3];
    const profileUser = /^[a-fA-F0-9]{24}$/.test(profileParam)
      ? await User.findById(profileParam).catch(() => null)
      : await User.findOne({
          username: { $regex: `^${profileParam.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
        });
    if (!profileUser) return sendJson(res, 404, { error: "User not found" });

    const currentUser = await getAuthUser(req);
    const viewerId = currentUser ? currentUser._id.toString() : null;
    const userId = profileUser._id.toString();
    const isOwner = viewerId === userId;
    const isFollowing = viewerId
      ? (profileUser.followers || []).some((id) => id.toString() === viewerId)
      : false;

    if (profileUser.isPrivate && !isOwner && !isFollowing) {
      return sendJson(res, 200, {
        success: true,
        isRestricted: true,
        posts: [],
      });
    }

    const dbPosts = await Post.find({
      userId: profileUser._id,
      isArchived: { $ne: true },
    }).sort({ isPinned: -1, createdAt: -1 });
    const userPosts = await Promise.all(
      dbPosts.map((p) => enrichPost(p, viewerId)),
    );

    return sendJson(res, 200, { success: true, posts: userPosts });
  }

  // GET /api/users/:id — profile
  if (method === "GET" && pathname.match(/^\/api\/users\/([^/]+)$/)) {
    const userId = pathname.split("/")[3];
    const profileUser = await User.findById(userId).catch(() => null);
    if (!profileUser) return sendJson(res, 404, { error: "User not found" });

    const currentUser = await getAuthUser(req);
    const viewerId = currentUser ? currentUser._id.toString() : null;
    const isOwner = viewerId === userId;
    const isFollowing = viewerId
      ? (profileUser.followers || []).some((id) => id.toString() === viewerId)
      : false;

    if (profileUser.isPrivate && !isOwner && !isFollowing) {
      return sendJson(res, 200, {
        success: true,
        isPrivate: true,
        user: await toSafeUser(profileUser, viewerId),
        posts: [],
      });
    }

    const dbPosts = await Post.find({
      userId,
      isArchived: { $ne: true },
    }).sort({ isPinned: -1, createdAt: -1 });
    const userPosts = await Promise.all(
      dbPosts.map((p) => enrichPost(p, viewerId)),
    );

    return sendJson(res, 200, {
      success: true,
      isPrivate: false,
      user: await toSafeUser(profileUser, viewerId),
      posts: userPosts,
    });
  }

  // --------------------------------------------------------------------------
  // FOLLOW / UNFOLLOW / FOLLOW REQUESTS (MongoDB)
  // --------------------------------------------------------------------------

  // POST /api/users/:id/follow
  if (method === "POST" && pathname.match(/^\/api\/users\/([^/]+)\/follow$/)) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const targetUserId = pathname.split("/")[3];
    const targetUser = await User.findById(targetUserId).catch(() => null);
    if (!targetUser) return sendJson(res, 404, { error: "User not found" });

    const viewerId = currentUser._id.toString();
    if (targetUserId === viewerId) {
      return sendJson(res, 400, { error: "You cannot follow yourself" });
    }

    if (targetUser.isPrivate) {
      const existingReq = await FollowRequest.findOne({
        followerId: currentUser._id,
        targetUserId: targetUser._id,
      });

      if (!existingReq) {
        await FollowRequest.create({
          followerId: currentUser._id,
          targetUserId: targetUser._id,
        });

        try {
          await Notification.create({
            recipientId: targetUser._id,
            senderId: currentUser._id,
            type: "follow_request",
            refId: targetUser._id.toString(),
            text: "requested to follow you",
          });
        } catch (notifErr) {
          console.error("Notification create error:", notifErr);
        }
      }

      return sendJson(res, 200, {
        success: true,
        status: "pending",
        message: "Follow request sent",
      });
    }

    // Public account: follow directly
    await User.updateOne(
      { _id: targetUser._id },
      { $addToSet: { followers: currentUser._id } },
    );
    await User.updateOne(
      { _id: currentUser._id },
      { $addToSet: { following: targetUser._id } },
    );

    try {
      await Notification.create({
        recipientId: targetUser._id,
        senderId: currentUser._id,
        type: "follow",
        refId: targetUser._id.toString(),
        text: "started following you",
      });
    } catch (notifErr) {
      console.error("Notification create error:", notifErr);
    }

    return sendJson(res, 200, {
      success: true,
      status: "following",
      message: "Following user",
    });
  }

  // DELETE /api/users/:id/follow
  if (
    method === "DELETE" &&
    pathname.match(/^\/api\/users\/([^/]+)\/follow$/)
  ) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const targetUserId = pathname.split("/")[3];

    await User.updateOne(
      { _id: targetUserId },
      { $pull: { followers: currentUser._id } },
    );
    await User.updateOne(
      { _id: currentUser._id },
      { $pull: { following: targetUserId } },
    );

    await FollowRequest.deleteOne({
      followerId: currentUser._id,
      targetUserId,
    });

    return sendJson(res, 200, {
      success: true,
      status: "none",
      message: "Unfollowed",
    });
  }

  // GET /api/follow-requests
  if (method === "GET" && pathname === "/api/follow-requests") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const requests = await FollowRequest.find({
      targetUserId: currentUser._id,
    }).populate("followerId");

    const formatted = await Promise.all(
      requests.map(async (r) => ({
        id: r._id.toString(),
        follower: await toSafeUser(r.followerId, currentUser._id.toString()),
        createdAt: r.createdAt,
      })),
    );

    return sendJson(res, 200, { success: true, requests: formatted });
  }

  // PATCH /api/follow-requests/:id
  if (method === "PATCH" && pathname.startsWith("/api/follow-requests/")) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const requestId = pathname.replace("/api/follow-requests/", "").trim();
    const requestObj = await FollowRequest.findById(requestId).catch(
      () => null,
    );

    if (!requestObj) {
      return sendJson(res, 404, { error: "Request not found" });
    }

    if (requestObj.targetUserId.toString() !== currentUser._id.toString()) {
      return sendJson(res, 403, { error: "Not your request" });
    }

    const body = await parseBody(req);
    const action = body.action;

    if (action === "accept") {
      await User.updateOne(
        { _id: currentUser._id },
        { $addToSet: { followers: requestObj.followerId } },
      );
      await User.updateOne(
        { _id: requestObj.followerId },
        { $addToSet: { following: currentUser._id } },
      );

      try {
        await Notification.create({
          recipientId: requestObj.followerId,
          senderId: currentUser._id,
          type: "follow",
          refId: currentUser._id.toString(),
          text: "accepted your follow request",
        });
      } catch (notifErr) {
        console.error("Notification create error:", notifErr);
      }
    }

    await FollowRequest.findByIdAndDelete(requestId);

    return sendJson(res, 200, { success: true, action });
  }

  // --------------------------------------------------------------------------
  // STORIES & REELS (still in-memory)
  // --------------------------------------------------------------------------

  // Close Friends list
  if (method === "GET" && pathname === "/api/users/me/close-friends") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) return sendJson(res, 401, { error: "Authentication required" });

    const ids = (currentUser.closeFriends || []).map((id) => id.toString());
    const users = ids.length ? await User.find({ _id: { $in: ids } }) : [];
    const formatted = await Promise.all(
      users.map((u) => toSafeUser(u, currentUser._id.toString())),
    );
    return sendJson(res, 200, { success: true, users: formatted });
  }

  if (method === "PUT" && pathname === "/api/users/me/close-friends") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) return sendJson(res, 401, { error: "Authentication required" });

    const body = await parseBody(req);
    const requestedIds = Array.isArray(body.userIds) ? body.userIds : [];
    const validIds = requestedIds.filter((id) => /^[a-fA-F0-9]{24}$/.test(id));

    const followingSet = new Set(
      (currentUser.following || []).map((id) => id.toString()),
    );
    const allowedIds = validIds.filter((id) => followingSet.has(id));
    const users = await User.find({ _id: { $in: allowedIds } });

    currentUser.closeFriends = users.map((u) => u._id);
    await currentUser.save();

    const formatted = await Promise.all(
      users.map((u) => toSafeUser(u, currentUser._id.toString())),
    );
    return sendJson(res, 200, {
      success: true,
      message: "Close Friends updated",
      users: formatted,
    });
  }

  if (method === "GET" && pathname === "/api/stories/archive") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    try {
      const now = new Date();
      const requestedLimit = Number.parseInt(query.limit, 10);
      const limit = Number.isFinite(requestedLimit)
        ? Math.min(Math.max(requestedLimit, 1), 100)
        : 30;
      let cursorFilter = {};

      if (query.cursor) {
        try {
          const cursor = JSON.parse(
            Buffer.from(query.cursor, "base64url").toString("utf8"),
          );
          const cursorDate = new Date(cursor.createdAt);
          if (
            !mongoose.Types.ObjectId.isValid(cursor.id) ||
            Number.isNaN(cursorDate.getTime())
          ) {
            return sendJson(res, 400, { error: "Invalid archive cursor" });
          }
          cursorFilter = {
            $or: [
              { createdAt: { $lt: cursorDate } },
              { createdAt: cursorDate, _id: { $lt: cursor.id } },
            ],
          };
        } catch {
          return sendJson(res, 400, { error: "Invalid archive cursor" });
        }
      }

      await archiveExpiredStories(now, currentUser._id);

      const filter = {
        userId: currentUser._id,
        expiresAt: { $lte: now },
        ...cursorFilter,
      };
      const records = await Story.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit + 1)
        .select("mediaUrl mediaType caption audience viewers createdAt expiresAt archivedAt");
      const hasMore = records.length > limit;
      const page = hasMore ? records.slice(0, limit) : records;
      const lastStory = page[page.length - 1];
      const nextCursor =
        hasMore && lastStory
          ? Buffer.from(
              JSON.stringify({
                id: lastStory._id.toString(),
                createdAt: lastStory.createdAt.toISOString(),
              }),
            ).toString("base64url")
          : null;

      return sendJson(res, 200, {
        success: true,
        stories: page.map((story) => ({
          id: story._id.toString(),
          image: story.mediaUrl,
          mediaUrl: story.mediaUrl,
          mediaType: story.mediaType,
          caption: story.caption,
          audience: story.audience,
          createdAt: story.createdAt,
          expiresAt: story.expiresAt,
          archivedAt: story.archivedAt,
          viewsCount: story.viewers.length,
        })),
        hasMore,
        nextCursor,
      });
    } catch (error) {
      console.error("Get Story Archive error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to load Story Archive",
      });
    }
  }

  const archivedStoryMatch = pathname.match(
    /^\/api\/stories\/archive\/([^/]+)$/,
  );
  if (
    archivedStoryMatch &&
    (method === "GET" || method === "DELETE")
  ) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const storyId = archivedStoryMatch[1];
    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return sendJson(res, 400, { error: "Invalid story ID" });
    }

    try {
      const archiveFilter = {
        _id: storyId,
        userId: currentUser._id,
        expiresAt: { $lte: new Date() },
      };
      const story = await Story.findOne(archiveFilter);
      if (!story) {
        return sendJson(res, 404, { error: "Archived Story not found" });
      }

      if (method === "DELETE") {
        await Story.deleteOne({ _id: story._id, userId: currentUser._id });
        return sendJson(res, 200, {
          success: true,
          message: "Archived Story deleted",
        });
      }

      if (!story.archivedAt) {
        story.archivedAt = new Date();
        await story.save();
      }
      return sendJson(res, 200, {
        success: true,
        story: {
          id: story._id.toString(),
          image: story.mediaUrl,
          mediaUrl: story.mediaUrl,
          mediaType: story.mediaType,
          caption: story.caption,
          audience: story.audience,
          createdAt: story.createdAt,
          expiresAt: story.expiresAt,
          archivedAt: story.archivedAt,
          viewsCount: story.viewers.length,
        },
      });
    } catch (error) {
      console.error("Archive Story operation error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to access archived Story",
      });
    }
  }

  if (method === "GET" && pathname === "/api/stories") {
    try {
      const currentUser = await getAuthUser(req);
      const viewerId = currentUser ? currentUser._id.toString() : null;
      const now = new Date();
      const activeStories = await Story.find({
        expiresAt: { $gt: now },
        archivedAt: null,
      })
        .sort({ createdAt: 1, _id: 1 })
        .populate(
          "userId",
          "username name avatar isPrivate followers following closeFriends",
        );
      const groupedMap = new Map();

      for (const story of activeStories) {
        const author = story.userId;
        if (!author) continue;

        const authorId = author._id.toString();
        const isOwner = Boolean(viewerId && authorId === viewerId);
        const followsAuthor = Boolean(
          viewerId &&
            (author.followers || []).some(
              (id) => id.toString() === viewerId,
            ),
        );
        const isCloseFriend = Boolean(
          viewerId &&
            (author.closeFriends || []).some(
              (id) => id.toString() === viewerId,
            ),
        );

        if (
          !isOwner &&
          author.isPrivate &&
          !followsAuthor
        ) {
          continue;
        }
        if (
          !isOwner &&
          story.audience === "followers" &&
          !followsAuthor
        ) {
          continue;
        }
        if (
          !isOwner &&
          story.audience === "close_friends" &&
          !isCloseFriend
        ) {
          continue;
        }

        if (!groupedMap.has(authorId)) {
          groupedMap.set(authorId, {
            user: await toSafeUser(author, viewerId),
            stories: [],
            hasUnviewed: false,
            hasUnviewedCloseFriends: false,
          });
        }

        const group = groupedMap.get(authorId);
        const hasViewed = Boolean(
          viewerId &&
            story.viewers.some((id) => id.toString() === viewerId),
        );
        if (!hasViewed && authorId !== viewerId) {
          group.hasUnviewed = true;
          if (story.audience === "close_friends") {
            group.hasUnviewedCloseFriends = true;
          }
        }
        group.stories.push({
          id: story._id.toString(),
          image: story.mediaUrl,
          mediaUrl: story.mediaUrl,
          mediaType: story.mediaType,
          caption: story.caption,
          audience: story.audience,
          createdAt: story.createdAt,
          expiresAt: story.expiresAt,
          viewsCount: story.viewers.length,
          hasViewed,
        });
      }

      const storyGroups = Array.from(groupedMap.values()).sort((a, b) => {
        const aIsOwner = a.user.id === viewerId;
        const bIsOwner = b.user.id === viewerId;
        if (aIsOwner) return -1;
        if (bIsOwner) return 1;
        return Number(b.hasUnviewed) - Number(a.hasUnviewed);
      });

      return sendJson(res, 200, { success: true, stories: storyGroups });
    } catch (error) {
      console.error("Get Stories error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to load Stories",
      });
    }
  }

  if (method === "POST" && pathname === "/api/stories") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    try {
      const body = await parseBody(req);
      const mediaUrl = body.mediaUrl || body.image;
      if (typeof mediaUrl !== "string" || !mediaUrl.trim()) {
        return sendJson(res, 400, { error: "Story media URL is required" });
      }

      const audience =
        body.audience ||
        (body.visibility === "close_friends"
          ? "close_friends"
          : body.visibility === "followers"
            ? "followers"
            : "everyone");
      if (!["everyone", "followers", "close_friends"].includes(audience)) {
        return sendJson(res, 400, { error: "Invalid Story audience" });
      }
      if (
        body.mediaType !== undefined &&
        !["image", "video"].includes(body.mediaType)
      ) {
        return sendJson(res, 400, { error: "Invalid Story media type" });
      }

      const createdAt = new Date();
      const story = await Story.create({
        userId: currentUser._id,
        mediaUrl: mediaUrl.trim(),
        mediaType: body.mediaType || "image",
        caption: typeof body.caption === "string" ? body.caption.trim() : "",
        audience,
        createdAt,
        expiresAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000),
      });

      return sendJson(res, 201, {
        success: true,
        message: "Story posted successfully",
        story: {
          id: story._id.toString(),
          image: story.mediaUrl,
          mediaUrl: story.mediaUrl,
          mediaType: story.mediaType,
          caption: story.caption,
          audience: story.audience,
          visibility:
            story.audience === "everyone" ? "public" : story.audience,
          createdAt: story.createdAt,
          expiresAt: story.expiresAt,
          archivedAt: story.archivedAt,
          viewsCount: 0,
        },
      });
    } catch (error) {
      console.error("Create Story error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to create Story",
      });
    }
  }

  const storyViewMatch = pathname.match(/^\/api\/stories\/([^/]+)\/view$/);
  if (method === "POST" && storyViewMatch) {
    const storyId = storyViewMatch[1];
    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return sendJson(res, 400, { error: "Invalid story ID" });
    }

    try {
      const currentUser = await getAuthUser(req);
      const story = await Story.findById(storyId);
      if (!story) return sendJson(res, 404, { error: "Story not found" });

      const author = await User.findById(story.userId).select(
        "isPrivate followers closeFriends",
      );
      if (!author) return sendJson(res, 404, { error: "Story not found" });

      const viewerId = currentUser ? currentUser._id.toString() : null;
      const authorId = story.userId.toString();
      const isOwner = Boolean(viewerId && authorId === viewerId);
      const followsAuthor = Boolean(
        viewerId &&
          (author.followers || []).some(
            (id) => id.toString() === viewerId,
          ),
      );
      const isCloseFriend = Boolean(
        viewerId &&
          (author.closeFriends || []).some(
            (id) => id.toString() === viewerId,
          ),
      );

      if (story.expiresAt <= new Date() && !isOwner) {
        return sendJson(res, 404, { error: "Story not found or expired" });
      }
      if (!isOwner && author.isPrivate && !followsAuthor) {
        return sendJson(res, 403, { error: "This Story is not available" });
      }
      if (
        !isOwner &&
        story.audience === "followers" &&
        !followsAuthor
      ) {
        return sendJson(res, 403, { error: "This Story is not available" });
      }
      if (story.audience === "close_friends" && !isOwner && !isCloseFriend) {
        return sendJson(res, 403, { error: "This Story is not available" });
      }

      if (currentUser) {
        await Story.updateOne(
          { _id: story._id },
          { $addToSet: { viewers: currentUser._id } },
        );
      }
      return sendJson(res, 200, { success: true });
    } catch (error) {
      console.error("Record Story view error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to record Story view",
      });
    }
  }

  if (method === "GET" && pathname === "/api/reels") {
    const currentUser = await getAuthUser(req);
    const viewerId = currentUser ? currentUser._id.toString() : null;

    // Resolve authors in bulk
    const authorIds = [
      ...new Set(
        reels
          .map((r) => r.userId)
          .concat(reels.flatMap((r) => (r.comments || []).map((c) => c.userId)))
          .map((id) => id?.toString())
          .filter((id) => id && /^[a-fA-F0-9]{24}$/.test(id)),
      ),
    ];

    const authorDocs = authorIds.length
      ? await User.find({ _id: { $in: authorIds } })
      : [];
    const authorMap = new Map(authorDocs.map((u) => [u._id.toString(), u]));

    const reelList = await Promise.all(
      reels.map(async (r) => {
        const authorDoc = authorMap.get(r.userId?.toString());
        const authorSafe = await toSafeUser(authorDoc, viewerId);

        const comments = await Promise.all(
          (r.comments || []).map(async (rc) => ({
            ...rc,
            author: await toSafeUser(
              authorMap.get(rc.userId?.toString()),
              viewerId,
            ),
          })),
        );

        return {
          id: r.id,
          videoUrl: r.videoUrl,
          caption: r.caption,
          likesCount: r.likes.length,
          hasLiked: viewerId ? r.likes.includes(viewerId) : false,
          commentsCount: r.comments.length,
          comments,
          author: authorSafe,
          createdAt: r.createdAt,
        };
      }),
    );

    return sendJson(res, 200, { success: true, reels: reelList });
  }

  if (method === "POST" && pathname === "/api/reels") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const body = await parseBody(req);
    if (!body.videoUrl) {
      return sendJson(res, 400, { error: "Video URL or file required" });
    }

    const newReel = {
      id: "reel-" + Date.now(),
      userId: currentUser._id.toString(),
      videoUrl: body.videoUrl,
      caption: body.caption || "",
      likes: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };

    reels.unshift(newReel);
    return sendJson(res, 201, { success: true, reel: newReel });
  }

  if (method === "POST" && pathname.match(/^\/api\/reels\/([^/]+)\/like$/)) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const reelId = pathname.split("/")[3];
    const reel = reels.find((r) => r.id === reelId);
    if (!reel) return sendJson(res, 404, { error: "Reel not found" });

    const viewerId = currentUser._id.toString();
    const idx = reel.likes.indexOf(viewerId);
    let liked;
    if (idx === -1) {
      reel.likes.push(viewerId);
      liked = true;
    } else {
      reel.likes.splice(idx, 1);
      liked = false;
    }

    return sendJson(res, 200, {
      success: true,
      liked,
      likesCount: reel.likes.length,
    });
  }

  if (
    method === "POST" &&
    pathname.match(/^\/api\/reels\/([^/]+)\/comments$/)
  ) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const reelId = pathname.split("/")[3];
    const reel = reels.find((r) => r.id === reelId);
    if (!reel) return sendJson(res, 404, { error: "Reel not found" });

    const body = await parseBody(req);
    const comment = {
      id: "rc-" + Date.now(),
      userId: currentUser._id.toString(),
      text: (body.text || "").trim(),
      createdAt: new Date().toISOString(),
    };

    reel.comments.push(comment);

    return sendJson(res, 201, {
      success: true,
      comment: {
        ...comment,
        author: await toSafeUser(currentUser, currentUser._id.toString()),
      },
    });
  }

  // --------------------------------------------------------------------------
  // NOTIFICATIONS (MongoDB)
  // --------------------------------------------------------------------------

  if (method === "GET" && pathname === "/api/notifications") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    try {
      const userNotifs = await Notification.find({
        recipientId: currentUser._id,
      })
        .populate("senderId", "username name avatar")
        .sort({ createdAt: -1 });

      const formattedNotifications = userNotifs.map((n) => ({
        id: n._id.toString(),
        recipientId: n.recipientId.toString(),
        senderId: n.senderId?._id?.toString(),
        sender: n.senderId
          ? {
              id: n.senderId._id.toString(),
              username: n.senderId.username,
              name: n.senderId.name,
              avatar: n.senderId.avatar,
            }
          : null,
        type: n.type,
        refId: n.refId,
        text: n.text,
        isRead: n.isRead,
        createdAt: n.createdAt,
      }));

      return sendJson(res, 200, {
        success: true,
        notifications: formattedNotifications,
        unreadCount: formattedNotifications.filter((n) => !n.isRead).length,
      });
    } catch (error) {
      console.error("Get notifications error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to fetch notifications",
      });
    }
  }

  if (
    method === "PATCH" &&
    pathname.match(/^\/api\/notifications\/([^/]+)\/read$/)
  ) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const notifId = pathname.split("/")[3];

    try {
      await Notification.findOneAndUpdate(
        { _id: notifId, recipientId: currentUser._id },
        { $set: { isRead: true } },
      );
      return sendJson(res, 200, { success: true });
    } catch (error) {
      console.error("Mark notification read error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to update notification",
      });
    }
  }

  if (method === "PATCH" && pathname === "/api/notifications/read-all") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    try {
      await Notification.updateMany(
        { recipientId: currentUser._id, isRead: false },
        { $set: { isRead: true } },
      );
      return sendJson(res, 200, { success: true });
    } catch (error) {
      console.error("Mark all notifications read error:", error);
      return sendJson(res, 500, {
        success: false,
        error: "Failed to update notifications",
      });
    }
  }

  // --------------------------------------------------------------------------
  // MESSAGING (MongoDB-backed + WebSocket real-time sync)
  // --------------------------------------------------------------------------

  if (method === "GET" && pathname === "/api/conversations") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    try {
      const viewerId = currentUser._id.toString();
      const convDocs = await Conversation.find({
        participants: currentUser._id,
      }).sort({ updatedAt: -1 });

      const otherIds = convDocs
        .map((c) =>
          c.participants.find((p) => p.toString() !== viewerId)?.toString(),
        )
        .filter(Boolean);

      const [otherDocs, unreadAgg] = await Promise.all([
        otherIds.length ? User.find({ _id: { $in: otherIds } }) : [],
        Message.aggregate([
          {
            $match: {
              receiverId: currentUser._id,
              isRead: false,
            },
          },
          {
            $group: {
              _id: "$conversationId",
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

      const otherMap = new Map(otherDocs.map((u) => [u._id.toString(), u]));
      const unreadMap = new Map(
        unreadAgg.map((item) => [item._id.toString(), item.count]),
      );

      const userConversations = (
        await Promise.all(
          convDocs.map(async (c) => {
            const otherUserId = c.participants
              .find((p) => p.toString() !== viewerId)
              ?.toString();
            const otherDoc = otherUserId ? otherMap.get(otherUserId) : null;
            if (!otherDoc) return null;

            const hasLastMessage =
              c.lastMessage && c.lastMessage.createdAt && c.lastMessage.text;

            return {
              id: c._id.toString(),
              otherUser: await toSafeUser(otherDoc, viewerId),
              lastMessage: hasLastMessage
                ? {
                    text: c.lastMessage.text,
                    senderId: c.lastMessage.senderId
                      ? c.lastMessage.senderId.toString()
                      : null,
                    createdAt: c.lastMessage.createdAt,
                  }
                : null,
              unreadCount: unreadMap.get(c._id.toString()) || 0,
              updatedAt: c.updatedAt,
            };
          }),
        )
      ).filter(Boolean);

      return sendJson(res, 200, {
        success: true,
        conversations: userConversations,
      });
    } catch (error) {
      console.error("Get conversations error:", error);
      return sendJson(res, 500, { error: "Failed to load conversations" });
    }
  }

  if (method === "POST" && pathname === "/api/conversations") {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const body = await parseBody(req);
    const targetUserId = body.targetUserId ? String(body.targetUserId) : "";
    const viewerId = currentUser._id.toString();

    if (!targetUserId || !mongoose.Types.ObjectId.isValid(targetUserId)) {
      return sendJson(res, 400, { error: "Valid targetUserId is required" });
    }

    if (targetUserId === viewerId) {
      return sendJson(res, 400, { error: "Cannot message yourself" });
    }

    const otherDoc = await User.findById(targetUserId).catch(() => null);
    if (!otherDoc) {
      return sendJson(res, 404, { error: "User not found" });
    }

    try {
      const participantPair = [viewerId, targetUserId].sort().join("_");
      let conv = await Conversation.findOne({ participantPair });

      if (!conv) {
        try {
          conv = await Conversation.create({
            participants: [currentUser._id, otherDoc._id],
            participantPair,
          });
        } catch (err) {
          if (err && err.code === 11000) {
            conv = await Conversation.findOne({ participantPair });
          } else {
            throw err;
          }
        }
      }

      return sendJson(res, 200, {
        success: true,
        conversation: {
          id: conv._id.toString(),
          otherUser: await toSafeUser(otherDoc, viewerId),
        },
      });
    } catch (error) {
      console.error("Create conversation error:", error);
      return sendJson(res, 500, { error: "Failed to start conversation" });
    }
  }

  if (
    method === "GET" &&
    pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/)
  ) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const convId = pathname.split("/")[3];
    if (!mongoose.Types.ObjectId.isValid(convId)) {
      return sendJson(res, 400, { error: "Invalid conversation ID" });
    }

    try {
      const viewerId = currentUser._id.toString();
      const conv = await Conversation.findById(convId);
      if (
        !conv ||
        !conv.participants.some((p) => p.toString() === viewerId)
      ) {
        return sendJson(res, 403, {
          error: "Conversation not found or unauthorized",
        });
      }

      await Message.updateMany(
        {
          conversationId: conv._id,
          receiverId: currentUser._id,
          isRead: false,
        },
        { $set: { isRead: true } },
      );

      const convMessages = await Message.find({
        conversationId: conv._id,
      }).sort({ createdAt: 1 });

      const formatted = convMessages.map((m) => ({
        id: m._id.toString(),
        conversationId: m.conversationId.toString(),
        senderId: m.senderId.toString(),
        receiverId: m.receiverId.toString(),
        text: m.text,
        isRead: m.isRead,
        createdAt: m.createdAt,
      }));

      return sendJson(res, 200, { success: true, messages: formatted });
    } catch (error) {
      console.error("Get messages error:", error);
      return sendJson(res, 500, { error: "Failed to load messages" });
    }
  }

  if (
    method === "POST" &&
    pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/)
  ) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const convId = pathname.split("/")[3];
    if (!mongoose.Types.ObjectId.isValid(convId)) {
      return sendJson(res, 400, { error: "Invalid conversation ID" });
    }

    const body = await parseBody(req);
    if (!body.text || !body.text.trim()) {
      return sendJson(res, 400, { error: "Message text cannot be empty" });
    }

    try {
      const viewerId = currentUser._id.toString();
      const conv = await Conversation.findById(convId);
      if (
        !conv ||
        !conv.participants.some((p) => p.toString() === viewerId)
      ) {
        return sendJson(res, 403, {
          error: "Conversation not found or unauthorized",
        });
      }

      const receiverObjId = conv.participants.find(
        (p) => p.toString() !== viewerId,
      );
      if (!receiverObjId) {
        return sendJson(res, 400, { error: "Invalid conversation participants" });
      }

      const newMsg = await Message.create({
        conversationId: conv._id,
        senderId: currentUser._id,
        receiverId: receiverObjId,
        text: body.text.trim(),
        isRead: false,
      });

      conv.lastMessage = {
        text: newMsg.text,
        senderId: currentUser._id,
        createdAt: newMsg.createdAt,
      };
      await conv.save();

      const formattedMsg = {
        id: newMsg._id.toString(),
        conversationId: newMsg.conversationId.toString(),
        senderId: newMsg.senderId.toString(),
        receiverId: newMsg.receiverId.toString(),
        text: newMsg.text,
        isRead: newMsg.isRead,
        createdAt: newMsg.createdAt,
      };

      if (wsNotifier) {
        wsNotifier.sendToUser(receiverObjId.toString(), {
          type: "message",
          data: formattedMsg,
        });
        wsNotifier.sendToUser(viewerId, {
          type: "message_sent",
          data: formattedMsg,
        });
      }

      return sendJson(res, 201, { success: true, message: formattedMsg });
    } catch (error) {
      console.error("Send message error:", error);
      return sendJson(res, 500, { error: "Failed to send message" });
    }
  }

  if (
    method === "PATCH" &&
    pathname.match(/^\/api\/conversations\/([^/]+)\/read$/)
  ) {
    const currentUser = await getAuthUser(req);
    if (!currentUser) {
      return sendJson(res, 401, { error: "Authentication required" });
    }

    const convId = pathname.split("/")[3];
    if (!mongoose.Types.ObjectId.isValid(convId)) {
      return sendJson(res, 400, { error: "Invalid conversation ID" });
    }

    try {
      const viewerId = currentUser._id.toString();
      const conv = await Conversation.findById(convId);
      if (
        !conv ||
        !conv.participants.some((p) => p.toString() === viewerId)
      ) {
        return sendJson(res, 404, { error: "Conversation not found" });
      }

      await Message.updateMany(
        {
          conversationId: conv._id,
          receiverId: currentUser._id,
          isRead: false,
        },
        { $set: { isRead: true } },
      );

      return sendJson(res, 200, { success: true });
    } catch (error) {
      console.error("Mark conversation read error:", error);
      return sendJson(res, 500, { error: "Failed to mark conversation as read" });
    }
  }

  // --------------------------------------------------------------------------
  // FILE UPLOAD
  // --------------------------------------------------------------------------

  if (method === "POST" && pathname === "/api/upload") {
    const contentType = req.headers["content-type"] || "";

    if (contentType.includes("application/json")) {
      const body = await parseBody(req);
      const { fileData } = body;

      if (!fileData) {
        return sendJson(res, 400, { error: "No file data received" });
      }

      const matches = fileData.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      let buffer;
      let ext = ".jpg";

      if (matches && matches.length === 3) {
        const mime = matches[1];
        buffer = Buffer.from(matches[2], "base64");
        if (mime.includes("png")) ext = ".png";
        else if (mime.includes("webp")) ext = ".webp";
        else if (mime.includes("gif")) ext = ".gif";
        else if (mime.includes("mp4")) ext = ".mp4";
      } else {
        buffer = Buffer.from(fileData, "base64");
      }

      const savedName = `${Date.now()}-${Math.floor(
        Math.random() * 10000,
      )}${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, savedName), buffer);

      return sendJson(res, 201, {
        success: true,
        file: { url: `/uploads/${savedName}` },
      });
    }

    return sendJson(res, 200, {
      success: true,
      file: {
        url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=80",
      },
    });
  }

  // Default 404
  return sendJson(res, 404, {
    error: `Route ${method} ${pathname} not found`,
  });
});

// --------------------------------------------------------------------------
// START THE HTTP SERVER — no more in-memory user hydration
// --------------------------------------------------------------------------

const wsNotifier = setupMongoWebSocket(server);

const startServer = async () => {
  try {
    await connectDB();

    await archiveExpiredStoriesSafely();
    setInterval(archiveExpiredStoriesSafely, STORY_ARCHIVE_INTERVAL_MS);

    server.listen(PORT, () => {
      console.log("========================================");
      console.log(`ConnectUp Backend running on http://localhost:${PORT}`);
      console.log("MongoDB Database Connected");
      console.log("========================================");
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();
