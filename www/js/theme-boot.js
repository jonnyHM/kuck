// Before the app loads: follow the phone's dark setting at once, so a dark phone never flashes a white screen.
// The saved choice (Settings > Appearance) is applied a moment later by the app.
try {
  if (
    localStorage.getItem('kuck-theme') === 'dark' ||
    (localStorage.getItem('kuck-theme') !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  )
    document.documentElement.classList.add('dk');
} catch (e) {
  /* default: light */
}
