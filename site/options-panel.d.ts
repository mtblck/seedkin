// Types for options-panel.js, so test/options-panel.test.ts type-checks against the plain-JS site module.
export interface PanelGroup {
  name: string;
  legend: string;
  choices: readonly (readonly [string, string, unknown?])[];
  sections?: readonly { label: string; values: readonly string[] }[];
  othersLabel?: string;
  button?: boolean;
}
export function sharedGroups(style: {
  SHAPES: readonly string[];
  FRAMES: readonly string[];
  LOOKS: readonly string[];
}): Record<'cells' | 'look' | 'frame' | 'grid' | 'motion', PanelGroup>;
export function panelHtml(
  groups: readonly PanelGroup[],
  swatchOf: (palette: object) => string[],
): { options: string; card: { heading: string; body: string } | null };
export function mountPanel(
  groups: readonly PanelGroup[],
  swatchOf: (palette: object) => string[],
): (value: (name: string) => string, featured: (g: PanelGroup) => string[]) => void;
