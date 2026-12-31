import { shared } from '/shared.js';
import { lib } from '/lib/styles/lib.js';

export const a = () => shared('a') + lib();
export const later = () => import('/lazy.js');
