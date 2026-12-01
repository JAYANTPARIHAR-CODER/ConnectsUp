import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, UsersRound } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Avatar from '../Common/Avatar';
import EmptyState from '../Common/EmptyState';

export default function SuggestedUsers({ limit = 5, compact = false, onSeeAll }) {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const { showToast } = useToast();

  const fetchRecommendations = useCallback(async ({ nextPage = 1, replace = true } = {}) => {
    setLoading(true); setError('');
    try {
      const response = await api.getSuggestedUsers(limit, nextPage);
      const recommendations = response.recommendations || (response.users || []).map((user) => ({ user, reason: 'Suggested for you', mutualFollowersCount: 0 }));
      setItems((current) => replace ? recommendations : [...current, ...recommendations.filter((next) => !current.some((item) => item.user.id === next.user.id))]);
      setPage(nextPage);
      setHasMore(Boolean(response.pagination?.hasMore));
    } catch (err) { setError(err.message || 'Could not load suggestions'); }
    finally { setLoading(false); }
  }, [limit]);

  useEffect(() => {
    fetchRecommendations();
    window.addEventListener('connectup:follow-change', fetchRecommendations);
    window.addEventListener('connectup:recommendations-change', fetchRecommendations);
    return () => {
      window.removeEventListener('connectup:follow-change', fetchRecommendations);
      window.removeEventListener('connectup:recommendations-change', fetchRecommendations);
    };
  }, [fetchRecommendations]);

  const follow = async (user) => {
    setBusyId(user.id);
    try {
      const response = await api.followUser(user.id);
      setItems((current) => current.filter((item) => item.user.id !== user.id));
      showToast(response.status === 'pending' ? 'Follow request sent' : 'Following user', 'success');
      window.dispatchEvent(new Event('connectup:recommendations-change'));
    } catch (err) { showToast(err.message || 'Could not follow user', 'error'); }
    finally { setBusyId(null); }
  };

  return <section className={`suggested-users ${compact ? 'suggested-users-compact' : ''}`}>
    <header className="suggested-users-header">
      <strong>Suggested for You</strong>
      <div className="suggested-users-actions">
        {onSeeAll && <button type="button" onClick={onSeeAll}>See All</button>}
        <button type="button" aria-label="Refresh recommendations" title="Refresh" onClick={() => fetchRecommendations()} disabled={loading}><RefreshCw size={15} className={loading ? 'suggested-spin' : ''} /></button>
      </div>
    </header>
    {loading && !items.length ? <div className="suggested-skeletons">{Array.from({ length: compact ? 3 : 4 }, (_, i) => <div className="suggested-skeleton" key={i} />)}</div>
      : error && !items.length ? <div className="suggested-error"><span>{error}</span><button onClick={() => fetchRecommendations()}>Try again</button></div>
      : !items.length ? <EmptyState icon={<UsersRound size={22} />} title="No suggestions yet" message="Check back soon for people to connect with." />
      : <div className="suggested-users-list">{items.map(({ user, reason, mutualFollowersCount }) => <article className="suggested-user-card" key={user.id}>
        <Avatar src={user.avatar} size="md" linkToProfile username={user.username} />
        <div className="suggested-user-info"><Link to={`/profile/${user.username}`} className="suggested-username">{user.username}</Link><span className="suggested-name">{user.name || 'ConnectUp User'}</span>
          {!compact && <><span className="suggested-reason">{reason}</span>{mutualFollowersCount > 0 && <span className="suggested-mutual">{mutualFollowersCount} mutual {mutualFollowersCount === 1 ? 'connection' : 'connections'}</span>}</>}
        </div>
        <button className="suggested-follow" disabled={busyId === user.id} onClick={() => follow(user)}>{busyId === user.id ? '…' : user.isPrivate ? 'Follow' : 'Follow'}</button>
      </article>)}</div>}
    {hasMore && <button className="suggested-load-more" disabled={loading} onClick={() => fetchRecommendations({ nextPage: page + 1, replace: false })}>{loading ? 'Loading…' : 'Load more'}</button>}
    <style>{`
      .suggested-users{display:flex;flex-direction:column;gap:12px}.suggested-users-header{display:flex;align-items:center;justify-content:space-between;color:var(--text-secondary);font-size:14px}.suggested-users-actions{display:flex;gap:12px;align-items:center}.suggested-users-actions button,.suggested-error button,.suggested-load-more{color:var(--brand-purple);font-size:12px;font-weight:700}.suggested-users-actions button:disabled{opacity:.5}.suggested-users-list{display:flex;flex-direction:column;gap:12px}.suggested-user-card{display:flex;align-items:center;gap:10px;min-width:0}.suggested-user-info{display:flex;flex:1;min-width:0;flex-direction:column}.suggested-username{font-size:13px;font-weight:700;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis}.suggested-name,.suggested-reason,.suggested-mutual{font-size:11px;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.suggested-reason{color:var(--brand-purple)}.suggested-follow{font-size:12px;color:var(--brand-purple);font-weight:700;flex-shrink:0}.suggested-follow:hover,.suggested-users-actions button:hover{opacity:.7}.suggested-skeletons{display:flex;flex-direction:column;gap:12px}.suggested-skeleton{height:44px;border-radius:9px;background:linear-gradient(90deg,var(--bg-tertiary),var(--bg-secondary),var(--bg-tertiary));background-size:200% 100%;animation:suggestedPulse 1.2s infinite}.suggested-error{font-size:12px;color:var(--text-secondary);display:flex;justify-content:space-between}.suggested-load-more{align-self:center;padding:6px}.suggested-spin{animation:suggestedRotate .8s linear infinite}@keyframes suggestedRotate{to{transform:rotate(360deg)}}@keyframes suggestedPulse{to{background-position:-200% 0}}.suggested-users-compact .suggested-user-card{gap:8px}
    `}</style>
  </section>;
}
