import React, { useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Modal from '../Common/Modal';
import Button from '../Common/Button';

export default function CreateStoryModal({ isOpen, onClose, onStoryCreated }) {
  const { showToast } = useToast();
  const [imageUrl, setImageUrl] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [visibility, setVisibility] = useState('public');
  const [mediaType, setMediaType] = useState('image');

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      setFile(selected);
      setMediaType(selected.type.startsWith('video/') ? 'video' : 'image');
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(selected);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!preview && !imageUrl) {
      return showToast('Please select an image or provide a URL', 'error');
    }

    setLoading(true);
    try {
      let finalImageUrl = imageUrl;
      if (file) {
        // Upload file to backend /api/upload
        const uploadRes = await api.uploadFile(file);
        if (uploadRes.success && uploadRes.file) {
          finalImageUrl = uploadRes.file.url;
        }
      }

      await api.createStory(finalImageUrl, visibility, mediaType);
      showToast('Story posted successfully! Visible for 24 hours ✨', 'success');
      if (onStoryCreated) onStoryCreated();
    } catch (err) {
      showToast(err.message || 'Failed to post story', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add to Your Story">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {preview ? (
          <div style={{ position: 'relative', width: '100%', height: '320px', borderRadius: '12px', overflow: 'hidden' }}>
            {mediaType === 'video' ? (
              <video src={preview} muted autoPlay loop playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <img src={preview} alt="Story preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            )}
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPreview(null);
                setMediaType('image');
              }}
              style={{
                position: 'absolute',
                top: '10px',
                right: '10px',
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
              height: '200px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: 'pointer',
              backgroundColor: 'var(--bg-secondary)',
            }}
          >
            <UploadCloud size={36} color="var(--brand-purple)" />
            <span style={{ fontWeight: 600, fontSize: '14px' }}>Click to upload story photo</span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Images or MP4 video up to 50MB</span>
            <input type="file" accept="image/*,video/mp4" onChange={handleFileChange} style={{ display: 'none' }} />
          </label>
        )}

        <div className="input-group">
          <label className="input-label">Or Image URL</label>
          <input
            type="url"
            className="input-field"
            placeholder="https://..."
            value={imageUrl}
            onChange={(e) => {
              setImageUrl(e.target.value);
              if (!file) setPreview(e.target.value);
            }}
          />
        </div>

        <div className="input-group">
          <label className="input-label">Story Audience</label>
          <select
            className="input-field"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
          >
            <option value="public">Your Story</option>
            <option value="close_friends">Close Friends</option>
          </select>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading} disabled={!preview && !imageUrl}>
            Share to Story
          </Button>
        </div>
      </form>
    </Modal>
  );
}
