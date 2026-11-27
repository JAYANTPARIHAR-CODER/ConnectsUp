import React, { useState } from 'react';
import { Edit, Search } from 'lucide-react';
import { api } from '../../services/api';
import Avatar from '../Common/Avatar';
import Modal from '../Common/Modal';

export default function ConversationList({
  conversations = [],
  activeId = null,
  onSelectConversation,
  onConversationCreated,
}) {
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const handleSearch = async (q) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await api.search(q);
      if (res.success) {
        setSearchResults(res.users || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSearching(false);
    }
  };

  const startChatWithUser = async (targetUser) => {
    try {
      const res = await api.startConversation(targetUser.id);
      if (res.success && res.conversation) {
        setIsNewChatModalOpen(false);
        setSearchQuery('');
        setSearchResults([]);
        if (onConversationCreated) onConversationCreated(res.conversation.id);
        onSelectConversation(res.conversation.id);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <>
      <div
        style={{
          width: '320px',
          borderRight: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'var(--bg-primary)',
          height: '100%',
        }}
        className="conversation-list-container"
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-color)',
          }}
        >
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Messages</h2>
          <button
            onClick={() => setIsNewChatModalOpen(true)}
            style={{
              padding: '6px',
              borderRadius: '50%',
              color: 'var(--text-primary)',
            }}
            title="New Message"
          >
            <Edit size={20} />
          </button>
        </div>

        {/* Conversation Items */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {conversations.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)', fontSize: '13px' }}>
              No conversations yet. Start a new chat!
            </div>
          ) : (
            conversations.map((conv) => {
              const isSelected = conv.id === activeId;
              const hasUnread = conv.unreadCount > 0;

              return (
                <div
                  key={conv.id}
                  onClick={() => onSelectConversation(conv.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 18px',
                    cursor: 'pointer',
                    backgroundColor: isSelected ? 'var(--bg-secondary)' : 'transparent',
                    borderLeft: isSelected ? '3px solid var(--brand-pink)' : '3px solid transparent',
                    transition: 'background-color 0.15s ease',
                  }}
                  className="conv-item"
                >
                  <Avatar src={conv.otherUser?.avatar} size="md" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        style={{
                          fontWeight: hasUnread ? 700 : 600,
                          fontSize: '14px',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {conv.otherUser?.username}
                      </span>
                      {conv.lastMessage && (
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          {new Date(conv.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
                      <span
                        style={{
                          fontSize: '13px',
                          color: hasUnread ? 'var(--text-primary)' : 'var(--text-secondary)',
                          fontWeight: hasUnread ? 600 : 400,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '180px',
                        }}
                      >
                        {conv.lastMessage ? conv.lastMessage.text : 'Started a conversation'}
                      </span>
                      {hasUnread && (
                        <span className="badge badge-count" style={{ fontSize: '10px' }}>
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* New Chat Modal */}
      {isNewChatModalOpen && (
        <Modal
          isOpen={isNewChatModalOpen}
          onClose={() => setIsNewChatModalOpen(false)}
          title="New Message"
          maxWidth="440px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', top: '10px', left: '12px', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                placeholder="Search username to message..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="input-field"
                style={{ paddingLeft: '38px' }}
                autoFocus
              />
            </div>

            <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {searchResults.map((u) => (
                <div
                  key={u.id}
                  onClick={() => startChatWithUser(u)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                  }}
                  className="nav-link"
                >
                  <Avatar src={u.avatar} size="sm" />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '13px' }}>{u.username}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{u.name}</div>
                  </div>
                </div>
              ))}
              {searchQuery && searchResults.length === 0 && !searching && (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)', fontSize: '13px' }}>
                  No accounts found
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}

      <style>{`
        .conv-item:hover {
          background-color: var(--bg-hover) !important;
        }
      `}</style>
    </>
  );
}
