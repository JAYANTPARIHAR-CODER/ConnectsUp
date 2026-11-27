const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    // Post on which the comment was created
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
    },

    // User who created the comment
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Comment text
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    // Reference to parent comment (for replies)
    parentComment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },

    // Users who liked this comment
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  },
);

// Find comments belonging to a post
commentSchema.index({ post: 1, createdAt: -1 });

// Find replies to a particular comment
commentSchema.index({ parentComment: 1 });

const Comment = mongoose.model("Comment", commentSchema);

module.exports = Comment;
