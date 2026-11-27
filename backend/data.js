/**
 * ConnectUp — In-Memory Data Storage
 * 
 * COLLEGE VIVA EXPLANATION:
 * This file acts as our in-memory database using plain JavaScript arrays.
 * Since we are not using MongoDB or SQL, data is stored in RAM during the
 * server run. When the server restarts, this initial seed data is loaded.
 */

// 1. Initial Users Array
const users = [
  {
    id: 'user-1',
    username: 'alex_design',
    name: 'Alex Rivera',
    email: 'alex@connectup.com',
    password: 'password123',
    age: 24,
    gender: 'female',
    bio: 'UI/UX Designer & Mobile Architect 🎨 | Minimalist aesthetics & code.',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    isPrivate: false,
    followers: ['user-2', 'user-demo'],
    following: ['user-2'],
    savedPosts: ['post-2'],
  },
  {
    id: 'user-2',
    username: 'sophia_codes',
    name: 'Sophia Chen',
    email: 'sophia@connectup.com',
    password: 'password123',
    age: 22,
    gender: 'female',
    bio: 'Full-Stack Developer building cool web apps 💻 | Coffee enthusiast ☕',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
    isPrivate: false,
    followers: ['user-1', 'user-demo'],
    following: ['user-1'],
    savedPosts: [],
  },
  {
    id: 'user-3',
    username: 'marcus_fit',
    name: 'Marcus Vance',
    email: 'marcus@connectup.com',
    password: 'password123',
    age: 26,
    gender: 'male',
    bio: 'Fitness & Health Coach 💪 | Transforming lifestyles one day at a time.',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    isPrivate: false,
    followers: ['user-demo'],
    following: ['user-demo'],
    savedPosts: [],
  },
  {
    id: 'user-4',
    username: 'elena_travels',
    name: 'Elena Rostova',
    email: 'elena@connectup.com',
    password: 'password123',
    age: 25,
    gender: 'female',
    bio: 'Travel Journalist ✈️ | 42 countries and counting 🌍 | Private account 🔒',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
    isPrivate: true, // Demonstrates private account feature!
    followers: [],
    following: [],
    savedPosts: [],
  },
  {
    id: 'user-demo',
    username: 'demo_user',
    name: 'Demo Student',
    email: 'demo@connectup.com',
    password: 'password123',
    age: 21,
    gender: 'male',
    bio: 'CSE Student presenting ConnectUp project! Built with React & Plain Node.js. 🚀',
    avatar: '/avatars/user-avatar-custom.png',
    isPrivate: false,
    followers: ['user-3'],
    following: ['user-1', 'user-2', 'user-3'],
    savedPosts: ['post-1'],
  },
];

// 2. Active Sessions Array: stores { token, userId }
const sessions = [];

// 3. Posts Array
const posts = [
  {
    id: 'post-1',
    userId: 'user-1',
    caption: 'Clean workspace setup for a productive week. Working on a brand new design system for ConnectUp! ✨ #workspace #design #minimalism',
    images: [
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1000&q=80'
    ],
    likes: ['user-demo', 'user-2', 'user-3'],
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(), // 4 hours ago
  },
  {
    id: 'post-2',
    userId: 'user-2',
    caption: 'Nothing beats early morning coffee while debugging algorithms. ☕💻 Happy coding everyone! #developer #react #nodejs #codinglife',
    images: [
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1000&q=80'
    ],
    likes: ['user-demo', 'user-1'],
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(), // 8 hours ago
  },
  {
    id: 'post-3',
    userId: 'user-3',
    caption: 'Consistency is what transforms average into excellence. 30 minutes every day beats 3 hours once a week. Get after it! 🔥💪 #fitness #motivation',
    images: [
      'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1000&q=80'
    ],
    likes: ['user-1'],
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(), // 12 hours ago
  },
  {
    id: 'post-4',
    userId: 'user-4',
    caption: 'Sunset over the Amalfi Coast. Still feels like a dream. 🇮🇹⛵ #travel #italy #wanderlust',
    images: [
      'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1000&q=80'
    ],
    likes: ['user-demo'],
    createdAt: new Date(Date.now() - 3600000 * 20).toISOString(),
  },
];

// 4. Comments Array
const comments = [
  {
    id: 'c-1',
    postId: 'post-1',
    userId: 'user-2',
    text: 'Love the setup! What keyboard is that?',
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
  {
    id: 'c-2',
    postId: 'post-1',
    userId: 'user-1',
    text: 'Thanks Sophia! It is a custom mechanical board with Gateron Browns 👌',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'c-3',
    postId: 'post-2',
    userId: 'user-1',
    text: 'Totally agreed! A fresh brew makes everything run faster.',
    createdAt: new Date(Date.now() - 3600000 * 7).toISOString(),
  },
  {
    id: 'c-4',
    postId: 'post-3',
    userId: 'user-demo',
    text: 'Needed this motivation today. Hitting the workout right now! 🔥',
    createdAt: new Date(Date.now() - 3600000 * 11).toISOString(),
  },
];

// 5. Stories Array (image stories, auto-filtered if older than 24h)
const stories = [
  {
    id: 'story-1',
    userId: 'user-1',
    image: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=800&q=80',
    views: ['user-demo'],
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'story-2',
    userId: 'user-2',
    image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80',
    views: [],
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: 'story-3',
    userId: 'user-3',
    image: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80',
    views: [],
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
  },
];

// 6. Reels Array (short videos)
const reels = [
  {
    id: 'reel-1',
    userId: 'user-2',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-hands-typing-on-a-laptop-keyboard-42474-large.mp4',
    caption: 'Coding flow state with React & plain Node.js ⚡🚀 #coding #developer #tech',
    likes: ['user-demo', 'user-1'],
    comments: [
      { id: 'rc-1', userId: 'user-1', text: 'Clean and satisfying flow!', createdAt: new Date().toISOString() },
    ],
    createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
  {
    id: 'reel-2',
    userId: 'user-3',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-young-man-training-with-dumbbells-in-a-gym-44161-large.mp4',
    caption: 'Quick upper body superset routine. Save this for your next gym session! 💪🔥 #fitness #gym',
    likes: ['user-demo'],
    comments: [],
    createdAt: new Date(Date.now() - 3600000 * 10).toISOString(),
  },
  {
    id: 'reel-3',
    userId: 'user-1',
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-graphic-designer-working-on-a-tablet-41974-large.mp4',
    caption: 'Crafting vibrant UI gradients and minimalist cards ✨ #design #uiux',
    likes: ['user-demo', 'user-2'],
    comments: [],
    createdAt: new Date(Date.now() - 3600000 * 14).toISOString(),
  },
];

// 7. Follow Requests Array (for private accounts)
const followRequests = [
  {
    id: 'req-1',
    followerId: 'user-demo',
    targetUserId: 'user-4', // requested Elena who is private
    createdAt: new Date().toISOString(),
  },
];

// 8. Notifications Array
const notifications = [
  {
    id: 'notif-1',
    recipientId: 'user-demo',
    senderId: 'user-3',
    type: 'follow',
    text: 'started following you',
    isRead: false,
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'notif-2',
    recipientId: 'user-demo',
    senderId: 'user-1',
    type: 'like',
    text: 'liked your comment',
    isRead: true,
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
];

// 9. Conversations and Direct Messages
const conversations = [
  {
    id: 'conv-1',
    user1: 'user-demo',
    user2: 'user-2', // Sophia
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'conv-2',
    user1: 'user-demo',
    user2: 'user-1', // Alex
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
  },
];

const messages = [
  {
    id: 'm-1',
    conversationId: 'conv-1',
    senderId: 'user-2',
    text: 'Hey! Welcome to ConnectUp! How do you like the platform so far?',
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
  {
    id: 'm-2',
    conversationId: 'conv-1',
    senderId: 'user-demo',
    text: 'Hey Sophia! It looks clean, love the purple-pink gradient accents!',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'm-3',
    conversationId: 'conv-1',
    senderId: 'user-2',
    text: 'Awesome! Feel free to create new posts or try out the Reels feed.',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'm-4',
    conversationId: 'conv-2',
    senderId: 'user-1',
    text: 'Hey! Did you check out my latest design post on the feed?',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
];

// Export all in-memory arrays
module.exports = {
  users,
  sessions,
  posts,
  comments,
  stories,
  reels,
  followRequests,
  notifications,
  conversations,
  messages,
};
