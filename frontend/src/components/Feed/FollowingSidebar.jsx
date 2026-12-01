import React, { useCallback, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Avatar from '../Common/Avatar';
import Button from '../Common/Button';
import Loader from '../Common/Loader';
import EmptyState from '../Common/EmptyState';
import FollowersModal from '../Profile/FollowersModal';
import SuggestedUsers from './SuggestedUsers';
import { UsersRound } from 'lucide-react';

export default function FollowingSidebar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [following, setFollowing] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const userId = user?.id;

  const refreshFollowing = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await api.getMyFollowing(5);
      setFollowing(res.following || []);
      setTotal(res.total || 0);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load following list');
      showToast(err.message || 'Failed to load following list', 'error');
    } finally {
      setLoading(false);
    }
  }, [userId, showToast]);

  useEffect(() => {
    refreshFollowing();
    window.addEventListener('connectup:follow-change', refreshFollowing);
    return () => {
      window.removeEventListener('connectup:follow-change', refreshFollowing);
    };
  }, [refreshFollowing]);

  const handleUnfollow = async (targetId) => {
    setUpdatingId(targetId);
    try {
      const res = await api.unfollowUser(targetId);
      if (res.success) {
        setFollowing((current) => current.filter((entry) => entry.id !== targetId));
        setTotal((count) => Math.max(0, count - 1));
        showToast('Unfollowed user', 'info');
      }
    } catch (err) {
      showToast(err.message || 'Failed to unfollow user', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  if (!user) return null;

  return (
    <aside
      style={{
        width: '320px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        padding: '16px 0',
      }}
      className="following-sidebar-root"
    >
      {/* Current User Card */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Avatar src={user.avatar} size="lg" linkToProfile={true} username={user.username} />
          <div>
            <Link
              to={`/profile/${user.username}`}
              style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)', display: 'block' }}
            >
              {user.username}
            </Link>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {user.name || 'ConnectUp User'}
            </span>
          </div>
        </div>
      </div>

      {/* Following Section */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-secondary)' }}>
            Following ({total})
          </span>
          <button
            type="button"
            onClick={() => setShowAll(true)}
            style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            See All
          </button>
        </div>

        {loading ? (
          <Loader size="sm" text="Loading following..." />
        ) : error ? (
          <div>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Could not load your Following list.
            </p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                refreshFollowing();
              }}
              style={{ fontSize: '12px', fontWeight: 600, color: 'var(--brand-purple)' }}
            >
              Try again
            </button>
          </div>
        ) : following.length === 0 ? (
          <EmptyState
            icon={<UsersRound size={24} />}
            title="Not following anyone"
            message="Accounts you follow will appear here."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {following.map((followedUser) => (
              <div
                key={followedUser.id}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <Avatar
                    src={followedUser.avatar}
                    size="sm"
                    linkToProfile
                    username={followedUser.username}
                  />
                  <div style={{ minWidth: 0 }}>
                    <Link
                      to={`/profile/${followedUser.username}`}
                      style={{
                        fontWeight: 700,
                        fontSize: '13px',
                        color: 'var(--text-primary)',
                        display: 'block',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {followedUser.username}
                    </Link>
                    <span
                      style={{
                        fontSize: '11px',
                        color: 'var(--text-secondary)',
                        display: 'block',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {followedUser.name || 'ConnectUp User'}
                    </span>
                  </div>
                </div>
                <Button
                  onClick={() => handleUnfollow(followedUser.id)}
                  variant="secondary"
                  size="sm"
                  disabled={updatingId === followedUser.id}
                  style={{ fontSize: '11px', padding: '6px 8px', flexShrink: 0 }}
                >
                  {updatingId === followedUser.id ? 'Updating' : 'Following'}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <SuggestedUsers limit={5} compact onSeeAll={() => navigate('/search')} />

      {/* Footer Info */}
      <footer style={{ marginTop: '20px', fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
        <div>About • Help • Press • API • Jobs • Privacy • Terms • Locations • Language</div>
        <div style={{ marginTop: '12px' }}>© 2026 CONNECTUP FROM ANTIGRAVITY</div>
      </footer>

      <style>{`
        @media (max-width: 1000px) {
          .following-sidebar-root {
            display: none !important;
          }
        }
      `}</style>
      {showAll && (
        <FollowersModal
          isOpen={showAll}
          onClose={() => setShowAll(false)}
          userId={userId}
          type="following"
        />
      )}
    </aside>
  );
}
