/**
 * ConnectUp API Client
 * Wraps Fetch API with authentication token handling and JSON serialization.
 */

const BASE_URL = "/api";

function getToken() {
  return sessionStorage.getItem("connectup_token") || "";
}

async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    ...options.headers,
  };

  // Add Auth header if token exists
  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // If body is not FormData, default to application/json
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || "An unexpected error occurred");
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  // Authentication
  signup: (userData) =>
    request("/auth/signup", { method: "POST", body: JSON.stringify(userData) }),
  login: (credentials) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    }),
  logout: () => request("/auth/logout", { method: "POST" }),
  getMe: () => request("/auth/me"),

  // Users
  getUser: (username) => request(`/users/${encodeURIComponent(username)}`),
  updateProfile: (profileData) =>
    request("/users/me", {
      method: "PATCH",
      body: JSON.stringify(profileData),
    }),
  updatePrivacy: (isPrivate) =>
    request("/users/me/privacy", {
      method: "PATCH",
      body: JSON.stringify({ isPrivate }),
    }),
  search: (query) => request(`/users/search?q=${encodeURIComponent(query)}`),
  getSuggestedUsers: (limit = 5, page = 1) => request(`/users/suggested?limit=${limit}&page=${page}`),
  getMyFollowing: (limit) =>
    request(`/users/me/following${limit ? `?limit=${limit}` : ""}`),

  // Posts
  getFeed: () => request("/posts"),
  getExplore: () => request("/posts/explore"),
  getPost: (id) => request(`/posts/${id}`),
  createPost: (postData) =>
    request("/posts", { method: "POST", body: JSON.stringify(postData) }),
  deletePost: (id) => request(`/posts/${id}`, { method: "DELETE" }),
  pinPost: (id, isPinned) =>
    request(`/posts/${id}/pin`, {
      method: "PATCH",
      body: JSON.stringify({ isPinned }),
    }),
  archivePost: (id) =>
    request(`/posts/${id}/archive`, { method: "PATCH" }),
  unarchivePost: (id) =>
    request(`/posts/${id}/unarchive`, { method: "PATCH" }),
  getArchivedPosts: () => request("/users/me/archived-posts"),
  likePost: (id) => request(`/posts/${id}/like`, { method: "POST" }),
  unlikePost: (id) => request(`/posts/${id}/like`, { method: "DELETE" }),
  getComments: (id) => request(`/posts/${id}/comments`),
  addComment: (id, text, parentCommentId = null) =>
    request(`/posts/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({ text, parentCommentId }),
    }),
  savePost: (id) => request(`/posts/${id}/save`, { method: "POST" }),
  unsavePost: (id) => request(`/posts/${id}/save`, { method: "DELETE" }),
  reportPost: (id) => request(`/posts/${id}/report`, { method: "POST" }),
  getUserPosts: (username) =>
    request(`/users/${encodeURIComponent(username)}/posts`),
  getMySavedPosts: () => request("/users/me/saved-posts"),

  // Follows
  followUser: async (id) => {
    const response = await request(`/users/${id}/follow`, { method: "POST" });
    if (response.success && typeof window !== "undefined") {
      window.dispatchEvent(new Event("connectup:follow-change"));
    }
    return response;
  },
  unfollowUser: async (id) => {
    const response = await request(`/users/${id}/follow`, { method: "DELETE" });
    if (response.success && typeof window !== "undefined") {
      window.dispatchEvent(new Event("connectup:follow-change"));
    }
    return response;
  },
  getFollowers: (id) => request(`/users/${id}/followers`),
  getFollowing: (id) => request(`/users/${id}/following`),
  getFollowRequests: () => request("/follow-requests"),
  respondFollowRequest: (id, action) =>
    request(`/follow-requests/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ action }),
    }),

  // Stories
  getStories: () => request("/stories"),
  createStory: (image, visibility = "public", mediaType = "image") =>
    request("/stories", {
      method: "POST",
      body: JSON.stringify({ image, visibility, mediaType }),
    }),
  recordStoryView: (id) => request(`/stories/${id}/view`, { method: "POST" }),
  getStoryArchive: (limit = 30, cursor = null) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set("cursor", cursor);
    return request(`/stories/archive?${params.toString()}`);
  },
  getArchivedStory: (id) => request(`/stories/archive/${id}`),
  deleteArchivedStory: (id) =>
    request(`/stories/archive/${id}`, { method: "DELETE" }),
  getCloseFriends: () => request("/users/me/close-friends"),
  updateCloseFriends: (userIds) =>
    request("/users/me/close-friends", {
      method: "PUT",
      body: JSON.stringify({ userIds }),
    }),

  // Reels
  getReels: () => request("/reels"),
  createReel: (reelData) =>
    request("/reels", { method: "POST", body: JSON.stringify(reelData) }),
  likeReel: (id) => request(`/reels/${id}/like`, { method: "POST" }),
  unlikeReel: (id) => request(`/reels/${id}/like`, { method: "DELETE" }),
  getReelComments: (id) => request(`/reels/${id}/comments`),
  addReelComment: (id, text) =>
    request(`/reels/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  // Notifications
  getNotifications: () => request("/notifications"),
  markNotificationRead: (id) =>
    request(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllNotificationsRead: () =>
    request("/notifications/read-all", { method: "PATCH" }),

  // Messaging & Conversations
  getConversations: () => request("/conversations"),
  startConversation: (targetUserId) =>
    request("/conversations", {
      method: "POST",
      body: JSON.stringify({ targetUserId }),
    }),
  getMessages: (conversationId) =>
    request(`/conversations/${conversationId}/messages`),
  sendMessage: (conversationId, text) =>
    request(`/conversations/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  markConversationRead: (conversationId) =>
    request(`/conversations/${conversationId}/read`, { method: "PATCH" }),

  // File Upload

  uploadFile: async (fileOrBase64, filename = "upload") => {
    let fileData = fileOrBase64;

    // Convert a computer-selected File into a Base64 data URL
    if (fileOrBase64 instanceof File) {
      fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Failed to read image"));

        reader.readAsDataURL(fileOrBase64);
      });
    }

    return request("/upload", {
      method: "POST",
      body: JSON.stringify({
        fileData,
        fileName: filename,
      }),
    });
  },
};
