/** Bundles the module scripts the given pages load into `<out>/assets/`, and returns a rewriter for the pages. */
export function bundleSite(options: { root: string; out: string; pages: string[] }): Promise<(html: string) => string>;
