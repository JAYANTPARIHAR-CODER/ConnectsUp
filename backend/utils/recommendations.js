const DEFAULT_WEIGHTS = Object.freeze({
  friendOfFriend: 100,
  mutualFollower: 20,
  sharedFollowing: 10,
  followsYou: 5,
  sharedInterest: 15,
});

const ids = (values = []) => new Set(values.map((value) => String(value?._id || value)));

function scoreCandidate(currentUser, candidate, weights = DEFAULT_WEIGHTS) {
  const viewerId = String(currentUser._id || currentUser.id);
  const viewerFollowing = ids(currentUser.following);
  const viewerFollowers = ids(currentUser.followers);
  const candidateFollowing = ids(candidate.following);
  const candidateFollowers = ids(candidate.followers);
  const viewerInterests = new Set((currentUser.interests || []).map((v) => v.toLowerCase()));
  const candidateInterests = new Map();
  for (const interest of candidate.interests || []) {
    const normalized = interest.toLowerCase();
    if (viewerInterests.has(normalized) && !candidateInterests.has(normalized)) {
      candidateInterests.set(normalized, interest);
    }
  }

  const friendOfFriend = [...viewerFollowing].some((id) => candidateFollowers.has(id));
  const followedByFollowingCount = [...viewerFollowing].filter((id) => candidateFollowers.has(id)).length;
  const mutualFollowersCount = [...viewerFollowers].filter((id) => candidateFollowers.has(id)).length;
  const sharedFollowingCount = [...viewerFollowing].filter((id) => candidateFollowing.has(id)).length;
  const followsYou = candidateFollowing.has(viewerId);
  const sharedInterests = [...candidateInterests.values()];
  const score = Number(friendOfFriend) * weights.friendOfFriend +
    mutualFollowersCount * weights.mutualFollower +
    sharedFollowingCount * weights.sharedFollowing +
    Number(followsYou) * weights.followsYou +
    sharedInterests.length * weights.sharedInterest;

  let reason = "Suggested for you";
  if (followedByFollowingCount) reason = `Followed by ${followedByFollowingCount} ${followedByFollowingCount === 1 ? "person" : "people"} you follow`;
  else if (sharedInterests.length) reason = `You both like ${sharedInterests.slice(0, 2).join(" and ")}`;
  else if (sharedFollowingCount) reason = `You both follow ${sharedFollowingCount} ${sharedFollowingCount === 1 ? "account" : "accounts"}`;
  else if (followsYou) reason = "Follows you";

  return { score, mutualFollowersCount, followedByFollowingCount, sharedFollowingCount, sharedInterests, followsYou, reason };
}

function rankCandidates(currentUser, candidates, { pendingIds = [] } = {}) {
  const currentId = String(currentUser._id || currentUser.id);
  const excluded = new Set([
    currentId,
    ...ids(currentUser.following),
    ...ids(pendingIds),
  ]);
  const seen = new Set();

  return candidates
    .filter((candidate) => {
      const candidateId = String(candidate._id || candidate.id);
      if (excluded.has(candidateId) || seen.has(candidateId)) return false;
      seen.add(candidateId);
      return true;
    })
    .map((candidate) => ({ candidate, ...scoreCandidate(currentUser, candidate) }))
    .sort((a, b) => b.score - a.score || String(a.candidate._id || a.candidate.id).localeCompare(String(b.candidate._id || b.candidate.id)));
}

module.exports = { DEFAULT_WEIGHTS, scoreCandidate, rankCandidates };
