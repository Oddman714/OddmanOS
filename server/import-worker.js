import { parentPort, workerData } from 'node:worker_threads';
import { importFile } from './importer.js';
try { parentPort.postMessage({ ok: importFile(workerData.file, workerData.name) }); } catch (e) { parentPort.postMessage({ error: e.message }); }
