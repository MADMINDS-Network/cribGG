import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Showroom } from '../components/Showroom';
import { api } from '../lib/api';
import { itemImageUrl } from '../lib/itemArt';
import { SLOTS, THEMES } from '../../shared/room';
import type { InventoryItem, Me, Room, RoomStyle } from '../../shared/types';

type Assignments = Record<string, InventoryItem | undefined>;

export function Editor() {
  const navigate = useNavigate();
  const [me, setMe] = useState<Me | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[] | null>(null);
  const [invError, setInvError] = useState<string | null>(null);
  const [invNote, setInvNote] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [style, setStyle] = useState<RoomStyle>(THEMES[0]);
  const [assigned, setAssigned] = useState<Assignments>({});
  const [selected, setSelected] = useState<string | null>(SLOTS[0].id);

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [tab, setTab] = useState<'skins' | 'room'>('skins');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadInventory = useCallback(async (refresh = false) => {
    setInvError(null);
    try {
      const inv = await api.inventory(refresh);
      setInventory(inv.items);
      setInvNote(inv.stale ? `Showing your inventory from ${new Date(inv.fetchedAt).toLocaleString()}. ${inv.stale}` : null);
    } catch (err) {
      setInvError((err as Error).message);
      setInventory((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    api.me().then((user) => {
      if (!user) return navigate('/', { replace: true });
      setMe(user);
      api.myRoom().then((r) => {
        setRoom(r);
        setTitle(r.title);
        setSlug(r.slug);
        setStyle(r.style);
        setAssigned(Object.fromEntries(r.slots.map((s) => [s.slot, s.item])));
      });
      loadInventory();
    });
  }, [navigate, loadInventory]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const placedIds = useMemo(() => new Set(Object.values(assigned).filter(Boolean).map((i) => i!.id)), [assigned]);
  const types = useMemo(() => ['all', ...new Set((inventory ?? []).map((i) => i.type))], [inventory]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (inventory ?? []).filter((i) =>
      (typeFilter === 'all' || i.type === typeFilter) && (!q || i.marketName.toLowerCase().includes(q)));
  }, [inventory, query, typeFilter]);

  const change = () => { setDirty(true); setSaveMsg(null); };

  function placeItem(item: InventoryItem) {
    if (!selected) return;
    setAssigned((prev) => {
      const next = { ...prev };
      // An item can only hang in one place: move it if it was already shown elsewhere.
      for (const k of Object.keys(next)) if (next[k]?.id === item.id) delete next[k];
      next[selected] = item;
      return next;
    });
    change();
    // Jump to the next empty slot so filling the room is quick.
    const order = SLOTS.map((s) => s.id);
    const start = order.indexOf(selected);
    const nextEmpty = [...order.slice(start + 1), ...order.slice(0, start)].find((id) => !assigned[id] && id !== selected);
    if (nextEmpty) setSelected(nextEmpty);
  }

  function clearSlot(id: string) {
    setAssigned((prev) => { const next = { ...prev }; delete next[id]; return next; });
    change();
  }

  function updateStyle(patch: Partial<RoomStyle>) {
    setStyle((s) => ({ ...s, ...patch, theme: patch.theme ?? 'custom' }));
    change();
  }

  async function save() {
    setSaving(true);
    setSaveMsg(null);
    try {
      const saved = await api.saveRoom({
        slug, title, style,
        slots: Object.entries(assigned).filter(([, i]) => i).map(([slot, i]) => ({ slot, itemId: i!.id })),
      });
      setRoom(saved);
      setSlug(saved.slug);
      setDirty(false);
      setSaveMsg({ ok: true, text: 'Saved. Your link is live.' });
    } catch (err) {
      setSaveMsg({ ok: false, text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  const shareUrl = room?.updatedAt ? `${window.location.origin}/r/${room.slug}` : null;
  const selectedSlot = SLOTS.find((s) => s.id === selected);
  const selectedItem = selected ? assigned[selected] : undefined;

  if (!me || !room) return <div className="loading">Loading your crib…</div>;

  return (
    <div className="editor">
      <aside className="panel">
        <header className="panel-head">
          <Link to="/" className="logo">crib<span>.gg</span></Link>
          <div className="me">
            {me.avatar && <img src={me.avatar} alt="" />}
            <span>{me.name}</span>
            <button className="btn link small" onClick={() => api.logout().then(() => navigate('/'))}>Sign out</button>
          </div>
        </header>

        <nav className="tabs">
          <button className={tab === 'skins' ? 'on' : ''} onClick={() => setTab('skins')}>Skins</button>
          <button className={tab === 'room' ? 'on' : ''} onClick={() => setTab('room')}>Room &amp; link</button>
        </nav>

        {tab === 'skins' ? (
          <section className="skins">
            <div className="slot-bar">
              <div>
                <small>Placing into</small>
                <b>{selectedSlot?.label ?? 'Click a frame or pedestal in the room'}</b>
              </div>
              {selectedItem && <button className="btn ghost small" onClick={() => clearSlot(selected!)}>Remove</button>}
            </div>
            <div className="filters">
              <input placeholder="Search your skins" value={query} onChange={(e) => setQuery(e.target.value)} />
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                {types.map((t) => <option key={t} value={t}>{t === 'all' ? 'All types' : t}</option>)}
              </select>
              <button className="btn ghost small" title="Reload from Steam" onClick={() => loadInventory(true)}>↻</button>
            </div>
            {invError && <p className="error">{invError}</p>}
            {invNote && <p className="note">{invNote}</p>}
            {inventory === null ? (
              <p className="muted">Loading your inventory from Steam…</p>
            ) : visible.length === 0 && !invError ? (
              <p className="muted">No skins match.</p>
            ) : (
              <ul className="grid">
                {visible.map((item) => (
                  <li key={item.id}>
                    <button
                      className={`card ${placedIds.has(item.id) ? 'placed' : ''} ${selectedItem?.id === item.id ? 'current' : ''}`}
                      style={{ '--rarity': `#${item.color}` } as CSSProperties}
                      onClick={() => placeItem(item)}
                      disabled={!selected}
                      title={item.marketName}
                    >
                      <img src={itemImageUrl(item)} alt="" loading="lazy" />
                      <span className="name">{item.name}</span>
                      {item.exterior && <span className="ext">{item.exterior}</span>}
                      {placedIds.has(item.id) && <span className="badge">On display</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className="room-settings">
            <label>
              Room title
              <input value={title} maxLength={60} onChange={(e) => { setTitle(e.target.value); change(); }} />
            </label>
            <label>
              Share link
              <div className="slug">
                <span>{window.location.host}/r/</span>
                <input value={slug} maxLength={24}
                  onChange={(e) => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); change(); }} />
              </div>
            </label>
            <div>
              <div className="label">Theme</div>
              <div className="themes">
                {THEMES.map((t) => (
                  <button key={t.theme} className={style.theme === t.theme ? 'on' : ''}
                    onClick={() => updateStyle({ ...t })}
                    style={{ background: t.wall, color: t.accent, borderColor: style.theme === t.theme ? t.accent : undefined }}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="row">
              <label>Walls <input type="color" value={style.wall} onChange={(e) => updateStyle({ wall: e.target.value })} /></label>
              <label>Accent <input type="color" value={style.accent} onChange={(e) => updateStyle({ accent: e.target.value })} /></label>
              <label>
                Floor
                <select value={style.floor} onChange={(e) => updateStyle({ floor: e.target.value as RoomStyle['floor'] })}>
                  <option value="wood">Wood</option>
                  <option value="concrete">Concrete</option>
                  <option value="checker">Checker</option>
                  <option value="carpet">Carpet</option>
                </select>
              </label>
            </div>
          </section>
        )}

        <footer className="panel-foot">
          {saveMsg && <p className={saveMsg.ok ? 'ok' : 'error'}>{saveMsg.text}</p>}
          <div className="save-row">
            <button className="btn primary" disabled={saving || (!dirty && !!room.updatedAt)} onClick={save}>
              {saving ? 'Saving…' : dirty || !room.updatedAt ? 'Save room' : 'Saved'}
            </button>
            {shareUrl && <ShareButton url={shareUrl} />}
            {shareUrl && <a className="btn ghost" href={`/r/${room.slug}`} target="_blank" rel="noreferrer">View</a>}
          </div>
          <small className="muted">{Object.values(assigned).filter(Boolean).length} of {SLOTS.length} spots filled</small>
        </footer>
      </aside>

      <main className="stage">
        <Showroom
          style={style}
          items={assigned}
          editable
          selected={selected}
          onSlotClick={(id) => { setSelected(id); setTab('skins'); }}
        />
        <div className="stage-hint">Drag to look around · scroll to zoom · click a frame or pedestal to choose what goes there</div>
      </main>
    </div>
  );
}

export function ShareButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="btn ghost"
      onClick={async () => {
        if (navigator.share && /Mobi/i.test(navigator.userAgent)) {
          await navigator.share({ url, title: 'My crib on crib.gg' }).catch(() => {});
          return;
        }
        await navigator.clipboard.writeText(url).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? 'Link copied' : 'Copy link'}
    </button>
  );
}
