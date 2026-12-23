// What the bots have to work with on this server, tested by asking each tool for its version.
import { execFile } from 'node:child_process';
const ok = (c, a) => new Promise((y) => execFile(c, a, { timeout: 20000 }, (e) => y(!e)));
let memo = null;
export const kit = () => memo ||= (async () => { const [office, py, pdf, media, web] = await Promise.all([ok('soffice', ['--version']), ok('python3', ['-c', 'import docx, openpyxl, pptx, pypdf, pdfplumber, reportlab, PIL']), ok('pdftotext', ['-v']), ok('ffmpeg', ['-version']), ok('look', ['--test'])]); const l = [{ id: 'doc', name: 'Word, Excel and slides', on: office && py }, { id: 'pdf', name: 'PDFs', on: pdf && py }, { id: 'media', name: 'Images, audio and video', on: media }, { id: 'web', name: 'A real browser', on: web }]; if (l.some((x) => !x.on)) setTimeout(() => { memo = null; }, 60000).unref(); return l; })();
