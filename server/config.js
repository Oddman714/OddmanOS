import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = path.resolve(process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || (fs.existsSync('/data') ? '/data' : path.join(ROOT, '.data')));
export const NO_VOLUME = !!process.env.RAILWAY_ENVIRONMENT_NAME && !process.env.RAILWAY_VOLUME_MOUNT_PATH;
export const PORT = Number(process.env.PORT || 8080);
export const PASSCODE = process.env.PASSCODE || '';
export const OWNER = process.env.OWNER_NAME || 'Ryan';
export const GITHUB_TOKEN = process.env.GITHUB_TOKEN || '';
export const ROOM_GID = 2000;
export const ENGINES = ['claude', 'chatgpt', 'grok'];
export const NAMES = { o: 'O', claude: 'Claude', chatgpt: 'ChatGPT', grok: 'Grok', you: OWNER };
export const UIDS = { claude: 2001, chatgpt: 2002, grok: 2003 };
export const IS_ROOT = process.getuid?.() === 0 && process.env.NO_ISOLATION !== '1';
export const dirs = {
  home: (e) => path.join(DATA, 'home', e),
  work: (room) => path.join(DATA, 'rooms', room),
  snap: (room) => path.join(DATA, 'snaps', room + '.git'),
  tmp: path.join(DATA, 'tmp')
};

export function prepare() {
  for (const d of [DATA, path.join(DATA, 'home'), path.join(DATA, 'rooms')]) fs.mkdirSync(d, { recursive: true });
  for (const d of [path.join(DATA, 'snaps'), dirs.tmp]) { fs.mkdirSync(d, { recursive: true }); fs.chmodSync(d, 0o700); }
  for (const d of [DATA, path.join(DATA, 'home'), path.join(DATA, 'rooms')]) fs.chmodSync(d, 0o711);
  for (const e of ENGINES) {
    const h = dirs.home(e);
    fs.mkdirSync(h, { recursive: true }); fs.chmodSync(h, 0o700);
    if (IS_ROOT) fs.chownSync(h, UIDS[e], ROOM_GID);
  }
}
