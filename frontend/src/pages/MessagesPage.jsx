import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import { useSocket } from "../context/SocketContext";
import { useAuth } from "../context/AuthContext";
import ConversationList from "../components/Direct/ConversationList";
import ChatWindow from "../components/Direct/ChatWindow";

export default function MessagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { onMessage } = useSocket();
  const { setMessagesCount } = useAuth();

  const queryConvId = searchParams.get("conversationId");

  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(queryConvId || null);
  const [loading, setLoading] = useState(true);

  // Fetch all conversations
  const fetchConversations = useCallback(async () => {
    try {
      const res = await api.getConversations();

      if (res.success && Array.isArray(res.conversations)) {
        setConversations(res.conversations);
        const totalUnread = res.conversations.reduce(
          (sum, conv) => sum + (conv.unreadCount || 0),
          0,
        );
        setMessagesCount(totalUnread);

        setActiveId((currentId) => {
          // Keep the currently selected conversation if it still exists
          if (
            currentId &&
            res.conversations.some(
              (conversation) => conversation.id === currentId,
            )
          ) {
            return currentId;
          }

          // Otherwise use the conversation from the URL
          if (
            queryConvId &&
            res.conversations.some(
              (conversation) => conversation.id === queryConvId,
            )
          ) {
            return queryConvId;
          }

          // Otherwise select the first available conversation
          return res.conversations[0]?.id || null;
        });
      }
    } catch (error) {
      console.error("Error fetching conversations:", error);
    } finally {
      setLoading(false);
    }
  }, [queryConvId]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Refresh conversation list in real time when messages arrive or are sent
  useEffect(() => {
    const unsubscribe = onMessage(() => {
      fetchConversations();
    });
    return unsubscribe;
  }, [onMessage, fetchConversations]);

  // Keep active conversation synchronized with URL
  useEffect(() => {
    if (queryConvId) {
      setActiveId(queryConvId);
    }
  }, [queryConvId]);

  // Select a conversation
  const handleSelectConversation = (id) => {
    setActiveId(id);
    setSearchParams({ conversationId: id });
  };

  // Find the selected conversation
  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeId,
  );

  // Get the other participant in the selected conversation
  const otherUser = activeConversation?.otherUser || null;

  return (
    <div
      style={{
        width: "100%",
        maxWidth: "960px",
        height: "calc(100vh - 80px)",
        margin: "20px auto",
        backgroundColor: "var(--bg-primary)",
        border: "1px solid var(--border-color)",
        borderRadius: "var(--radius-lg)",
        overflow: "hidden",
        display: "flex",
        boxShadow: "var(--shadow-md)",
      }}
      className="messages-page-root"
    >
      {/* Left Pane: Conversation Threads */}
      <ConversationList
        conversations={conversations}
        activeId={activeId}
        onSelectConversation={handleSelectConversation}
        onConversationCreated={fetchConversations}
      />

      {/* Right Pane: Active Chat Room */}
      {!loading && activeId && (
        <ChatWindow
          key={activeId}
          conversationId={activeId}
          otherUser={otherUser}
        />
      )}

      {!loading && !activeId && (
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--text-secondary)",
          }}
        >
          Select a conversation to start messaging.
        </div>
      )}

      <style>{`
        @media (max-width: 768px) {
          .messages-page-root {
            margin: 0;
            height: calc(100vh - 104px);
            border: none;
            border-radius: 0;
          }

          ${activeId ? ".conversation-list-container { display: none !important; }" : ""}
        }
      `}</style>
    </div>
  );
}
