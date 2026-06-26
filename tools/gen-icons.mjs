// Regenerate the plugin icons from a single SVG knob design.
//
//   npm i -D @resvg/resvg-js
//   node tools/gen-icons.mjs
//
// Produces the action / category / key / marketplace PNGs at the sizes the
// manifest expects, from one vector source (no design tool required).

import { Resvg } from "@resvg/resvg-js";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ACCENT = "#3DDC97";
const WHITE = "#F2F4F6";
const DARK = "#15171A";

/** A rotary knob: ring + upward pointer + center hub, on a 144x144 canvas. */
function knob({ ring, mark, bg }) {
	const tile = bg ? `<rect x="0" y="0" width="144" height="144" rx="30" fill="${bg}"/>` : "";
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144">
  ${tile}
  <circle cx="72" cy="72" r="44" fill="none" stroke="${ring}" stroke-width="11"/>
  <rect x="66.5" y="30" width="11" height="34" rx="5.5" fill="${mark}"/>
  <circle cx="72" cy="72" r="9" fill="${mark}"/>
</svg>`;
}

// Transparent white glyph for small action / category icons.
const glyphSvg = knob({ ring: WHITE, mark: WHITE, bg: null });
// Dark rounded tile (accent ring) for key / marketplace icons.
const tileSvg = knob({ ring: ACCENT, mark: WHITE, bg: DARK });

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const imgs = join(root, "jp.wadap.knobctl.sdPlugin", "imgs");

const jobs = [
	[glyphSvg, "actions/dial/icon.png", 20],
	[glyphSvg, "actions/dial/icon@2x.png", 40],
	[glyphSvg, "plugin/category-icon.png", 28],
	[glyphSvg, "plugin/category-icon@2x.png", 56],
	[tileSvg, "actions/dial/key.png", 72],
	[tileSvg, "actions/dial/key@2x.png", 144],
	[tileSvg, "plugin/marketplace.png", 288],
	[tileSvg, "plugin/marketplace@2x.png", 512],
];

for (const [svg, rel, size] of jobs) {
	const out = join(imgs, rel);
	mkdirSync(dirname(out), { recursive: true });
	const png = new Resvg(svg, { fitTo: { mode: "width", value: size }, background: "rgba(0,0,0,0)" })
		.render()
		.asPng();
	writeFileSync(out, png);
	console.log(`${size}px -> ${rel}`);
}
