import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, Hash } from 'lucide-react';
import { api } from '../services/api';
import PostGrid from '../components/Profile/PostGrid';
import Loader from '../components/Common/Loader';
import EmptyState from '../components/Common/EmptyState';

export default function ExplorePage() {
  const [posts, setPosts] = useState([]);
  const [hashtags, setHashtags] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchExploreData = async () => {
      try {
        const [postsRes, searchRes] = await Promise.all([
          api.getExplore(),
          api.search(''),
        ]);

        if (postsRes.success) {
          setPosts(postsRes.posts || []);
        }
        if (searchRes.success && searchRes.hashtags) {
          setHashtags(searchRes.hashtags);
        }
      } catch (err) {
        console.error('Failed to load explore data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchExploreData();
  }, []);

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '935px',
        padding: '24px 16px',
        margin: '0 auto',
      }}
    >
      {/* Trending Hashtags Bar */}
      {hashtags.length > 0 && (
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '14px', fontWeight: 700, color: 'var(--text-secondary)' }}>
            <TrendingUp size={18} color="var(--brand-pink)" />
            <span>Trending on ConnectUp</span>
          </div>

          <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '6px' }}>
            {hashtags.map((item) => (
              <button
                key={item.tag}
                onClick={() => navigate(`/search?q=${encodeURIComponent('#' + item.tag)}`)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '20px',
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                className="hashtag-chip"
              >
                <Hash size={14} color="var(--brand-purple)" />
                <span>{item.tag}</span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>({item.count})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Explore Grid */}
      {loading ? (
        <Loader text="Discovering popular posts..." />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No explore posts yet"
          message="Be the first to share public photos and videos with the community!"
        />
      ) : (
        <PostGrid
          posts={posts}
          activeTab="posts"
          onTabChange={() => {}}
          showSavedTab={false}
          onPostDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
        />
      )}

      <style>{`
        .hashtag-chip:hover {
          border-color: var(--brand-pink) !important;
          background-color: var(--border-light) !important;
        }
      `}</style>
    </div>
  );
}
