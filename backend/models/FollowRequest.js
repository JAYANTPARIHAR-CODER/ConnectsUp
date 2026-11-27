const mongoose = require("mongoose");

const followRequestSchema = new mongoose.Schema(
  {
    followerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    targetUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

// Prevent duplicate pending requests
followRequestSchema.index({ followerId: 1, targetUserId: 1 }, { unique: true });

module.exports = mongoose.model("FollowRequest", followRequestSchema);
