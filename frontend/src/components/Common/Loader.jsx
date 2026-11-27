import React from 'react';

export default function Loader({ size = 'md', text = 'Loading...' }) {
  const pixelSize = size === 'sm' ? 24 : size === 'lg' ? 48 : 36;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '12px',
      padding: '40px 20px',
      width: '100%',
    }}>
      <div style={{
        width: `${pixelSize}px`,
        height: `${pixelSize}px`,
        border: '3px solid var(--border-color)',
        borderTopColor: 'var(--brand-pink)',
        borderRightColor: 'var(--brand-purple)',
        borderRadius: '50%',
        animation: 'spin 0.75s cubic-bezier(0.68, -0.55, 0.27, 1.55) infinite',
      }} />
      {text && (
        <span style={{
          fontSize: '13px',
          color: 'var(--text-secondary)',
          fontWeight: 500,
        }}>
          {text}
        </span>
      )}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
