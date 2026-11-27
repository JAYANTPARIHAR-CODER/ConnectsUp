import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext'; 
import { useToast } from '../context/ToastContext';
import Button from '../components/Common/Button';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Please enter your username or email and password');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await login(identifier.trim(), password);
      showToast('Welcome back to ConnectUp! 🎉', 'success');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed. Please verify credentials.');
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
        padding: '24px 16px',
        backgroundColor: 'var(--bg-secondary)',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '380px',
          padding: '36px 32px',
          backgroundColor: 'var(--bg-primary)',
          textAlign: 'center',
          boxShadow: 'var(--shadow-md)',
          marginBottom: '16px',
        }}
      >
        {/* Brand */}
        <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <span className="brand-text" style={{ fontSize: '38px' }}>ConnectUp</span>
          <Sparkles size={20} color="var(--brand-pink)" style={{ marginTop: '-10px' }} />
        </div>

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

        {/* Login Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <input
            type="text"
            placeholder="Username or email"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="input-field"
            disabled={loading}
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-field"
            disabled={loading}
          />

          <Button type="submit" variant="primary" fullWidth loading={loading}>
            Log In
          </Button>
        </form>
      </div>

      {/* Switch to Sign Up / Create Account */}
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '380px',
          padding: '20px',
          textAlign: 'center',
          fontSize: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div>
          <span>Don't have an account? </span>
          <Link to="/register" style={{ color: 'var(--brand-purple)', fontWeight: 700 }}>
            Sign up
          </Link>
        </div>
        <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          <span>Want to switch? </span>
          <Link to="/register" style={{ color: 'var(--brand-pink)', fontWeight: 600 }}>
            Create another account
          </Link>
        </div>
      </div>
    </div>
  );
}
