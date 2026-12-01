require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Post = require("../models/Post");

const interests = ["Technology", "Programming", "Design", "Photography", "Fitness", "Travel", "Gaming", "Music", "Education"];
const first = ["Aarav", "Maya", "Rohan", "Anaya", "Kabir", "Isha", "Arjun", "Zara", "Neel", "Tara", "Dev", "Meera", "Kian", "Sana", "Reyansh", "Nina", "Vihaan", "Aditi", "Ishaan", "Riya"];
const last = ["Sharma", "Patel", "Kapoor", "Rao", "Mehta", "Singh", "Nair", "Das", "Khan", "Joshi"];
const photos = ["photo-1535713875002-d1d0cf377fde", "photo-1494790108377-be9c29b29330", "photo-1500648767791-00dcc994a43e", "photo-1534528741775-53994a69daeb"];
const captions = ["Little moments from this week ✨ #life", "Making time for what inspires me. #creative", "A new perspective every day 📷 #explore", "Learning, building, and sharing along the way. #community"];
const demoPassword = "ConnectUpDemo2026!";
const dryRun = process.argv.includes("--dry-run");
const apply = process.argv.includes("--apply");

async function main() {
  if (!dryRun && !apply) throw new Error("Choose --dry-run or --apply. No changes are made by default.");
  if (dryRun) {
    console.log("Dry run: would create up to 100 synthetic users, about 400 follow edges, and demo posts. No database connection or writes.");
    return;
  }
  await connectDB();
  const users = [];
  let created = 0; let skipped = 0;
  for (let i = 0; i < 100; i++) {
    const username = `connectup_demo_${String(i + 1).padStart(3, "0")}`;
    const email = `${username}@example.com`;
    let user = await User.findOne({ $or: [{ username }, { email }] });
    if (user) { skipped++; if (!user.isDemoUser) console.warn(`Skipped existing non-demo account ${username}`); users.push(user); continue; }
    const interest = [interests[i % interests.length], interests[(i * 3 + 2) % interests.length]];
    user = await User.create({ username, email, password: demoPassword,
      name: `${first[i % first.length]} ${last[Math.floor(i / 10) % last.length]}`,
      bio: `Sharing ${interest.join(" and ").toLowerCase()} with the ConnectUp community.`,
      avatar: `https://images.unsplash.com/${photos[i % photos.length]}?auto=format&fit=crop&w=400&q=80`,
      isPrivate: i % 4 === 0, interests: interest, isDemoUser: true });
    users.push(user); created++;
  }
  const demoUsers = users.filter((user) => user.isDemoUser);
  let edges = 0;
  for (let i = 0; i < demoUsers.length; i++) {
    // Four directed edges per account, yielding ~400 connected relationships.
    for (const offset of [1, 3, 7, 11]) {
      const target = demoUsers[(i + offset) % demoUsers.length];
      const result = await Promise.all([
        User.updateOne({ _id: demoUsers[i]._id }, { $addToSet: { following: target._id } }),
        User.updateOne({ _id: target._id }, { $addToSet: { followers: demoUsers[i]._id } }),
      ]);
      if (result.some((entry) => entry.modifiedCount)) edges++;
    }
  }
  let postsCreated = 0;
  for (let i = 0; i < demoUsers.length; i += 5) {
    const owner = demoUsers[i];
    const exists = await Post.exists({ userId: owner._id, isDemoPost: true });
    if (exists) continue;
    await Post.create({ userId: owner._id, caption: `${captions[i % captions.length]} #ConnectUp`,
      images: [`https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1000&q=80`], isDemoPost: true });
    postsCreated++;
  }
  console.log(JSON.stringify({ created, skipped, demoAccounts: demoUsers.length, followEdgesAdded: edges, postsCreated, demoLoginPassword: demoPassword }, null, 2));
  await mongoose.disconnect();
}
main().catch(async (error) => { console.error(error); await mongoose.disconnect().catch(() => {}); process.exitCode = 1; });
