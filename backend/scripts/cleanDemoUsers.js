require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Post = require("../models/Post");
const FollowRequest = require("../models/FollowRequest");

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const apply = process.argv.includes("--apply");
  if (!dryRun && !apply) throw new Error("Choose --dry-run or --apply. No changes are made by default.");
  await connectDB();
  const demoIds = await User.distinct("_id", { isDemoUser: true });
  const posts = await Post.countDocuments({ isDemoPost: true, userId: { $in: demoIds } });
  const requests = await FollowRequest.countDocuments({ $or: [{ followerId: { $in: demoIds } }, { targetUserId: { $in: demoIds } }] });
  console.log(JSON.stringify({ mode: dryRun ? "dry-run" : "apply", demoUsers: demoIds.length, demoPosts: posts, relatedFollowRequests: requests }, null, 2));
  if (!dryRun && demoIds.length) {
    await Post.deleteMany({ isDemoPost: true, userId: { $in: demoIds } });
    await FollowRequest.deleteMany({ $or: [{ followerId: { $in: demoIds } }, { targetUserId: { $in: demoIds } }] });
    await User.updateMany({}, { $pull: { followers: { $in: demoIds }, following: { $in: demoIds }, closeFriends: { $in: demoIds } } });
    await User.deleteMany({ _id: { $in: demoIds }, isDemoUser: true });
    console.log("Deleted only explicitly marked demo users and demo posts; removed their IDs from remaining relationship arrays.");
  }
  await mongoose.disconnect();
}
main().catch(async (error) => { console.error(error); await mongoose.disconnect().catch(() => {}); process.exitCode = 1; });
