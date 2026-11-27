import React, { useState } from 'react';
import { Heart, MessageCircle, Lock, Grid, Bookmark, Pin } from 'lucide-react';
import PostCard from '../Feed/PostCard';
import Modal from '../Common/Modal';
import EmptyState from '../Common/EmptyState';

export default function PostGrid({
  posts = [],
  isRestricted = false,
  activeTab = 'posts',
  savedPostsError = null,
  onTabChange,
  showSavedTab = false,
  onPostDeleted,
  onPostUpdated,
}) {
  const [selectedPost, setSelectedPost] = useState(null);

  if (isRestricted) {
    return (
      <div
        style={{
          borderTop: '1px solid var(--border-color)',
          padding: '60px 20px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            border: '2px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-secondary)',
          }}
        >
          <Lock size={32} />
        </div>
        <h3 style={{ fontSize: '18px', fontWeight: 700 }}>This Account is Private</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', maxWidth: '340px' }}>
          Follow this account to see their photos and videos.
        </p>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', maxWidth: '935px', margin: '0 auto' }}>
      {/* Tab Switcher */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '48px',
          borderTop: '1px solid var(--border-color)',
          fontSize: '13px',
          fontWeight: 600,
          letterSpacing: '1px',
          textTransform: 'uppercase',
        }}
      >
        <button
          onClick={() => onTabChange('posts')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '16px 0',
            borderTop: activeTab === 'posts' ? '2px solid var(--brand-purple)' : '2px solid transparent',
            color: activeTab === 'posts' ? 'var(--text-primary)' : 'var(--text-secondary)',
          }}
        >
          <Grid size={16} />
          <span>Posts</span>
        </button>

        {showSavedTab && (
          <button
            onClick={() => onTabChange('saved')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '16px 0',
              borderTop: activeTab === 'saved' ? '2px solid var(--brand-purple)' : '2px solid transparent',
              color: activeTab === 'saved' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Bookmark size={16} />
            <span>Saved</span>
          </button>
        )}
      </div>

      {/* Grid Content */}
      {activeTab === 'saved' && savedPostsError ? (
        <EmptyState
          title="Saved Posts Unavailable"
          message={savedPostsError}
        />
      ) : posts.length === 0 ? (
        <EmptyState
          title={activeTab === 'saved' ? 'No Saved Posts' : 'No Posts Yet'}
          message={activeTab === 'saved' ? 'Save posts to view them here later.' : 'When you share photos, they will appear here.'}
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '12px',
            paddingTop: '8px',
          }}
        >
          {posts.map((post) => {
            const firstImg = post.images && post.images.length > 0
              ? post.images[0]
              : 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80';

            return (
              <div
                key={post.id}
                className="grid-item-container"
                onClick={() => setSelectedPost(post)}
                style={{
                  position: 'relative',
                  width: '100%',
                  paddingTop: '100%', // 1:1 square
                  backgroundColor: '#f3f4f6',
                  cursor: 'pointer',
                  borderRadius: 'var(--radius-sm)',
                  overflow: 'hidden',
                }}
              >
                <img
                  src={firstImg}
                  alt={post.caption || 'Post image'}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />

                {post.isPinned && (
                  <div
                    title="Pinned post"
                    style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      color: '#ffffff',
                      filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))',
                    }}
                  >
                    <Pin size={18} fill="#ffffff" />
                  </div>
                )}

                {/* Multi-image indicator icon */}
                {post.images && post.images.length > 1 && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      color: '#ffffff',
                      filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))',
                    }}
                  >
                    <Grid size={18} />
                  </div>
                )}

                {/* Hover Overlay */}
                <div
                  className="grid-hover-overlay"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.45)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '24px',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '15px',
                    opacity: 0,
                    transition: 'opacity 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Heart size={20} fill="#ffffff" stroke="none" />
                    <span>{post.likesCount || 0}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <MessageCircle size={20} fill="#ffffff" stroke="none" />
                    <span>{post.commentsCount || 0}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Post Modal */}
      {selectedPost && (
        <Modal
          isOpen={Boolean(selectedPost)}
          onClose={() => setSelectedPost(null)}
          maxWidth="640px"
        >
          <PostCard
            post={selectedPost}
            onDelete={(id) => {
              setSelectedPost(null);
              if (onPostDeleted) onPostDeleted(id);
            }}
            onUpdate={() => {
              setSelectedPost(null);
              if (onPostUpdated) onPostUpdated();
            }}
          />
        </Modal>
      )}

      <style>{`
        .grid-item-container:hover .grid-hover-overlay {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
}
