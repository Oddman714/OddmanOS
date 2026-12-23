import { EventEmitter } from 'node:events';
export const bus = new EventEmitter(); bus.setMaxListeners(50);
export const emit = (type, data) => bus.emit('event', { type, data });
