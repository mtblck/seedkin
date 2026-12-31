import { shared } from '/shared.js';

self.addEventListener('message', () => self.postMessage(shared('a worker')));
