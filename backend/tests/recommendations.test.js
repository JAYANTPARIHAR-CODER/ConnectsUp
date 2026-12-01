const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_WEIGHTS, scoreCandidate, rankCandidates } = require("../utils/recommendations");

const viewer = {
  _id: "viewer",
  following: ["rahul", "priya"],
  followers: ["follower-a", "follower-b"],
  interests: ["Design", "Photography"],
};

test("counts shared followers as mutual connections", () => {
  const result = scoreCandidate(viewer, {
    _id: "candidate",
    followers: ["follower-a", "follower-b", "unrelated"],
    following: [],
    interests: [],
  });

  assert.equal(result.mutualFollowersCount, 2);
  assert.equal(result.score, 2 * DEFAULT_WEIGHTS.mutualFollower);
});

test("boosts a candidate followed by the viewer's existing connections", () => {
  const result = scoreCandidate(viewer, {
    _id: "karan",
    followers: ["rahul", "priya"],
    following: [],
    interests: [],
  });

  assert.equal(result.followedByFollowingCount, 2);
  assert.equal(result.score, DEFAULT_WEIGHTS.friendOfFriend);
  assert.equal(result.reason, "Followed by 2 people you follow");
});

test("adds one shared-interest weight per distinct case-insensitive interest", () => {
  const result = scoreCandidate(viewer, {
    _id: "designer",
    followers: [],
    following: [],
    interests: ["design", "Design", "Photography", "Gaming"],
  });

  assert.deepEqual(result.sharedInterests, ["design", "Photography"]);
  assert.equal(result.score, 2 * DEFAULT_WEIGHTS.sharedInterest);
});

test("scores shared following accounts and candidates who follow the viewer", () => {
  const result = scoreCandidate(viewer, {
    _id: "candidate",
    followers: [],
    following: ["rahul", "priya", "viewer"],
    interests: [],
  });

  assert.equal(result.sharedFollowingCount, 2);
  assert.equal(result.followsYou, true);
  assert.equal(result.score, 2 * DEFAULT_WEIGHTS.sharedFollowing + DEFAULT_WEIGHTS.followsYou);
});

test("candidates with more relevant connections score and rank higher", () => {
  const oneMutual = {
    _id: "a-one-mutual",
    followers: ["follower-a"],
    following: [],
    interests: [],
  };
  const twoMutual = {
    _id: "z-two-mutual",
    followers: ["follower-a", "follower-b"],
    following: [],
    interests: [],
  };

  const ranked = rankCandidates(viewer, [oneMutual, twoMutual]);
  assert.equal(ranked[0].candidate._id, "z-two-mutual");
  assert.equal(ranked[0].score, 40);
  assert.equal(ranked[1].score, 20);
});

test("excludes self, already-followed users, pending requests, and duplicate candidates", () => {
  const ranked = rankCandidates(viewer, [
    { _id: "viewer", followers: [], following: [], interests: [] },
    { _id: "rahul", followers: [], following: [], interests: [] },
    { _id: "pending-user", followers: [], following: [], interests: [] },
    { _id: "eligible", followers: [], following: [], interests: [] },
    { _id: "eligible", followers: [], following: [], interests: [] },
  ], { pendingIds: ["pending-user"] });

  assert.deepEqual(ranked.map(({ candidate }) => candidate._id), ["eligible"]);
});

test("sorts by score regardless of username or input order, with stable ID tie-breaks", () => {
  const candidates = [
    { _id: "id-z", username: "aaa_username", followers: ["follower-a", "follower-b"], following: [], interests: [] },
    { _id: "id-b", username: "zzz_username", followers: [], following: [], interests: ["Design"] },
    { _id: "id-a", username: "zzz_username_2", followers: [], following: [], interests: ["Design"] },
  ];

  const ranked = rankCandidates(viewer, candidates);
  assert.deepEqual(ranked.map(({ candidate }) => candidate._id), ["id-z", "id-a", "id-b"]);
  assert.deepEqual(ranked.map(({ score }) => score), [40, 15, 15]);
});

test("handles a new account with no interests or social graph", () => {
  const newAccount = { _id: "new", following: [], followers: [], interests: [] };
  const ranked = rankCandidates(newAccount, [
    { _id: "fallback-b", followers: [], following: [], interests: [] },
    { _id: "fallback-a", followers: [], following: [], interests: [] },
  ]);

  assert.deepEqual(ranked.map(({ candidate }) => candidate._id), ["fallback-a", "fallback-b"]);
  assert.deepEqual(ranked.map(({ score }) => score), [0, 0]);
});

test("scales mutual connection scores for accounts with many followers", () => {
  const followerIds = Array.from({ length: 100 }, (_, i) => `follower-${i}`);
  const result = scoreCandidate(
    { _id: "viewer", following: [], followers: followerIds, interests: [] },
    { _id: "candidate", following: [], followers: followerIds, interests: [] },
  );

  assert.equal(result.mutualFollowersCount, 100);
  assert.equal(result.score, 100 * DEFAULT_WEIGHTS.mutualFollower);
});

test("returns no recommendations when there are no eligible candidate records", () => {
  const current = { _id: "viewer", following: ["followed"], followers: [], interests: [] };
  const records = [
    { _id: "followed", following: [], followers: [], interests: [] },
    { _id: "pending", following: [], followers: [], interests: [] },
  ];

  assert.deepEqual(rankCandidates(current, records, { pendingIds: ["pending"] }), []);
  // Stale graph references do not manufacture records for deleted users.
  assert.deepEqual(rankCandidates({ ...current, following: ["deleted-user"] }, []), []);
});
