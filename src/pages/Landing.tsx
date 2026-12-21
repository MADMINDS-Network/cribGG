import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Me } from '../../shared/types';
import { SteamButton } from '../components/SteamButton';

export function Landing() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [demoMode, setDemoMode] = useState(false);
  const [params] = useSearchParams();

  useEffect(() => {
    api.me().then(setMe).catch(() => setMe(null));
    api.config().then((c) => setDemoMode(c.demoMode)).catch(() => {});
  }, []);

  return (
    <div className="landing">
      <div className="landing-bg" />
      <header className="topbar">
        <Link to="/" className="logo">crib<span>.gg</span></Link>
        {me && <Link className="btn ghost" to="/edit">My crib</Link>}
      </header>
      <main className="hero">
        <h1>Your CS inventory,<br /><em>on display.</em></h1>
        <p>
          Sign in with Steam, pick the skins you're proudest of, and hang them in your own 3D room.
          Share one link and anyone can walk through it in their browser.
        </p>
        {params.get('error') === 'login' && <p className="error">Steam sign-in didn't go through. Please try again.</p>}
        <div className="hero-actions">
          {me ? (
            <Link className="btn primary" to="/edit">Open my crib</Link>
          ) : (
            <SteamButton />
          )}
          <Link className="btn ghost" to="/r/demo">See an example room</Link>
          {demoMode && !me && <a className="btn link" href="/auth/demo">Try the editor without Steam</a>}
        </div>
        <ol className="steps">
          <li><b>1</b> Sign in through Steam. We only see your public profile and inventory.</li>
          <li><b>2</b> Pick skins for the wall frames and pedestals, then style the room.</li>
          <li><b>3</b> Share <code>crib.gg/r/you</code> with friends.</li>
        </ol>
      </main>
      <footer className="foot">
        Not affiliated with Valve. Counter-Strike and Steam are trademarks of Valve Corporation.
      </footer>
    </div>
  );
}
