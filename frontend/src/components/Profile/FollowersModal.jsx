import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../Common/Modal';
import Avatar from '../Common/Avatar';
import Loader from '../Common/Loader';
import EmptyState from '../Common/EmptyState';

export default function FollowersModal({ isOpen, onClose, userId, type = 'followers' }) {
  const { user } = useAuth();
  const viewerId = user?.id;
  const { showToast } = useToast();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen || !userId) return;

    const fetchList = async () => {
      setLoading(true);
      try {
        const res = type === 'followers'
          ? await api.getFollowers(userId)
          : viewerId === userId
          ? await api.getMyFollowing()
          : await api.getFollowing(userId);

        if (res.success) {
          setList(type === 'followers' ? res.followers : res.following);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchList();
  }, [isOpen, userId, type, viewerId, showToast]);

  const handleFollowToggle = async (targetUser) => {
    try {
      if (targetUser.followStatus === 'following' || targetUser.followStatus === 'pending') {
        const res = await api.unfollowUser(targetUser.id);
        if (res.success && type === 'following' && viewerId === userId) {
          setList((prev) => prev.filter((u) => u.id !== targetUser.id));
        } else {
          setList((prev) =>
            prev.map((u) => (u.id === targetUser.id ? { ...u, followStatus: 'none' } : u))
          );
        }
        showToast('Unfollowed', 'info');
      } else {
        const res = await api.followUser(targetUser.id);
        setList((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, followStatus: res.status } : u))
        );
        showToast(res.message || 'Followed', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={type === 'followers' ? 'Followers' : 'Following'}
      maxWidth="420px"
    >
      {loading ? (
        <Loader size="sm" />
      ) : list.length === 0 ? (
        <EmptyState
          title={`No ${type}`}
          message={type === 'followers' ? 'This user has no followers yet.' : 'This user is not following anyone yet.'}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '400px', overflowY: 'auto' }}>
          {list.map((item) => {
            const isSelf = user?.id === item.id;
            return (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '4px 0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Avatar src={item.avatar} size="sm" linkToProfile={true} username={item.username} />
                  <div>
                    <Link
                      to={`/profile/${item.username}`}
                      onClick={onClose}
                      style={{ fontWeight: 700, fontSize: '13px', display: 'block', color: 'var(--text-primary)' }}
                    >
                      {item.username}
                    </Link>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {item.name || ''}
                    </span>
                  </div>
                </div>

                {!isSelf && (
                  <button
                    onClick={() => handleFollowToggle(item)}
                    className={`btn btn-sm ${
                      item.followStatus === 'following'
                        ? 'btn-secondary'
                        : item.followStatus === 'pending'
                        ? 'btn-secondary'
                        : 'btn-primary'
                    }`}
                  >
                    {item.followStatus === 'following'
                      ? 'Following'
                      : item.followStatus === 'pending'
                      ? 'Requested'
                      : 'Follow'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
