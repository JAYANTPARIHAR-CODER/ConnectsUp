import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Share2,
  Volume2,
  VolumeX,
  Play,
  Send,
  X,
  Music,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Avatar from '../Common/Avatar';

export default function ReelItem({ reel, isActive }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [hasLiked, setHasLiked] = useState(reel.hasLiked);
  const [likesCount, setLikesCount] = useState(reel.likesCount);

  // Comments drawer
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState(reel.comments || []);
  const [commentsCount, setCommentsCount] = useState(reel.commentsCount || 0);
  const [commentText, setCommentText] = useState('');

  // Autoplay/pause when active in viewport
  useEffect(() => {
    if (!videoRef.current) return;
    if (isActive) {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }, [isActive]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleLike = async (e) => {
    e.stopPropagation();
    try {
      const res = hasLiked ? await api.unlikeReel(reel.id) : await api.likeReel(reel.id);
      if (res.success) {
        setHasLiked(res.liked);
        setLikesCount(res.likesCount);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCopyLink = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(window.location.href);
    showToast('Reel link copied!', 'success');
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    try {
      const res = await api.addReelComment(reel.id, commentText.trim());
      if (res.success) {
        setComments((prev) => [...prev, res.comment]);
        setCommentsCount((prev) => prev + 1);
        setCommentText('');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: '380px',
        height: 'calc(100vh - 100px)',
        maxHeight: '680px',
        borderRadius: '16px',
        overflow: 'hidden',
        backgroundColor: '#000000',
        boxShadow: 'var(--shadow-lg)',
        margin: '0 auto 24px auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      onClick={togglePlay}
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        src={reel.videoUrl}
        loop
        muted={isMuted}
        playsInline
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          cursor: 'pointer',
        }}
      />

      {/* Play/Pause Overlay indicator */}
      {!isPlaying && (
        <div
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            background: 'rgba(0, 0, 0, 0.4)',
            borderRadius: '50%',
            padding: '16px',
            color: '#ffffff',
          }}
        >
          <Play size={36} fill="#ffffff" />
        </div>
      )}

      {/* Sound Mute/Unmute Button */}
      <button
        onClick={toggleMute}
        style={{
          position: 'absolute',
          top: '16px',
          right: '16px',
          background: 'rgba(0,0,0,0.5)',
          borderRadius: '50%',
          padding: '8px',
          color: '#ffffff',
          zIndex: 5,
        }}
      >
        {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>

      {/* Floating Right Action Bar */}
      <div
        style={{
          position: 'absolute',
          right: '12px',
          bottom: '80px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '20px',
          zIndex: 5,
          color: '#ffffff',
        }}
      >
        {/* Like */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          <button
            onClick={handleLike}
            style={{
              padding: '8px',
              borderRadius: '50%',
              background: 'rgba(0, 0, 0, 0.4)',
              color: hasLiked ? '#ef4444' : '#ffffff',
              transition: 'transform 0.15s ease',
            }}
          >
            <Heart size={26} fill={hasLiked ? '#ef4444' : 'none'} strokeWidth={hasLiked ? 0 : 2} />
          </button>
          <span style={{ fontSize: '12px', fontWeight: 700, textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
            {likesCount}
          </span>
        </div>

        {/* Comment */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowComments(true);
            }}
            style={{
              padding: '8px',
              borderRadius: '50%',
              background: 'rgba(0, 0, 0, 0.4)',
              color: '#ffffff',
            }}
          >
            <MessageCircle size={26} />
          </button>
          <span style={{ fontSize: '12px', fontWeight: 700, textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
            {commentsCount}
          </span>
        </div>

        {/* Share */}
        <button
          onClick={handleCopyLink}
          style={{
            padding: '8px',
            borderRadius: '50%',
            background: 'rgba(0, 0, 0, 0.4)',
            color: '#ffffff',
          }}
        >
          <Share2 size={26} />
        </button>
      </div>

      {/* Creator Info & Caption (Bottom Left) */}
      <div
        style={{
          position: 'absolute',
          bottom: '16px',
          left: '16px',
          right: '70px',
          zIndex: 5,
          color: '#ffffff',
          textShadow: '0 1px 4px rgba(0,0,0,0.6)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
          <Avatar src={reel.author?.avatar} size="sm" linkToProfile={true} username={reel.author?.username} />
          <Link
            to={`/profile/${reel.author?.username}`}
            style={{ fontWeight: 700, fontSize: '14px', color: '#ffffff' }}
          >
            {reel.author?.username}
          </Link>
        </div>

        {reel.caption && (
          <p style={{ fontSize: '13px', lineHeight: 1.4, marginBottom: '8px' }}>
            {reel.caption}
          </p>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', opacity: 0.9 }}>
          <Music size={12} />
          <span>Original audio • ConnectUp Reels</span>
        </div>
      </div>

      {/* Comments Drawer Popup */}
      {showComments && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            zIndex: 10,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '16px',
            color: '#ffffff',
            animation: 'fadeIn 0.2s ease',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.2)', paddingBottom: '10px' }}>
            <span style={{ fontWeight: 700, fontSize: '14px' }}>Comments ({commentsCount})</span>
            <button onClick={() => setShowComments(false)} style={{ color: '#ffffff', padding: '4px' }}>
              <X size={20} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', margin: '14px 0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {comments.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#9ca3af', fontSize: '13px', marginTop: '40px' }}>
                No comments yet. Be the first to comment!
              </div>
            ) : (
              comments.map((c) => (
                <div key={c.id} style={{ display: 'flex', gap: '10px', fontSize: '13px' }}>
                  <Avatar src={c.author?.avatar} size="xs" />
                  <div style={{ flex: 1 }}>
                    <span style={{ fontWeight: 700, marginRight: '6px' }}>{c.author?.username}</span>
                    <span>{c.text}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              placeholder="Add a comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '20px',
                border: '1px solid rgba(255,255,255,0.3)',
                background: 'rgba(255,255,255,0.1)',
                color: '#ffffff',
                fontSize: '13px',
              }}
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              style={{
                background: 'var(--brand-purple-pink)',
                border: 'none',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
              }}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
