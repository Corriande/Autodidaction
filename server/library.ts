import { lstat, realpath, readdir, open } from 'node:fs/promises';
import { constants } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { isAbsolute, join, relative } from 'node:path';

// Only the person starting Desktop can grant this root. No browser-set path.
export function localLibrary(root: string) {
  if (!isAbsolute(root)) throw Error('Choose an absolute library root.');
  const generation = randomUUID();
  const identity = async () => {
    const info = await lstat(root);
    if (!info.isDirectory()) throw Error('Library directory is unavailable.');
    return JSON.stringify([await realpath(root), info.dev, info.ino]);
  };
  let chosen: string | undefined;
  async function checkRoot() {
    const current = await identity();
    if (chosen && current !== chosen) throw Error('The library root changed. Restart Desktop.');
    chosen = current;
    return await realpath(root);
  }
  const allowed = (name: string) => !name.startsWith('.') && !/[\\/\0]/.test(name);
  const file = (name: string) => /\.(pdf|txt)$/i.test(name);
  const resolve = async (path: string) => {
    const base = await checkRoot();
    const parts = path.split('/');
    if (parts.length > 16 || parts.some((n) => !n || !allowed(n)))
      throw Error('Invalid library name.');
    let full = base;
    for (const part of parts) {
      full = join(full, part);
      if ((await lstat(full)).isSymbolicLink()) throw Error('Links are not opened.');
    }
    const canonical = await realpath(full);
    if (canonical !== full || relative(base, canonical).startsWith('..'))
      throw Error('Outside library.');
    return full;
  };
  return {
    async list(signal?: AbortSignal) {
      const files: string[] = [];
      const base = await checkRoot();
      let skipped = 0,
        inspected = 0;
      const visit = async (dir: string): Promise<void> => {
        for (const name of await readdir(dir ? await resolve(dir) : base)) {
          signal?.throwIfAborted();
          if (inspected >= 2000 || files.length >= 200) return;
          inspected++;
          if (!allowed(name)) continue;
          const path = dir ? dir + '/' + name : name;
          try {
            const resolved = await resolve(path);
            const info = await lstat(resolved);
            if (info.isDirectory()) await visit(path);
            else if (info.isFile() && file(name)) files.push(path);
          } catch {
            skipped++;
          }
        }
      };
      await visit('');
      signal?.throwIfAborted();
      await checkRoot();
      return { generation, files, skipped, limited: inspected >= 2000 || files.length >= 200 };
    },
    async read(token: string, path: string, signal?: AbortSignal) {
      if (token !== generation || !file(path)) throw Error('Rescan to open this file.');
      const target = await resolve(path);
      const initial = await lstat(target);
      if (!initial.isFile() || initial.size > 134217728) throw Error('Unsupported file size.');
      const handle = await open(
        target,
        constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
      );
      try {
        const verify = async () => {
          const now = await handle.stat();
          const current = await lstat(await resolve(path));
          for (const i of [now, current])
            if (
              !i.isFile() ||
              i.dev !== initial.dev ||
              i.ino !== initial.ino ||
              i.size !== initial.size ||
              i.mtimeMs !== initial.mtimeMs
            )
              throw Error('File changed.');
        };
        await verify();
        const buffer = Buffer.alloc(initial.size);
        let offset = 0;
        while (offset < buffer.length) {
          signal?.throwIfAborted();
          const { bytesRead } = await handle.read(
            buffer,
            offset,
            Math.min(1048576, buffer.length - offset),
            offset,
          );
          if (!bytesRead) throw Error('Short file.');
          offset += bytesRead;
        }
        await verify();
        return buffer;
      } finally {
        await handle.close();
      }
    },
  };
}
