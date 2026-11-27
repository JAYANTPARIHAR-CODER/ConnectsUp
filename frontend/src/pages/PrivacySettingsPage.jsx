import React, { useState, useEffect } from 'react';
import { Lock, Globe, Shield, UserCheck, Check, X, Sun, Moon } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Common/Avatar';
import Loader from '../components/Common/Loader';
import EmptyState from '../components/Common/EmptyState';

export default function PrivacySettingsPage() {
  const { user, updateUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [isPrivate, setIsPrivate] = useState(Boolean(user?.isPrivate));
  const [followRequests, setFollowRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [updatingPrivacy, setUpdatingPrivacy] = useState(false);

  const fetchRequests = async () => {
    try {
      const res = await api.getFollowRequests();
      if (res.success) {
        setFollowRequests(res.requests || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingRequests(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handlePrivacyToggle = async (newVal) => {
    setUpdatingPrivacy(true);
    try {
      const res = await api.updatePrivacy(newVal);
      if (res.success) {
        setIsPrivate(res.isPrivate);
        updateUser({ isPrivate: res.isPrivate });
        showToast(res.message, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingPrivacy(false);
    }
  };

  const handleRequestAction = async (requestId, action) => {
    try {
      const res = await api.respondFollowRequest(requestId, action);
      if (res.success) {
        setFollowRequests((prev) => prev.filter((r) => r.id !== requestId));
        showToast(action === 'accept' ? 'Request accepted' : 'Request rejected', 'info');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '640px',
        padding: '28px 16px',
        margin: '0 auto',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
        <Shield size={24} color="var(--brand-purple)" />
        <h2 style={{ fontSize: '22px', fontWeight: 700 }}>Account Privacy & Security</h2>
      </div>

      {/* Privacy Mode Card */}
      <div className="card" style={{ padding: '24px', marginBottom: '24px', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '14px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                backgroundColor: isPrivate ? '#fef3c7' : '#ecfdf5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isPrivate ? '#d97706' : '#059669',
                flexShrink: 0,
              }}
            >
              {isPrivate ? <Lock size={22} /> : <Globe size={22} />}
            </div>

            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '4px' }}>
                {isPrivate ? 'Private Account' : 'Public Account'}
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {isPrivate
                  ? 'Only people you approve can see your photos, reels, and followers. Anyone who tries to follow you must send a follow request.'
                  : 'Anyone on ConnectUp can see your profile, posts, and reels, and can follow you immediately.'}
              </p>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={isPrivate}
              disabled={updatingPrivacy}
              onChange={(e) => handlePrivacyToggle(e.target.checked)}
              style={{
                width: '20px',
                height: '20px',
                accentColor: 'var(--brand-pink)',
                cursor: 'pointer',
              }}
            />
          </label>
        </div>
      </div>

      {/* Theme Preference Card */}
      <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                backgroundColor: isDark ? '#1e1b4b' : '#fef3c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isDark ? '#a855f7' : '#d97706',
                flexShrink: 0,
              }}
            >
              {isDark ? <Moon size={22} /> : <Sun size={22} />}
            </div>

            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '4px' }}>
                Appearance Theme
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                {isDark ? 'Dark theme is active (easier on the eyes in low light).' : 'Light theme is active (clean bright Instagram look).'}
              </p>
            </div>
          </div>

          <button
            onClick={toggleTheme}
            className={`btn ${isDark ? 'btn-primary' : 'btn-secondary'} btn-sm`}
          >
            {isDark ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>
      </div>

      {/* Follow Requests Management Card */}
      <div className="card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
          <UserCheck size={20} color="var(--brand-blue)" />
          <h3 style={{ fontSize: '16px', fontWeight: 700 }}>
            Pending Follow Requests ({followRequests.length})
          </h3>
        </div>

        {loadingRequests ? (
          <Loader size="sm" />
        ) : followRequests.length === 0 ? (
          <EmptyState
            title="No Pending Follow Requests"
            message={isPrivate ? 'When new people request to follow your private account, they will appear here.' : 'Your account is public, so users follow you directly without needing requests.'}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {followRequests.map((req) => (
              <div
                key={req.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: '1px solid var(--border-light)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Avatar src={req.follower?.avatar} size="sm" linkToProfile={true} username={req.follower?.username} />
                  <div>
                    <span style={{ fontWeight: 700, fontSize: '14px', display: 'block' }}>
                      {req.follower?.username}
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {req.follower?.name}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => handleRequestAction(req.id, 'accept')}
                    className="btn btn-primary btn-sm"
                  >
                    <Check size={14} />
                    <span>Confirm</span>
                  </button>
                  <button
                    onClick={() => handleRequestAction(req.id, 'reject')}
                    className="btn btn-secondary btn-sm"
                  >
                    <X size={14} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
