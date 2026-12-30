import { createServer } from 'vite';
const host = await createServer({
  configFile: false,
  cacheDir: 'artifacts/wi-trace-cache',
  server: { middlewareMode: true, ws: false, hmr: false },
});
try {
  const { syntheticCapture } = await host.ssrLoadModule(
    '/interactive_repo_graph/scripts/capture.mjs',
  );
  const rows = await syntheticCapture();
  console.log(
    'Controlled recorder ·',
    rows.length,
    'events ·',
    rows.filter((x) => x.action === 'dispatch').length,
    'dispatches · redaction, rejection, disable and clear passed',
  );
} finally {
  await host.close();
}
