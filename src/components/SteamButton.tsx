export function SteamButton() {
  return (
    <a className="btn steam" href="/auth/steam">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="currentColor" d="M12 2a10 10 0 0 0-9.96 9.2l5.35 2.21a2.83 2.83 0 0 1 1.6-.49l2.38-3.45v-.05a3.77 3.77 0 1 1 3.77 3.77h-.09l-3.4 2.42v.13a2.83 2.83 0 0 1-5.6.58L2.2 14.8A10 10 0 1 0 12 2Zm-4.72 15.17-1.23-.5a2.12 2.12 0 1 0 1.16-2.9l1.27.53a1.56 1.56 0 1 1-1.2 2.87Zm9.42-7.78a2.51 2.51 0 1 0-2.51 2.51 2.51 2.51 0 0 0 2.51-2.5Zm-4.4 0a1.89 1.89 0 1 1 1.89 1.89 1.89 1.89 0 0 1-1.89-1.89Z" />
      </svg>
      Sign in through Steam
    </a>
  );
}
