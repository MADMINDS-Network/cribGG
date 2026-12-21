import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Showroom } from '../components/Showroom';
import { ShareButton } from './Editor';
import { api } from '../lib/api';
import { itemImageUrl } from '../lib/itemArt';
import { SLOTS } from '../../shared/room';
import type { Room } from '../../shared/types';

export function Viewer() {
  const { slug = '' } = useParams();
  const [room, setRoom] = useState<Room | null>(null);
  const [views, setViews] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);

  useEffect(() => {
    setRoom(null);
    setError(null);
    api.room(slug).then((r) => { setRoom(r.room); setViews(r.views); }).catch((e) => setError((e as Error).message));
  }, [slug]);

  useEffect(() => {
    if (room) document.title = `${room.title} · crib.gg`;
  }, [room]);

  const items = useMemo(() => Object.fromEntries((room?.slots ?? []).map((s) => [s.slot, s.item])), [room]);
  // Tour order: walk the filled spots in the room's slot order.
  const tour = useMemo(() => SLOTS.filter((s) => items[s.id]).map((s) => s.id), [items]);
  const focusedItem = focused ? items[focused] : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!tour.length) return;
      if (e.key === 'Escape') setFocused(null);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const i = focused ? tour.indexOf(focused) : -1;
        const step = e.key === 'ArrowRight' ? 1 : -1;
        setFocused(tour[(i + step + tour.length) % tour.length]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tour, focused]);

  if (error) {
    return (
      <div className="loading">
        <p>{error === 'Room not found.' ? "This crib doesn't exist (yet)." : error}</p>
        <Link className="btn primary" to="/">Make your own</Link>
      </div>
    );
  }
  if (!room) return <div className="loading">Opening the door…</div>;

  const step = (d: number) => {
    const i = focused ? tour.indexOf(focused) : -1;
    setFocused(tour[(i + d + tour.length) % tour.length]);
  };

  return (
    <div className="viewer">
      <Showroom style={room.style} items={items} focused={focused}
        onSlotClick={(id) => items[id] && setFocused(id)} onBackgroundClick={() => setFocused(null)} />

      <header className="viewer-top">
        <Link to="/" className="logo">crib<span>.gg</span></Link>
        <div className="owner">
          {room.ownerAvatar && <img src={room.ownerAvatar} alt="" />}
          <div>
            <b>{room.title}</b>
            <small>{room.slots.length} skins · {views.toLocaleString()} views</small>
          </div>
        </div>
        <div className="actions">
          <ShareButton url={window.location.href} />
          <Link className="btn primary" to="/">Build your crib</Link>
        </div>
      </header>

      {tour.length > 0 && (
        <div className="tour">
          <button className="btn ghost" onClick={() => step(-1)} aria-label="Previous skin">‹</button>
          {focusedItem ? (
            <div className="item-card" style={{ borderColor: `#${focusedItem.color}` }}>
              <img src={itemImageUrl(focusedItem)} alt="" />
              <div>
                <b>{focusedItem.name}</b>
                <small style={{ color: `#${focusedItem.color}` }}>
                  {focusedItem.rarity}{focusedItem.exterior ? ` · ${focusedItem.exterior}` : ''}
                </small>
                <a href={`https://steamcommunity.com/market/listings/730/${encodeURIComponent(focusedItem.marketName)}`}
                  target="_blank" rel="noreferrer">View on Steam Market</a>
              </div>
              <button className="btn link small" onClick={() => setFocused(null)}>✕</button>
            </div>
          ) : (
            <button className="btn ghost" onClick={() => step(1)}>Take the tour</button>
          )}
          <button className="btn ghost" onClick={() => step(1)} aria-label="Next skin">›</button>
        </div>
      )}
    </div>
  );
}
