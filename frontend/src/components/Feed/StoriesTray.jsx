import React, { useState, useEffect, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../Common/Avatar';
import StoryViewer from '../Stories/StoryViewer';
import CreateStoryModal from '../Stories/CreateStoryModal';

export default function StoriesTray() {
  const { user } = useAuth();
  const [storyGroups, setStoryGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeStoryGroup, setActiveStoryGroup] = useState(null);
  const [isAddStoryOpen, setIsAddStoryOpen] = useState(false);

  const fetchStories = async () => {
    try {
      const res = await api.getStories();
      if (res.success && res.stories) {
        setStoryGroups(res.stories);
      }
    } catch (err) {
      console.error('Failed to load stories:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStories();
  }, []);

  const handleOpenStories = (group) => {
    setActiveStoryGroup(group);
  };

  const handleStoryComplete = () => {
    fetchStories();
  };

  const handleStoryViewed = useCallback((storyId, userId) => {
    const markViewed = (group) => {
      if (group.user.id !== userId) return group;

      const stories = group.stories.map((story) =>
        story.id === storyId ? { ...story, hasViewed: true } : story,
      );
      return {
        ...group,
        stories,
        hasUnviewed: stories.some((story) => !story.hasViewed),
        hasUnviewedCloseFriends: stories.some(
          (story) =>
            story.audience === 'close_friends' && !story.hasViewed,
        ),
      };
    };

    setStoryGroups((groups) => groups.map(markViewed));
    setActiveStoryGroup((group) => (group ? markViewed(group) : group));
  }, []);

  return (
    <>
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '630px',
          padding: '14px 16px',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          overflowX: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        {/* User's own story creation icon */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            cursor: 'pointer',
            flexShrink: 0,
          }}
          onClick={() => setIsAddStoryOpen(true)}
        >
          <div style={{ position: 'relative' }}>
            <Avatar src={user?.avatar} size="lg" />
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                background: 'var(--brand-purple-pink)',
                color: '#ffffff',
                border: '2px solid #ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={14} strokeWidth={3} />
            </div>
          </div>
          <span
            style={{
              fontSize: '12px',
              maxWidth: '68px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: 'var(--text-secondary)',
            }}
          >
            Your Story
          </span>
        </div>

        {/* Stories from others */}
        {storyGroups.map((group) => {
          return (
            <div
              key={group.user.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                flexShrink: 0,
              }}
              onClick={() => handleOpenStories(group)}
            >
              <Avatar
                src={group.user.avatar}
                username={group.user.username}
                size="lg"
                hasStory={true}
                storyViewed={!group.hasUnviewed}
                isCloseFriendsStory={group.hasUnviewedCloseFriends}
              />
              <span
                style={{
                  fontSize: '12px',
                  maxWidth: '68px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  color: 'var(--text-primary)',
                  fontWeight: group.hasUnviewed ? 600 : 400,
                }}
              >
                {group.user.username}
              </span>
            </div>
          );
        })}
      </div>

      {/* Story Viewer Modal */}
      {activeStoryGroup && (
        <StoryViewer
          storyGroup={activeStoryGroup}
          onClose={() => setActiveStoryGroup(null)}
          onComplete={handleStoryComplete}
          onStoryViewed={handleStoryViewed}
        />
      )}

      {/* Create Story Modal */}
      {isAddStoryOpen && (
        <CreateStoryModal
          isOpen={isAddStoryOpen}
          onClose={() => setIsAddStoryOpen(false)}
          onStoryCreated={() => {
            setIsAddStoryOpen(false);
            fetchStories();
          }}
        />
      )}
    </>
  );
}
