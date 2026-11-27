import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Lock, User, ArrowLeft, Check } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Common/Avatar';
import Button from '../components/Common/Button';
import { AVATAR_OPTIONS } from './RegisterPage';

export default function EditProfilePage() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [age, setAge] = useState(user?.age || '');
  const [gender, setGender] = useState(user?.gender || 'unspecified');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [isPrivate, setIsPrivate] = useState(Boolean(user?.isPrivate));
  const [avatarFile, setAvatarFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleAvatarFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatar(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      let finalAvatar = avatar;
      if (avatarFile) {
        const uploadRes = await api.uploadFile(avatarFile);
        if (uploadRes.success && uploadRes.file) {
          finalAvatar = uploadRes.file.url;
        }
      }

      const res = await api.updateProfile({
        name: name.trim(),
        username: username.trim(),
        bio: bio.trim(),
        age: age ? parseInt(age, 10) : null,
        gender,
        avatar: finalAvatar,
        isPrivate,
      });

      if (res.success && res.user) {
        updateUser(res.user);
        showToast('Profile updated successfully! ✨', 'success');
        navigate(`/profile/${res.user.username}`);
      }
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '560px',
        padding: '28px 16px',
        margin: '0 auto',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button
          onClick={() => navigate(-1)}
          style={{ padding: '6px', borderRadius: '50%', color: 'var(--text-secondary)' }}
        >
          <ArrowLeft size={22} />
        </button>
        <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Edit Profile</h2>
      </div>

      <div className="card" style={{ padding: '24px', backgroundColor: 'var(--bg-primary)' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Avatar Change Section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', paddingBottom: '16px', borderBottom: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
              <Avatar src={avatar} size="xl" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontWeight: 700, fontSize: '15px' }}>{user?.username}</span>
                <label
                  style={{
                    color: 'var(--brand-purple)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Camera size={16} />
                  <span>Upload Custom Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </div>

            {/* Quick Avatar Presets */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Or select an avatar preset:
              </span>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                {AVATAR_OPTIONS.map((opt) => (
                  <div
                    key={opt.id}
                    onClick={() => {
                      setAvatarFile(null);
                      setAvatar(opt.url);
                    }}
                    title={opt.label}
                    style={{
                      position: 'relative',
                      cursor: 'pointer',
                      borderRadius: '50%',
                      padding: '2px',
                      border: avatar === opt.url ? '2px solid var(--brand-pink)' : '2px solid transparent',
                      transition: 'transform 0.15s ease',
                    }}
                  >
                    <img
                      src={opt.url}
                      alt={opt.label}
                      style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }}
                    />
                    {avatar === opt.url && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '-2px',
                          right: '-2px',
                          background: 'var(--brand-pink)',
                          borderRadius: '50%',
                          width: '14px',
                          height: '14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#ffffff',
                        }}
                      >
                        <Check size={9} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Name */}
          <div className="input-group">
            <label className="input-label">Full Name</label>
            <input
              type="text"
              className="input-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
            />
          </div>

          {/* Username */}
          <div className="input-group">
            <label className="input-label">Username</label>
            <input
              type="text"
              className="input-field"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
            />
          </div>

          {/* Age and Gender row */}
          <div style={{ display: 'flex', gap: '12px' }}>
            <div className="input-group" style={{ flex: 1 }}>
              <label className="input-label">Age</label>
              <input
                type="number"
                min="13"
                max="120"
                className="input-field"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 21"
              />
            </div>

            <div className="input-group" style={{ flex: 1 }}>
              <label className="input-label">Gender</label>
              <select
                className="input-field"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                style={{ cursor: 'pointer' }}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other / Neutral</option>
                <option value="unspecified">Unspecified</option>
              </select>
            </div>
          </div>

          {/* Bio */}
          <div className="input-group">
            <label className="input-label">Bio</label>
            <textarea
              className="input-field"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell friends about yourself..."
              style={{ resize: 'none' }}
            />
          </div>

          {/* Photo URL Alternative */}
          <div className="input-group">
            <label className="input-label">Or Avatar Image URL</label>
            <input
              type="url"
              className="input-field"
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
              placeholder="https://..."
            />
          </div>

          {/* Privacy Switch */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 16px',
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Lock size={18} color="var(--brand-purple)" />
              <div>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>Private Account</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  When active, only accepted followers can view your posts and reels.
                </div>
              </div>
            </div>

            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              style={{
                width: '18px',
                height: '18px',
                accentColor: 'var(--brand-pink)',
                cursor: 'pointer',
              }}
            />
          </div>

          {/* Submit */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={loading}>
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
