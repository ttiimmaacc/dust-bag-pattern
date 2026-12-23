import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BUILT_IN_PRESETS, computeDesign } from '../engine';
import { CutListPanel, DrawingsPanel, EstimatesPanel, FabricPanel, InstructionsPanel, PatternPanel } from './Panels';
import { Plan } from './Plan';

// A smoke test without a browser: every document renders for every built-in preset, with no broken numbers.
describe('documents render', () => {
  for (const preset of BUILT_IN_PRESETS) {
    const d = computeDesign(preset.params);
    it(preset.name, () => {
      for (const Panel of [DrawingsPanel, PatternPanel, CutListPanel, FabricPanel, EstimatesPanel, InstructionsPanel, Plan]) {
        const html = renderToStaticMarkup(<Panel d={d} />);
        expect(html).not.toMatch(/NaN|undefined|Infinity/);
        expect(html.length).toBeGreaterThan(500);
      }
    });
  }
});
