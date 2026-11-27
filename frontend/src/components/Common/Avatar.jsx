import React from 'react';
import { Link } from 'react-router-dom';

const SIZES = {
  xs: 24,
  sm: 32,
  md: 42,
  lg: 56,
  xl: 78,
  xxl: 120,
};

export default function Avatar({
  src,
  username,
  size = 'md',
  hasStory = false,
  storyViewed = false,
  isCloseFriendsStory = false,
  onClick,
  style = {},
  linkToProfile = false,
}) {
  const pixelSize = SIZES[size] || 42;
  const fallback = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80';
  const avatarSrc = src || fallback;

  const content = (
    <div
      className={`avatar-container ${hasStory ? `story-ring${storyViewed ? ' viewed' : ''}${isCloseFriendsStory ? ' close-friends' : ''}` : ''}`}
      onClick={onClick}
      style={{
        width: hasStory ? pixelSize + 8 : pixelSize,
        height: hasStory ? pixelSize + 8 : pixelSize,
        ...style,
      }}
      title={username ? `@${username}` : ''}
    >
      <img
        src={avatarSrc}
        alt={username || 'User avatar'}
        className="avatar-img"
        style={{
          width: pixelSize,
          height: pixelSize,
        }}
        onError={(e) => {
          e.target.src = fallback;
        }}
      />
    </div>
  );

  if (linkToProfile && username) {
    return (
      <Link to={`/profile/${username}`} style={{ display: 'inline-flex' }}>
        {content}
      </Link>
    );
  }

  return content;
}
