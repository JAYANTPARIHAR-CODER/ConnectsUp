import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search as SearchIcon, Users, Hash, Image as ImageIcon } from 'lucide-react';
import { api } from '../services/api';
import Avatar from '../components/Common/Avatar';
import PostGrid from '../components/Profile/PostGrid';
import Loader from '../components/Common/Loader';
import EmptyState from '../components/Common/EmptyState';
import SuggestedUsers from '../components/Feed/SuggestedUsers';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'posts'
  const [results, setResults] = useState({ users: [], posts: [], hashtags: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setQuery(initialQuery);
    if (initialQuery.trim()) {
      executeSearch(initialQuery);
    }
  }, [initialQuery]);

  const executeSearch = async (searchTerm) => {
    setLoading(true);
    try {
      const res = await api.search(searchTerm);
      if (res.success) {
        setResults({
          users: res.users || [],
          posts: res.posts || [],
          hashtags: res.hashtags || [],
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    setSearchParams(val ? { q: val } : {});
    executeSearch(val);
  };

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '720px',
        padding: '24px 16px',
        margin: '0 auto',
      }}
    >
      {/* Search Input Bar */}
      <div style={{ position: 'relative', marginBottom: '20px' }}>
        <SearchIcon
          size={20}
          style={{ position: 'absolute', top: '12px', left: '16px', color: 'var(--text-secondary)' }}
        />
        <input
          type="text"
          placeholder="Search accounts, hashtags (#coding), or captions..."
          value={query}
          onChange={handleInputChange}
          className="input-field"
          style={{
            paddingLeft: '46px',
            height: '44px',
            borderRadius: '24px',
            fontSize: '15px',
          }}
          autoFocus
        />
      </div>

      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-color)',
          marginBottom: '20px',
        }}
      >
        <button
          onClick={() => setActiveTab('users')}
          style={{
            flex: 1,
            padding: '12px',
            fontWeight: 700,
            fontSize: '14px',
            color: activeTab === 'users' ? 'var(--brand-purple)' : 'var(--text-secondary)',
            borderBottom: activeTab === 'users' ? '2px solid var(--brand-purple)' : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <Users size={16} />
          <span>Accounts ({results.users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('posts')}
          style={{
            flex: 1,
            padding: '12px',
            fontWeight: 700,
            fontSize: '14px',
            color: activeTab === 'posts' ? 'var(--brand-purple)' : 'var(--text-secondary)',
            borderBottom: activeTab === 'posts' ? '2px solid var(--brand-purple)' : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <ImageIcon size={16} />
          <span>Posts & Tags ({results.posts.length})</span>
        </button>
      </div>

      {/* Results Content */}
      {activeTab === 'users' && <div style={{ marginBottom: '28px', padding: '16px', borderRadius: '14px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)' }}>
        <SuggestedUsers limit={12} />
      </div>}
      {loading ? (
        <Loader text="Searching ConnectUp..." />
      ) : activeTab === 'users' ? (
        results.users.length === 0 ? (
          <EmptyState
            title="No accounts found"
            message={query ? `No users matched "${query}"` : 'Type a username or name to search'}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {results.users.map((u) => (
              <Link
                key={u.id}
                to={`/profile/${u.username}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  padding: '12px 16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-light)',
                  transition: 'background-color 0.15s ease',
                }}
                className="nav-link"
              >
                <Avatar src={u.avatar} size="md" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                    {u.username}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    {u.name} {u.bio ? `• ${u.bio.slice(0, 45)}...` : ''}
                  </div>
                </div>
                <span className="btn btn-secondary btn-sm">View</span>
              </Link>
            ))}
          </div>
        )
      ) : (
        <div>
          {/* Trending Hashtags */}
          {results.hashtags.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
              {results.hashtags.map((h) => (
                <button
                  key={h.tag}
                  onClick={() => {
                    setQuery('#' + h.tag);
                    executeSearch('#' + h.tag);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '6px 12px',
                    borderRadius: '16px',
                    backgroundColor: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                    fontSize: '12px',
                    fontWeight: 600,
                  }}
                >
                  <Hash size={12} color="var(--brand-purple)" />
                  <span>{h.tag}</span>
                </button>
              ))}
            </div>
          )}

          {results.posts.length === 0 ? (
            <EmptyState
              title="No posts found"
              message={query ? `No posts matched "${query}"` : 'Search by post captions or hashtags'}
            />
          ) : (
            <PostGrid posts={results.posts} activeTab="posts" onTabChange={() => {}} />
          )}
        </div>
      )}
    </div>
  );
}
