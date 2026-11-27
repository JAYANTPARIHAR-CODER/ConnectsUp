import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, Image as ImageIcon, Film, X, Plus, Info } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../Common/Modal';
import Button from '../Common/Button';

export default function CreatePostModal({ isOpen, onClose, onCreated }) {
  const { user } = useAuth();
  const { showToast} = useToast();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('post'); // 'post' | 'story' | 'reel'
  const [caption, setCaption] = useState('');
  const [loading, setLoading] = useState(false);

  // Post / Story Image State
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [manualUrl, setManualUrl] = useState('');

  // Reel Video State
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState('');

  const resetForm = () => {
    setCaption('');
    setSelectedFiles([]);
    setPreviews([]);
    setManualUrl('');
    setVideoFile(null);
    setVideoPreview('');
  };

  const handleImageFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    setSelectedFiles((prev) => [...prev, ...files]);

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviews((prev) => [...prev, reader.result]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleVideoFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setVideoFile(file);
      setVideoPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (activeTab === 'post') {
        let finalImages = [];

        // Upload local files
        if (selectedFiles.length > 0) {
          for (const f of selectedFiles) {
            const res = await api.uploadFile(f);
            if (res.success && res.file) {
              finalImages.push(res.file.url);
            }
          }
        }

        // Add manual URL if entered
        if (manualUrl.trim()) {
          finalImages.push(manualUrl.trim());
        }

        if (finalImages.length === 0) {
          throw new Error('Please upload at least one image or provide an image URL');
        }

        await api.createPost({
          caption: caption.trim(),
          images: finalImages,
        });

        showToast('🎉 Photo posted! Appears on Home Feed & Profile (saved to backend/uploads/)', 'success', 5000);
      } else if (activeTab === 'story') {
        let storyUrl = manualUrl.trim();
        if (selectedFiles.length > 0) {
          const res = await api.uploadFile(selectedFiles[0]);
          if (res.success && res.file) {
            storyUrl = res.file.url;
          }
        }

        if (!storyUrl) {
          throw new Error('Please provide an image for the story');
        }

        await api.createStory(storyUrl);
        showToast('Story published! Visible for 24 hours ✨', 'success');
      } else if (activeTab === 'reel') {
        let reelVideoUrl = manualUrl.trim();
        if (videoFile) {
          const res = await api.uploadFile(videoFile);
          if (res.success && res.file) {
            reelVideoUrl = res.file.url;
          }
        }

        if (!reelVideoUrl) {
          throw new Error('Please select a video file or provide a video URL');
        }

        await api.createReel({
          videoUrl: reelVideoUrl,
          caption: caption.trim(),
        });

        showToast('Reel uploaded successfully! 🎬', 'success');
      }

      resetForm();
      if (onCreated) onCreated();
      onClose();
      // Navigate to Home Feed so user immediately sees their post at top
      if (activeTab === 'post') {
        navigate('/');
      } else if (activeTab === 'reel') {
        navigate('/reels');
      }
    } catch (err) {
      showToast(err.message || 'Failed to publish', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Content" maxWidth="580px">
      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-color)',
          marginBottom: '20px',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('post')}
          style={{
            flex: 1,
            padding: '12px',
            fontWeight: 700,
            fontSize: '14px',
            borderBottom: activeTab === 'post' ? '2px solid var(--brand-pink)' : 'none',
            color: activeTab === 'post' ? 'var(--brand-pink)' : 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <ImageIcon size={18} />
          <span>New Post</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('story')}
          style={{
            flex: 1,
            padding: '12px',
            fontWeight: 700,
            fontSize: '14px',
            borderBottom: activeTab === 'story' ? '2px solid var(--brand-pink)' : 'none',
            color: activeTab === 'story' ? 'var(--brand-pink)' : 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <UploadCloud size={18} />
          <span>New Story</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reel')}
          style={{
            flex: 1,
            padding: '12px',
            fontWeight: 700,
            fontSize: '14px',
            borderBottom: activeTab === 'reel' ? '2px solid var(--brand-pink)' : 'none',
            color: activeTab === 'reel' ? 'var(--brand-pink)' : 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <Film size={18} />
          <span>New Reel</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* POST or STORY Media Upload */}
        {(activeTab === 'post' || activeTab === 'story') && (
          <div>
            {previews.length > 0 ? (
              <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '8px' }}>
                {previews.map((preview, i) => (
                  <div
                    key={i}
                    style={{
                      position: 'relative',
                      width: activeTab === 'story' ? '180px' : '130px',
                      height: activeTab === 'story' ? '240px' : '130px',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      flexShrink: 0,
                    }}
                  >
                    <img src={preview} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      style={{
                        position: 'absolute',
                        top: '4px',
                        right: '4px',
                        background: 'rgba(0,0,0,0.6)',
                        color: '#ffffff',
                        borderRadius: '50%',
                        padding: '4px',
                        display: 'flex',
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}

                {activeTab === 'post' && (
                  <label
                    style={{
                      width: '130px',
                      height: '130px',
                      border: '2px dashed var(--border-color)',
                      borderRadius: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <Plus size={24} color="var(--text-secondary)" />
                    <input type="file" accept="image/*" multiple onChange={handleImageFileChange} style={{ display: 'none' }} />
                  </label>
                )}
              </div>
            ) : (
              <label
                style={{
                  border: '2px dashed var(--border-color)',
                  borderRadius: '12px',
                  height: '160px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  backgroundColor: 'var(--bg-secondary)',
                }}
              >
                <UploadCloud size={32} color="var(--brand-purple)" />
                <span style={{ fontWeight: 600, fontSize: '13px' }}>
                  {activeTab === 'post' ? 'Upload photos (multiple supported)' : 'Upload story photo'}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>JPG, PNG, WebP up to 50MB</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple={activeTab === 'post'}
                  onChange={handleImageFileChange}
                  style={{ display: 'none' }}
                />
              </label>
            )}

            <div className="input-group" style={{ marginTop: '12px' }}>
              <label className="input-label">Or Image URL</label>
              <input
                type="url"
                className="input-field"
                placeholder="https://images.unsplash.com/..."
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* REEL Video Upload */}
        {activeTab === 'reel' && (
          <div>
            {videoPreview ? (
              <div style={{ position: 'relative', height: '240px', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#000' }}>
                <video src={videoPreview} controls style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                <button
                  type="button"
                  onClick={() => {
                    setVideoFile(null);
                    setVideoPreview('');
                  }}
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    background: 'rgba(0,0,0,0.6)',
                    color: '#ffffff',
                    padding: '4px 10px',
                    borderRadius: '20px',
                    fontSize: '12px',
                  }}
                >
                  Change
                </button>
              </div>
            ) : (
              <label
                style={{
                  border: '2px dashed var(--border-color)',
                  borderRadius: '12px',
                  height: '160px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  backgroundColor: 'var(--bg-secondary)',
                }}
              >
                <Film size={32} color="var(--brand-pink)" />
                <span style={{ fontWeight: 600, fontSize: '13px' }}>Select short video file for Reel</span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>MP4, WebM (under 50MB)</span>
                <input type="file" accept="video/mp4,video/webm" onChange={handleVideoFileChange} style={{ display: 'none' }} />
              </label>
            )}

            <div className="input-group" style={{ marginTop: '12px' }}>
              <label className="input-label">Or Video URL</label>
              <input
                type="url"
                className="input-field"
                placeholder="https://assets.mixkit.co/videos/..."
                value={manualUrl}
                onChange={(e) => {
                  setManualUrl(e.target.value);
                  if (!videoFile) setVideoPreview(e.target.value);
                }}
              />
            </div>
          </div>
        )}

        {/* Caption (for Post & Reel) */}
        {activeTab !== 'story' && (
          <div className="input-group">
            <label className="input-label">Caption & Hashtags</label>
            <textarea
              className="input-field"
              rows={3}
              placeholder="Write a caption... (e.g., Coding day! #developer #react #connectup)"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              style={{ resize: 'none' }}
            />
          </div>
        )}

        {/* Post Destination Notice */}
        <div
          style={{
            padding: '10px 14px',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '12px',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            lineHeight: 1.4,
          }}
        >
          <Info size={16} color="var(--brand-purple)" style={{ flexShrink: 0 }} />
          <span>
            <strong>Where does this post go?</strong> It will appear at the top of the <strong>Home Feed</strong> and under the <strong>Posts tab on your Profile</strong>.
          </span>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={loading}
            disabled={
              activeTab === 'reel'
                ? !videoFile && !manualUrl
                : previews.length === 0 && !manualUrl
            }
          >
            {activeTab === 'post' ? 'Share Post' : activeTab === 'story' ? 'Share to Story' : 'Publish Reel'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
