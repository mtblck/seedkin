// Types for portrait-queue.js, so test/site.test.ts type-checks against the plain-JS site module.

/** What the queue needs of an <img data-portrait>. */
export interface PortraitImage {
  dataset: { portrait?: string };
  src: string;
  alt: string;
  closest: (selector: string) => { remove: () => void } | null;
}

export function portraitQueue<T extends PortraitImage>(options: {
  imgs: T[];
  draw: (name: string, seed: string, animate: boolean) => Promise<string>;
  nextTask: () => Promise<void>;
  everywhere: () => boolean;
}): {
  paint: (seed: string, animate: boolean) => Promise<void>;
  see: (img: T, visible: boolean) => Promise<void>;
};
