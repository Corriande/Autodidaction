const journey = () => !location.hash || location.hash.startsWith('#path=');
const initial = journey();
if (initial) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = './pathways.css';
  await new Promise((resolve) => {
    link.onload = resolve;
    link.onerror = resolve;
    document.head.append(link);
  });
  import('./pathways.js').catch(
    () =>
      (document.body.textContent =
        'Unable to load the guide. Serve the folder over HTTP and check paths.json.'),
  );
} else {
  await import('./app.js');
}
addEventListener('hashchange', () => {
  if (initial !== journey()) location.reload();
});
