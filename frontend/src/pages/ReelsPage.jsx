import React, { useState, useEffect } from 'react';
import { Film, Plus } from 'lucide-react';
import { api } from '../services/api';
import ReelItem from '../components/Reels/ReelItem';
import CreatePostModal from '../components/Feed/CreatePostModal';
import Loader from '../components/Common/Loader';
import EmptyState from '../components/Common/EmptyState';

export default function ReelsPage() {
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const fetchReels = async () => {
    try {
      const res = await api.getReels();
      if (res.success) {
        setReels(res.reels || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReels();
  }, []);

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '500px',
        margin: '0 auto',
        padding: '20px 16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        position: 'relative',
      }}
    >
      {/* Top Bar with Upload Reel action */}
      <div
        style={{
          width: '100%',
          maxWidth: '380px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '18px' }}>
          <Film size={22} color="var(--brand-pink)" />
          <span>ConnectUp Reels</span>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="btn btn-primary btn-sm"
          style={{ borderRadius: '20px' }}
        >
          <Plus size={16} />
          <span>Upload Reel</span>
        </button>
      </div>

      {loading ? (
        <Loader text="Loading Reels feed..." />
      ) : reels.length === 0 ? (
        <EmptyState
          icon={<Film size={32} />}
          title="No Reels uploaded yet"
          message="Upload your first short video reel to inspire the community!"
          actionText="Upload a Reel"
          onAction={() => setIsCreateOpen(true)}
        />
      ) : (
        <div style={{ width: '100%' }}>
          {reels.map((reel, idx) => (
            <ReelItem
              key={reel.id}
              reel={reel}
              isActive={idx === activeIndex}
            />
          ))}
        </div>
      )}

      {isCreateOpen && (
        <CreatePostModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onCreated={fetchReels}
        />
      )}
    </div>
  );
}
