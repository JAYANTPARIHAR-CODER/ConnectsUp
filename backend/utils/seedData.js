const { generateSalt, hashPassword, generateId } = require('./crypto');
const fs = require('fs');
const path = require('path');

/**
 * Populates the in-memory store with realistic demo data on startup.
 * @param {import('../dataStore')} store 
 */
function seedDatabase(store) {
  console.log('[Seed] Initializing demo users and content in memory...');

  // Demo password for all seed accounts
  const demoSalt = generateSalt();
  const demoHash = hashPassword('password123', demoSalt);

  // 1. Create Users
  const alex = {
    id: 'user-alex',
    username: 'alex_design',
    name: 'Alex Rivera',
    email: 'alex@connectup.dev',
    passwordHash: demoHash,
    salt: demoSalt,
    bio: 'UI/UX Designer & Mobile Architect 🎨 | Minimalist aesthetics & code.',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    isPrivate: false,
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
  };

  const sophia = {
    id: 'user-sophia',
    username: 'sophia_codes',
    name: 'Sophia Chen',
    email: 'sophia@connectup.dev',
    passwordHash: demoHash,
    salt: demoSalt,
    bio: 'Software engineer building web apps 💻 | Coffee lover ☕ | Open Source.',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
    isPrivate: false,
    createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
  };

  const marcus = {
    id: 'user-marcus',
    username: 'marcus_fit',
    name: 'Marcus Vance',
    email: 'marcus@connectup.dev',
    passwordHash: demoHash,
    salt: demoSalt,
    bio: 'Fitness & Health Coach 💪 | Transforming lifestyles | Daily tips & habits.',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    isPrivate: false,
    createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
  };

  const elena = {
    id: 'user-elena',
    username: 'elena_travels',
    name: 'Elena Rostova',
    email: 'elena@connectup.dev',
    passwordHash: demoHash,
    salt: demoSalt,
    bio: 'Travel Journalist ✈️ | 42 countries and counting 🌍 | Private journal account 🔒',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
    isPrivate: true, // Private account to demonstrate follow requests!
    createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
  };

  const demoUser = {
    id: 'user-demo',
    username: 'demo_user',
    name: 'ConnectUp Explorer',
    email: 'demo@connectup.dev',
    passwordHash: demoHash,
    salt: demoSalt,
    bio: 'Welcome to ConnectUp! Testing full-stack Instagram clone with plain Node.js backend. 🚀',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80',
    isPrivate: false,
    createdAt: new Date().toISOString(),
  };

  [alex, sophia, marcus, elena, demoUser].forEach(u => store.addUser(u));

  // 2. Setup Follows
  // demoUser follows alex and sophia
  store.addFollow(demoUser.id, alex.id);
  store.addFollow(demoUser.id, sophia.id);
  // sophia and alex follow each other
  store.addFollow(sophia.id, alex.id);
  store.addFollow(alex.id, sophia.id);
  // marcus follows demoUser
  store.addFollow(marcus.id, demoUser.id);

  // demoUser has a pending request to elena (since elena is private)
  store.addFollow(demoUser.id, elena.id);

  // marcus has sent a follow request to demoUser if demoUser was private, or marcus requested elena
  store.addFollow(marcus.id, elena.id);

  // 3. Create Posts
  const post1 = store.createPost({
    userId: alex.id,
    caption: 'Clean workspace setup for a productive week. Working on a brand new design system for ConnectUp! ✨ #workspace #design #minimalism #tech',
    images: [
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=80',
      'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1000&q=80'
    ],
  });

  const post2 = store.createPost({
    userId: sophia.id,
    caption: 'Nothing beats early morning coffee while solving algorithmic puzzles. ☕💻 Happy coding everyone! #developer #react #nodejs #codinglife',
    images: [
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1000&q=80'
    ],
  });

  const post3 = store.createPost({
    userId: marcus.id,
    caption: 'Consistency is what transforms average into excellence. 30 minutes every day beats 3 hours once a week. Get after it! 🔥💪 #fitness #motivation #discipline',
    images: [
      'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1000&q=80'
    ],
  });

  const post4 = store.createPost({
    userId: elena.id,
    caption: 'Sunset over the Amalfi Coast. Still feels like a dream. 🇮🇹⛵ #travel #italy #wanderlust #views',
    images: [
      'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1000&q=80'
    ],
  });

  // Likes on posts
  store.toggleLikePost(post1.id, demoUser.id);
  store.toggleLikePost(post1.id, sophia.id);
  store.toggleLikePost(post1.id, marcus.id);
  store.toggleLikePost(post2.id, demoUser.id);
  store.toggleLikePost(post2.id, alex.id);
  store.toggleLikePost(post3.id, alex.id);

  // Save post1 for demoUser
  store.toggleSavePost(post1.id, demoUser.id);

  // Comments
  store.addComment(post1.id, sophia.id, 'Love the keyboard! Which mechanical switches are you using?');
  store.addComment(post1.id, alex.id, 'Thanks Sophia! It has lubed tactile Gateron Browns 👌');
  store.addComment(post2.id, alex.id, '100% agreed! Fresh coffee makes debugging 10x faster.');
  store.addComment(post3.id, demoUser.id, 'Needed to hear this today. Hitting the gym right now!');

  // 4. Create Active Stories (< 24h old)
  store.addStory(alex.id, 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=800&q=80');
  store.addStory(sophia.id, 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80');
  store.addStory(marcus.id, 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80');

  // 5. Create Sample Reels
  // High reliability public sample mp4 clips
  const reel1 = store.addReel(
    sophia.id,
    'https://assets.mixkit.co/videos/preview/mixkit-hands-typing-on-a-laptop-keyboard-42474-large.mp4',
    'Coding flow state in React ⚡🚀 #coding #developer #tech'
  );
  store.toggleLikeReel(reel1.id, demoUser.id);
  store.addReelComment(reel1.id, alex.id, 'Super satisfying keyboard sounds!');

  const reel2 = store.addReel(
    marcus.id,
    'https://assets.mixkit.co/videos/preview/mixkit-young-man-training-with-dumbbells-in-a-gym-44161-large.mp4',
    'Upper body superset routine. Save this for your next push day! 💪🔥 #workout #gym #fitness'
  );
  store.toggleLikeReel(reel2.id, demoUser.id);

  const reel3 = store.addReel(
    alex.id,
    'https://assets.mixkit.co/videos/preview/mixkit-graphic-designer-working-on-a-tablet-41974-large.mp4',
    'Drafting modern UI gradients and glassmorphism cards ✨ #design #uiux'
  );

  // 6. Direct Messaging (Conversation between demoUser and Sophia, and Alex)
  const conv1 = store.getOrCreateConversation(demoUser.id, sophia.id);
  store.addMessage(conv1.id, sophia.id, 'Hey! Welcome to ConnectUp! How do you like the platform so far?');
  store.addMessage(conv1.id, demoUser.id, 'Hey Sophia! It looks super clean, love the purple-pink gradient accents!');
  store.addMessage(conv1.id, sophia.id, 'Awesome! Feel free to upload some posts and check out the Reels feed too.');

  const conv2 = store.getOrCreateConversation(demoUser.id, alex.id);
  store.addMessage(conv2.id, alex.id, 'Hey there! Did you get a chance to see my latest UI design post?');

  // 7. Seed Notifications for demoUser
  store.createNotification({
    recipientId: demoUser.id,
    senderId: marcus.id,
    type: 'follow',
    refId: marcus.id,
    text: 'started following you',
  });
  store.createNotification({
    recipientId: demoUser.id,
    senderId: sophia.id,
    type: 'message',
    refId: conv1.id,
    text: 'sent you a direct message',
  });

  console.log('[Seed] Database initialized successfully.');
}

module.exports = { seedDatabase };
