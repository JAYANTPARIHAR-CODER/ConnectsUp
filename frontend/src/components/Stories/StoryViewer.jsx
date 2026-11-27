import React, { useState, useEffect, useRef } from 'react';
import { X, ChevronLeft, ChevronRight, Eye, UsersRound } from 'lucide-react';
import { api } from '../../services/api';
import Avatar from '../Common/Avatar';

export default function StoryViewer({ storyGroup, onClose, onComplete, onStoryViewed }) {
  const stories = storyGroup?.stories || [];
  const user = storyGroup?.user;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef(null);

  const currentStory = stories[currentIndex];
  const currentStoryId = currentStory?.id;

  // Record view on story display
  useEffect(() => {
    if (currentStoryId) {
      api.recordStoryView(currentStoryId)
        .then(() => onStoryViewed?.(currentStoryId, user?.id))
        .catch((error) => {
          console.error('Failed to record Story view:', error);
        });
    }
  }, [currentStoryId, onStoryViewed, user?.id]);

  // Timer & progress bar (5000ms duration per story)
  useEffect(() => {
    if (!currentStory || isPaused) return;

    setProgress(0);
    const intervalTime = 50; // update every 50ms
    const step = (intervalTime / 5000) * 100;

    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timerRef.current);
          handleNext();
          return 0;
        }
        return prev + step;
      });
    }, intervalTime);

    return () => clearInterval(timerRef.current);
  }, [currentIndex, isPaused, currentStory]);

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      if (onComplete) onComplete();
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  if (!currentStory) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.92)',
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        userSelect: 'none',
      }}
      onMouseDown={() => setIsPaused(true)}
      onMouseUp={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      {/* Close Button */}
      <button
        onClick={onClose}
        style={{
          position: 'absolute',
          top: '20px',
          right: '24px',
          color: '#ffffff',
          background: 'rgba(0,0,0,0.5)',
          borderRadius: '50%',
          padding: '8px',
          display: 'flex',
          zIndex: 10,
        }}
      >
        <X size={24} />
      </button>

      {/* Prev / Next Navigation Arrows */}
      {currentIndex > 0 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          style={{
            position: 'absolute',
            left: '20px',
            color: '#ffffff',
            background: 'rgba(255,255,255,0.2)',
            borderRadius: '50%',
            padding: '10px',
            display: 'flex',
            zIndex: 10,
          }}
        >
          <ChevronLeft size={28} />
        </button>
      )}

      <button
        onClick={(e) => {
          e.stopPropagation();
          handleNext();
        }}
        style={{
          position: 'absolute',
          right: '20px',
          color: '#ffffff',
          background: 'rgba(255,255,255,0.2)',
          borderRadius: '50%',
          padding: '10px',
          display: 'flex',
          zIndex: 10,
        }}
      >
        <ChevronRight size={28} />
      </button>

      {/* Story Box */}
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          height: '85vh',
          maxHeight: '740px',
          backgroundColor: '#111827',
          borderRadius: '16px',
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        }}
      >
        {/* Top Progress Bars */}
        <div
          style={{
            position: 'absolute',
            top: '12px',
            left: '12px',
            right: '12px',
            display: 'flex',
            gap: '4px',
            zIndex: 5,
          }}
        >
          {stories.map((s, idx) => (
            <div
              key={s.id}
              style={{
                flex: 1,
                height: '3px',
                backgroundColor: 'rgba(255, 255, 255, 0.35)',
                borderRadius: '2px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  backgroundColor: '#ffffff',
                  width:
                    idx < currentIndex
                      ? '100%'
                      : idx === currentIndex
                      ? `${progress}%`
                      : '0%',
                  transition: idx === currentIndex ? 'width 0.05s linear' : 'none',
                }}
              />
            </div>
          ))}
        </div>

        {/* User Details Header */}
        <div
          style={{
            position: 'absolute',
            top: '24px',
            left: '14px',
            right: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 5,
            color: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Avatar src={user?.avatar} size="sm" />
            <div>
              <span style={{ fontWeight: 700, fontSize: '13px', display: 'block' }}>
                {user?.username}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', opacity: 0.8 }}>
                  {new Date(currentStory.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                {currentStory.audience === 'close_friends' && (
                  <span
                    title="Close Friends"
                    aria-label="Close Friends Story"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 6px',
                      borderRadius: '10px',
                      background: 'rgba(0, 200, 83, 0.9)',
                      fontSize: '10px',
                    }}
                  >
                    <UsersRound size={11} />
                    Close Friends
                  </span>
                )}
              </div>
            </div>
          </div>

          {currentStory.viewsCount !== undefined && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', background: 'rgba(0,0,0,0.4)', padding: '3px 8px', borderRadius: '12px' }}>
              <Eye size={14} />
              <span>{currentStory.viewsCount} views</span>
            </div>
          )}
        </div>

        {/* Story Image */}
        {currentStory.mediaType === 'video' ? (
          <video
            src={currentStory.mediaUrl || currentStory.image}
            autoPlay
            playsInline
            muted
            aria-label="Story video"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        ) : (
          <img
            src={currentStory.mediaUrl || currentStory.image}
            alt="Story content"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        )}

        {/* Tap areas for mobile/desktop */}
        <div
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          style={{
            position: 'absolute',
            top: '60px',
            bottom: '0',
            left: '0',
            width: '35%',
            zIndex: 4,
            cursor: 'pointer',
          }}
        />
        <div
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          style={{
            position: 'absolute',
            top: '60px',
            bottom: '0',
            right: '0',
            width: '65%',
            zIndex: 4,
            cursor: 'pointer',
          }}
        />
      </div>
    </div>
  );
}
