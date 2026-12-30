// Serve only the public explorer assets, even from a development checkout.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = new URL('../../', import.meta.url);
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.css': 'text/css',
  '.json': 'application/json',
};
export async function serve(prefix = '/', port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (!path.startsWith(prefix)) throw Error();
      const relative = path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : '');
      if (
        !/^(?:index\.html|interactive_repo_graph\/(?:index\.html|(?:graph|paths)\.json|[\w-]+\.(?:js|css|svg)))$/.test(
          relative,
        )
      )
        throw Error();
      const body = await readFile(new URL(relative, root));
      res
        .writeHead(200, {
          'Content-Type': types[extname(relative)] + '; charset=utf-8',
          'Cache-Control': 'no-store',
        })
        .end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  await new Promise((resolve, reject) =>
    server.on('error', reject).listen(port, '127.0.0.1', resolve),
  );
  return { server, url: 'http://127.0.0.1:' + server.address().port + prefix };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await serve('/', Number(process.argv[2] || 5174));
  console.log(`Architecture Explorer   ${url}interactive_repo_graph/`);
}
