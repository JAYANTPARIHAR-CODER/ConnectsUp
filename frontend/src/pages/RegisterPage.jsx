import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Camera, User, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/Common/Button';
import Avatar from '../components/Common/Avatar';

export const AVATAR_OPTIONS = [
  {
    id: 'user-custom',
    label: 'Custom Photo',
    gender: 'male',
    url: '/avatars/user-avatar-custom.png',
  },
  {
    id: 'male-1',
    label: 'Male 1',
    gender: 'male',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'male-2',
    label: 'Male 2',
    gender: 'male',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'female-1',
    label: 'Female 1',
    gender: 'female',
    url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'female-2',
    label: 'Female 2',
    gender: 'female',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'neutral',
    label: 'Neutral',
    gender: 'other',
    url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80',
  },
];

export default function RegisterPage() {
  const { signup } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('male');
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0].url); // Default to the custom avatar
  const [isPrivate, setIsPrivate] = useState(false);
  const [customAvatarPreview, setCustomAvatarPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // When gender changes, automatically suggest the matching avatar
  const handleGenderChange = (selectedGender) => {
    setGender(selectedGender);
    if (!customAvatarPreview) {
      if (selectedGender === 'male') {
        setAvatar(AVATAR_OPTIONS[0].url);
      } else if (selectedGender === 'female') {
        setAvatar(AVATAR_OPTIONS[3].url);
      } else {
        setAvatar(AVATAR_OPTIONS[5].url);
      }
    }
  };

  const handleCustomAvatarUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomAvatarPreview(reader.result);
        setAvatar(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Please fill in username and password');
      return;
    }

    if (!age || parseInt(age, 10) < 13) {
      setError('Please enter a valid age (minimum 13 years old)');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await signup({
        username: username.trim(),
        name: name.trim() || username.trim(),
        email: email.trim(),
        password,
        age: parseInt(age, 10),
        gender,
        avatar,
        isPrivate,
      });
      showToast('Account created successfully! Welcome to ConnectUp! 🎉', 'success');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        backgroundColor: 'var(--bg-secondary)',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '36px 32px',
          textAlign: 'center',
          boxShadow: 'var(--shadow-md)',
          marginBottom: '16px',
        }}
      >
        {/* Brand Header */}
        <div style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <span className="brand-text" style={{ fontSize: '38px' }}>ConnectUp</span>
          <Sparkles size={20} color="var(--brand-pink)" style={{ marginTop: '-10px' }} />
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', fontWeight: 600, marginBottom: '20px' }}>
          Sign up to connect, share moments, and follow friends.
        </p>

        {error && (
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: '#fee2e2',
              color: '#dc2626',
              borderRadius: '8px',
              fontSize: '13px',
              marginBottom: '16px',
              textAlign: 'left',
            }}
          >
            {error}
          </div>
        )}

        {/* Profile Avatar Selection Section */}
        <div style={{ marginBottom: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <div style={{ position: 'relative' }}>
            <Avatar src={avatar} size="xl" />
            <label
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                background: 'var(--brand-purple-pink)',
                color: '#ffffff',
                borderRadius: '50%',
                padding: '6px',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                display: 'flex',
              }}
              title="Upload your own picture"
            >
              <Camera size={14} />
              <input type="file" accept="image/*" onChange={handleCustomAvatarUpload} style={{ display: 'none' }} />
            </label>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            Choose Profile Picture
          </span>

          {/* Quick Avatar Presets */}
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '2px' }}>
            {AVATAR_OPTIONS.map((opt) => (
              <div
                key={opt.id}
                onClick={() => {
                  setCustomAvatarPreview(null);
                  setAvatar(opt.url);
                }}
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
                  style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover' }}
                />
                {avatar === opt.url && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '-2px',
                      right: '-2px',
                      background: 'var(--brand-pink)',
                      borderRadius: '50%',
                      width: '12px',
                      height: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#ffffff',
                    }}
                  >
                    <Check size={8} strokeWidth={3} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Register Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="input-field"
            disabled={loading}
            required
          />

          <input
            type="text"
            placeholder="Full Name (e.g. John Doe)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
            disabled={loading}
          />

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field"
            disabled={loading}
          />

          <input
            type="password"
            placeholder="Password (minimum 6 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-field"
            disabled={loading}
            required
          />

          {/* Age and Gender row */}
          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ flex: 1 }}>
              <input
                type="number"
                placeholder="Age"
                min="13"
                max="120"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="input-field"
                disabled={loading}
                required
              />
            </div>

            <div style={{ flex: 1 }}>
              <select
                value={gender}
                onChange={(e) => handleGenderChange(e.target.value)}
                className="input-field"
                disabled={loading}
                style={{ cursor: 'pointer' }}
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other / Neutral</option>
              </select>
            </div>
          </div>

          {/* Private Account Checkbox */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              marginTop: '4px',
              textAlign: 'left',
            }}
          >
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              style={{ accentColor: 'var(--brand-pink)' }}
            />
            <span>Make my account private (Lock 🔒)</span>
          </label>

          <Button type="submit" variant="primary" fullWidth loading={loading} style={{ marginTop: '10px' }}>
            Sign Up
          </Button>
        </form>
      </div>

      {/* Switch to Login Options */}
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '20px',
          textAlign: 'center',
          fontSize: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div>
          <span>Already have an account? </span>
          <Link to="/login" style={{ color: 'var(--brand-purple)', fontWeight: 700 }}>
            Log in
          </Link>
        </div>
        <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          <span>Switch account? </span>
          <Link to="/login" style={{ color: 'var(--brand-pink)', fontWeight: 600 }}>
            Sign in with another account
          </Link>
        </div>
      </div>
    </div>
  );
}
