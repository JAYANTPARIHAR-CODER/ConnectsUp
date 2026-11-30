import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Send, Check, CheckCheck, Smile } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../Common/Avatar';
import Loader from '../Common/Loader';

export default function ChatWindow({ conversationId, otherUser }) {
  const { user } = useAuth();
  const { onMessage } = useSocket();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef(null);

  const mergeMessages = (incoming) => {
    setMessages((current) => {
      const byId = new Map(current.map((message) => [message.id, message]));
      incoming.forEach((message) => byId.set(message.id, message));
      return Array.from(byId.values()).sort(
        (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      );
    });
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Fetch messages on conversation change
  useEffect(() => {
    if (!conversationId) return;

    let isMounted = true;
    setLoading(true);

    const fetchMessages = async () => {
      try {
        const res = await api.getMessages(conversationId);
        if (isMounted && res.success) {
          mergeMessages(res.messages || []);
        }
      } catch (err) {
        console.error('Failed to load messages:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchMessages();

    // Keep the open conversation current if its WebSocket is unavailable.
    const syncInterval = setInterval(fetchMessages, 2500);

    return () => {
      isMounted = false;
      clearInterval(syncInterval);
    };
  }, [conversationId]);

  // Real-time message listener
  useEffect(() => {
    const unsubscribe = onMessage((incomingMessage) => {
      if (incomingMessage.conversationId === conversationId) {
        mergeMessages([incomingMessage]);
        if (incomingMessage.senderId !== user?.id) {
          api.markConversationRead(conversationId).catch(() => {});
        }
      }
    });

    return unsubscribe;
  }, [conversationId, onMessage, user?.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const text = inputText.trim();
    setInputText('');

    try {
      const res = await api.sendMessage(conversationId, text);
      if (res.success && res.message) {
        mergeMessages([res.message]);
      }
    } catch (err) {
      alert('Failed to send message: ' + err.message);
    }
  };

  if (!conversationId || !otherUser) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          padding: '20px',
        }}
      >
        <div style={{ fontSize: '48px', marginBottom: '12px' }}>💬</div>
        <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)' }}>Your Messages</h3>
        <p style={{ fontSize: '14px', marginTop: '6px' }}>Send private messages to friends on ConnectUp.</p>
      </div>
    );
  }

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: 'var(--bg-primary)',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Avatar src={otherUser.avatar} size="sm" linkToProfile={true} username={otherUser.username} />
          <div>
            <Link
              to={`/profile/${otherUser.username}`}
              style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)', display: 'block' }}
            >
              {otherUser.username}
            </Link>
            <span style={{ fontSize: '11px', color: 'var(--brand-green)' }}>Active now</span>
          </div>
        </div>

        <Link to={`/profile/${otherUser.username}`} className="btn btn-secondary btn-sm">
          View Profile
        </Link>
      </div>

      {/* Message History */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        {loading ? (
          <Loader size="sm" />
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderId === user?.id;

            return (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  justifyContent: isMe ? 'flex-end' : 'flex-start',
                  alignItems: 'flex-end',
                  gap: '8px',
                }}
              >
                {!isMe && <Avatar src={otherUser.avatar} size="xs" />}
                <div
                  style={{
                    maxWidth: '65%',
                    padding: '10px 16px',
                    borderRadius: isMe ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                    background: isMe
                      ? 'var(--brand-purple-pink)'
                      : 'var(--bg-secondary)',
                    color: isMe ? '#ffffff' : 'var(--text-primary)',
                    boxShadow: isMe ? '0 2px 8px rgba(121, 40, 202, 0.2)' : 'none',
                    border: isMe ? 'none' : '1px solid var(--border-color)',
                    fontSize: '14px',
                    lineHeight: 1.4,
                    wordBreak: 'break-word',
                  }}
                >
                  <div>{msg.text}</div>
                  <div
                    style={{
                      fontSize: '10px',
                      opacity: 0.7,
                      textAlign: 'right',
                      marginTop: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      gap: '3px',
                    }}
                  >
                    <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {isMe && (
                      msg.isRead ? <CheckCheck size={12} /> : <Check size={12} />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input Box */}
      <form
        onSubmit={handleSend}
        style={{
          padding: '14px 20px',
          borderTop: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <input
          type="text"
          placeholder="Write a message..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          className="input-field"
          style={{
            flex: 1,
            borderRadius: '24px',
            padding: '10px 18px',
          }}
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          style={{
            background: 'var(--brand-purple-pink)',
            border: 'none',
            borderRadius: '50%',
            width: '40px',
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            opacity: inputText.trim() ? 1 : 0.5,
            cursor: inputText.trim() ? 'pointer' : 'default',
            boxShadow: '0 2px 8px rgba(121, 40, 202, 0.25)',
          }}
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
