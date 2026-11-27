# ConnectUp — Instagram-Inspired Social Media Platform

> **Full-Stack College Project**: Built with **React + Vite** on the frontend and **Plain Node.js** (built-in `http` module only) on the backend.
> **No Express. No External Database (MongoDB/MySQL). No Caching (Redis).**

---

## 📌 Project Overview

**ConnectUp** is a functional social media platform inspired by Instagram with modern purple-pink branding. It is designed to be **beginner-friendly, clean, and easy to explain during a college viva evaluation**.

All data is stored in **in-memory JavaScript arrays and objects** (`posts = []`, `users = []`, etc.), and files are stored on the local filesystem (`/uploads/`).

---

## 🛠️ Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 18, Vite | UI components, routing, reactive state |
| **Routing** | React Router DOM | Client-side page navigation |
| **Styling** | Vanilla CSS (`index.css`) | Instagram design with purple-pink gradient accents |
| **Icons** | Lucide React | Clean, modern social media icons |
| **Backend** | Plain Node.js (`http`, `fs`, `path`, `url`) | Manual HTTP server, REST API routing, static file serving |
| **Data Storage** | In-Memory JavaScript Arrays | No database required; stores data in RAM during server run |
| **Media Storage** | Local Node Filesystem (`uploads/`) | Stores uploaded images and short video reels |

---

## 🚀 How to Run the Project Locally

### Step 1: Clone or Open the Workspace
Open terminal in the project directory:
```bash
cd "c:\Users\DELL\OneDrive\Desktop\BEE-2 (insta clone)"
```

### Step 2: Start the Backend Server (Port 3000)
Open a terminal window:
```bash
cd backend
npm start
```
*The server will start listening at `http://localhost:3000` with pre-loaded demo users and posts.*

### Step 3: Start the Frontend Application (Port 5173)
Open a **second** terminal window:
```bash
cd frontend
npm install
npm run dev
```
*Open your browser at `http://localhost:5173` to view ConnectUp.*

---

## 🔑 Quick Demo Login Accounts (For Viva Evaluation)

The app comes pre-loaded with realistic accounts so you can demonstrate features instantly without typing credentials every time:

| Username | Password | Account Type / Details |
|---|---|---|
| `demo_user` | `password123` | **Demo Student** (Public Account, follow demo) |
| `alex_design` | `password123` | **Alex Rivera** (UI/UX Designer, sample posts) |
| `sophia_codes` | `password123` | **Sophia Chen** (Software Dev, sample posts & reels) |
| `marcus_fit` | `password123` | **Marcus Vance** (Fitness Coach, active reels) |
| `elena_travels` | `password123` | **Elena Rostova** (🔒 **Private Account** for testing follow requests) |

You can also click **"Sign Up"** to create a brand new user on the fly.

---

## 📁 Project Architecture & File Structure

```text
BEE-2 (insta clone)/
├── backend/
│   ├── data.js           # In-memory arrays: users, posts, comments, stories, reels, messages
│   ├── server.js         # Plain Node.js HTTP server: manual routing, CORS, file upload handling
│   ├── uploads/          # Directory where user uploaded photos and videos are stored
│   └── package.json      # Backend scripts ("npm start")
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Common/         # Reusable Avatar, Button, Modal, Loader, EmptyState
│   │   │   ├── Navigation/     # Desktop Sidebar, Mobile Header, Mobile Nav
│   │   │   ├── Feed/           # PostCard, StoriesTray, SuggestedSidebar, CreatePostModal
│   │   │   ├── Stories/        # StoryViewer, CreateStoryModal
│   │   │   ├── Reels/          # ReelItem (video player & likes)
│   │   │   ├── Profile/        # ProfileHeader, PostGrid (3-col Instagram grid)
│   │   │   ├── Direct/         # ConversationList, ChatWindow (messaging)
│   │   │   └── Notifications/  # NotificationItem (with Accept/Delete follow requests)
│   │   ├── context/
│   │   │   ├── AuthContext.jsx   # Stores user session & login/logout state
│   │   │   ├── ToastContext.jsx  # Popup toast alerts
│   │   │   └── SocketContext.jsx # Real-time notification listener
│   │   ├── services/
│   │   │   └── api.js            # Centralized Fetch API client for backend endpoints
│   │   ├── pages/
│   │   │   ├── HomePage.jsx             # Main feed + stories + suggested accounts
│   │   │   ├── ExplorePage.jsx          # Popular photos + trending hashtags
│   │   │   ├── SearchPage.jsx           # Live search accounts and hashtags
│   │   │   ├── ReelsPage.jsx            # Vertical video feed
│   │   │   ├── MessagesPage.jsx         # Direct messaging split-view
│   │   │   ├── NotificationsPage.jsx    # Notifications & follow requests
│   │   │   ├── ProfilePage.jsx          # User profile with posts and saved tabs
│   │   │   ├── EditProfilePage.jsx      # Edit bio, avatar, and private account switch
│   │   │   ├── PrivacySettingsPage.jsx  # Private account toggle & pending requests
│   │   │   ├── LoginPage.jsx            # Sign in form + 1-click viva test buttons
│   │   │   └── RegisterPage.jsx         # Sign up form
│   │   ├── App.jsx             # React Router route definitions
│   │   ├── index.css           # Custom Instagram styles with ConnectUp branding
│   │   └── main.jsx            # React root mount
│   ├── vite.config.js          # Proxies /api and /uploads to port 3000
│   └── package.json
└── README.md
```

---

## 📡 REST API Endpoints Implemented

### Authentication
- `POST /api/auth/signup` — Registers a new user.
- `POST /api/auth/login` — Verifies credentials and creates a session token.
- `GET /api/auth/me` — Returns the current user from the session token.
- `POST /api/auth/logout` — Destroys the session.

### Posts & Feed
- `GET /api/posts` — Returns feed (followed users + own posts + public posts).
- `GET /api/posts/explore` — Returns explore posts sorted by likes.
- `POST /api/posts` — Creates a post with caption and images.
- `DELETE /api/posts/:id` — Deletes own post.
- `POST /api/posts/:id/like` — Likes or un-likes a post.
- `GET /api/posts/:id/comments` — Returns comments for a post.
- `POST /api/posts/:id/comments` — Adds a new comment.
- `POST /api/posts/:id/save` — Saves/bookmarks post for the user.
- `POST /api/posts/:id/report` — Reports post for community review.

### Users & Follow System
- `GET /api/users/search?q=` — Searches users and hashtags.
- `GET /api/users/suggested` — Suggested users to follow.
- `GET /api/users/:username` — Fetches user profile.
- `GET /api/users/:username/posts` — Returns user's posts (respects private accounts).
- `GET /api/users/:username/saved` — Returns user's saved posts.
- `PATCH /api/users/me` — Updates name, bio, avatar.
- `PATCH /api/users/me/privacy` — Toggles private/public mode.
- `POST /api/users/:id/follow` — Follows user or creates request if target is private.
- `DELETE /api/users/:id/follow` — Unfollows user.
- `GET /api/follow-requests` — Lists pending follow requests.
- `PATCH /api/follow-requests/:id` — Accepts or rejects follow request.

### Stories & Reels
- `GET /api/stories` — Returns active stories (< 24 hours old).
- `POST /api/stories` — Creates a story image.
- `POST /api/stories/:id/view` — Tracks story view.
- `GET /api/reels` — Returns short video reels feed.
- `POST /api/reels` — Uploads a new reel.
- `POST /api/reels/:id/like` — Likes a reel.
- `POST /api/reels/:id/comments` — Comments on a reel.

### Direct Messaging & Notifications
- `GET /api/notifications` — Fetches notifications.
- `PATCH /api/notifications/read-all` — Marks all notifications as read.
- `GET /api/conversations` — Lists user's conversations.
- `GET /api/conversations/:id/messages` — Fetches message history.
- `POST /api/conversations/:id/messages` — Sends a message.

### File Uploads
- `POST /api/upload` — Saves uploaded photo/video to `/uploads/` and returns URL.

---

## 🎓 College Viva Preparation Guide

### Q1: Why did you not use Express? How does the backend work?
> **Answer**: Express is a third-party framework that wraps Node.js. In this project, we used plain Node.js with the built-in `http` module (`http.createServer((req, res) => { ... })`). Every incoming HTTP request emits a `req` (IncomingMessage stream) and a `res` (ServerResponse). We inspect `req.method` (`GET`, `POST`, `DELETE`) and `req.url` (path) manually using standard `if-else` blocks and send back JSON using `res.writeHead()` and `res.end(JSON.stringify(data))`.

### Q2: How is data stored without a database? What are the limitations?
> **Answer**: All data is stored in in-memory JavaScript arrays (`users = []`, `posts = []`, `comments = []`, etc.) inside `data.js`.
> **Limitations**:
> 1. **Persistence**: When the server stops or restarts, RAM is cleared and data resets to the initial seed arrays.
> 2. **Scalability**: All data occupies RAM; this is ideal for college projects, prototypes, and learning, but production apps use databases like PostgreSQL or MongoDB for disk persistence.
> 3. **Filesystem vs RAM**: Files uploaded to the `/uploads/` folder stay on the hard drive, but in-memory post references reset on server restart.

### Q3: How does React communicate with the plain Node.js server?
> **Answer**: The frontend uses the browser's native `fetch()` API wrapped cleanly in `src/services/api.js`. Vite's development server on port 5173 has a proxy configured in `vite.config.js` that forwards any request starting with `/api` or `/uploads` to `http://localhost:3000`.

### Q4: How does authentication work without external libraries?
> **Answer**: When a user registers or logs in, the backend checks credentials in the `users` array. If valid, a unique session token is created (`token-timestamp-id`) and stored in the `sessions` array. The frontend stores this token in `localStorage` and includes it in the HTTP header: `Authorization: Bearer <token>`. The backend inspects this header to know who the logged-in user is.

### Q5: How do Private Accounts and Follow Requests work?
> **Answer**: Each user object has an `isPrivate: boolean` flag.
> - If an account is public, clicking "Follow" immediately adds the follower to `user.followers`.
> - If an account is private, clicking "Follow" creates a record in `followRequests = []` and sends a notification. The target user can click "Confirm" or "Delete" in their Notifications or Privacy Settings to accept or reject.
> - If a viewer is not an approved follower of a private account, the backend filters out their posts, showing the "This account is private" lock screen.

### Q6: How do Stories expire after 24 hours?
> **Answer**: When fetching stories in `GET /api/stories`, the backend checks the story's `createdAt` timestamp against `Date.now()`. If `(Date.now() - storyTime) > 24 * 3600 * 1000` (86,400,000 milliseconds), the story is automatically omitted from the response.

### Q7: Which React hooks did you use and why?
> - `useState`: Manages local component state (e.g., liked status, comment input text, active tab).
> - `useEffect`: Fetches data from the backend when a page or component mounts, or when parameters change.
> - `useContext`: Shares global state (`AuthContext` for user login/token, `ThemeContext` for light/dark theme, `ToastContext` for alerts) across all components without prop drilling.
> - `useParams`: Reads dynamic URL parameters (e.g., `username` from `/profile/:username`).
> - `useNavigate`: Programmatically redirects the user after login, signup, or post creation.

### Q8: Where do posted pictures go, and how do you see them?
> **Answer**:
> 1. **On Disk**: When you upload an image file, it is parsed by the plain Node.js server and saved to the hard drive in `backend/uploads/`. It is served via static file serving (`/uploads/<filename>`).
> 2. **In Server Memory**: The post metadata (caption, image URL, author ID, timestamps, likes, comments) is stored in the `posts = [...]` in-memory array inside `backend/data.js` or `backend/server.js`.
> 3. **In the Web UI**:
>    - **Home Feed (`/`)**: As soon as you click "Share Post", the post is prepended to the top of the feed (`posts.unshift(newPost)`) so you immediately see it first.
>    - **User Profile (`/profile/:username`)**: Clicking "Profile" in the sidebar displays your 3-column photo grid under the **Posts** tab.
>    - **Post Destination Banner**: The Create Post dialog explicitly includes an informational banner: *"Where does this post go? It will appear at the top of the Home Feed and under the Posts tab on your Profile."*

### Q9: How does the Dark Theme work?
> **Answer**: ConnectUp uses CSS custom properties (`--bg-primary`, `--text-primary`, `--border-color`) defined in `src/index.css`. The `ThemeContext` toggles a `data-theme="dark"` attribute on `document.documentElement` and remembers your choice in `localStorage`. Clicking the Dark Theme button in the sidebar or privacy settings immediately switches the entire app without a page reload.

### Q10: How does Gender, Avatar, and Age selection work during Sign Up?
> **Answer**:
> - **Gender**: Users can choose **Female**, **Male**, or **Other / Neutral**.
> - **Avatar**: ConnectUp provides 5 clickable profile presets that auto-suggest according to gender, plus a **Camera** upload button (`<input type="file" accept="image/*">`) so users can upload their own photo.
> - **Age**: An age input (`min="13"`) ensures compliance and stores the age in the user profile.

---

## 🏆 Summary Checklist for Evaluators

- [x] **No Express**: Plain Node.js `http` module used exclusively.
- [x] **No Database**: Plain JavaScript in-memory arrays and objects.
- [x] **Frontend**: React + Vite + React Router.
- [x] **Clean Instagram Design**: Original ConnectUp branding with purple-pink gradient.
- [x] **Dark Theme**: One-click toggle in sidebar, header, and settings.
- [x] **Custom Avatars & Age**: Gender dropdown, custom picture upload, avatar presets, and age input.
- [x] **Transparent Posting**: Clear explanation and UI destination for posted photos.
- [x] **Working Features**:
  - Sign Up & Login (with clean navigation between existing/new accounts)
  - Home Feed with like/unlike and comments
  - Multi-image Posts
  - 24-hour Story Tray & Story Viewer with view counting
  - Short Video Reels Feed with play/pause and likes
  - User Profiles (Posts, Saved tabs, followers/following counts)
  - Follow System & Private Accounts (Follow Requests approval)
  - Explore Page & Search with Trending Hashtags
  - Direct Messaging Inbox & Chat
  - Account Privacy Settings
- [x] **Beginner-Friendly**: Clean, readable code that any student can explain in under 5 minutes.
