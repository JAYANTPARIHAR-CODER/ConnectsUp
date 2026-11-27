import React from 'react';

export default function EmptyState({
  icon = null,
  title = 'No items found',
  message = '',
  actionText = null,
  onAction = null,
}) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: '48px 24px',
      margin: '0 auto',
      maxWidth: '420px',
    }}>
      {icon && (
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          border: '2px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          marginBottom: '16px',
        }}>
          {icon}
        </div>
      )}
      <h3 style={{
        fontSize: '18px',
        fontWeight: 700,
        color: 'var(--text-primary)',
        marginBottom: '6px',
      }}>
        {title}
      </h3>
      {message && (
        <p style={{
          fontSize: '14px',
          color: 'var(--text-secondary)',
          marginBottom: actionText ? '20px' : '0',
          lineHeight: 1.5,
        }}>
          {message}
        </p>
      )}
      {actionText && onAction && (
        <button
          onClick={onAction}
          className="btn btn-primary btn-sm"
        >
          {actionText}
        </button>
      )}
    </div>
  );
}
