/**
 * Paints src/art/: bun scripts/art.ts. All of it is drawn here, out of noise and light; nothing is from the game.
 * Needs cwebp on the PATH (brew install webp) and the Chromium the checks use. Made at twice the size of the page.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { chromiumPath } from "../../../packages/cli/src/chromium.ts";

const out = join(import.meta.dir, "../src/art");

/** The same "random" numbers every time. */
function dice(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 2147483648);
}
const A = "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0";
const LAMP = `<feDistantLight azimuth="228" elevation=`;

const FILTERS = `
<filter id="concrete" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".011 .014" numOctaves="3" seed="4"/><feColorMatrix values="${A} 1 0 0 0 0" result="waves"/>
  <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="2"/><feColorMatrix values="${A} 1 0 0 0 0" result="grain"/>
  <feTurbulence type="fractalNoise" baseFrequency=".34" numOctaves="2" seed="21"/><feColorMatrix values="${A} 0 -18 0 0 4.25" result="pores"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation=".45" result="holes"/>
  <feComposite in="waves" in2="grain" operator="arithmetic" k2=".8" k3=".15" k4=".11" result="h1"/>
  <feComposite in="h1" in2="pores" operator="arithmetic" k2="1" k3="-.22" result="h2"/>
  <feComposite in="h2" in2="holes" operator="arithmetic" k2="1" k3="-.6" result="height"/>
  <feDiffuseLighting in="height" surfaceScale="3" diffuseConstant="1.3" lighting-color="#f4e7d6" result="lamp">${LAMP}"52"/></feDiffuseLighting>
  <feDiffuseLighting in="height" surfaceScale="3" diffuseConstant=".34" lighting-color="#6f8fc8" result="sky"><feDistantLight azimuth="42" elevation="28"/></feDiffuseLighting>
  <feComposite in="lamp" in2="sky" operator="arithmetic" k2=".82" k3=".7"/>
</filter>
<filter id="clouds" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".007 .009" numOctaves="6" seed="31"/>
  <feColorMatrix values="1.7 0 0 0 -.1 1.7 0 0 0 -.1 1.7 0 0 0 -.09 0 0 0 0 1"/>
</filter>
<filter id="speckle" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="4" seed="77"/>
  <feColorMatrix values="2.4 0 0 0 -.7 2.4 0 0 0 -.7 2.4 0 0 0 -.7 0 0 0 0 1"/>
</filter>
<filter id="stain" x="-60%" y="-20%" width="220%" height="140%">
  <feTurbulence type="fractalNoise" baseFrequency=".07 .02" numOctaves="3" seed="8"/>
  <feDisplacementMap in="SourceGraphic" scale="14" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="3.5"/>
</filter>
<filter id="blur8" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
<filter id="b1" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="1"/></filter>
<filter id="b3" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="3.2"/></filter>
<filter id="vinyl" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".022 .03" numOctaves="3" seed="12"/><feColorMatrix values="${A} 1.3 0 0 0 -.15" result="n"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="b"/>
  <feComposite in="b" in2="n" operator="arithmetic" k2=".62" k3=".38" result="h"/>
  <feSpecularLighting in="h" surfaceScale="4.5" specularConstant=".8" specularExponent="30" lighting-color="#ffe0b0" result="sp"><fePointLight x="-20" y="-60" z="150"/></feSpecularLighting>
  <feDiffuseLighting in="h" surfaceScale="2.8" diffuseConstant="1.12" lighting-color="#fff6e6" result="df">${LAMP}"58"/></feDiffuseLighting>
  <feBlend in="df" in2="SourceGraphic" mode="multiply" result="m"/>
  <feComposite in="sp" in2="m" operator="arithmetic" k2=".75" k3="1"/><feComposite in2="SourceAlpha" operator="in"/>
</filter>
<filter id="scuff" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency=".012 .5" numOctaves="4" seed="17"/>
  <feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 9 0 0 -5.5" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/>
</filter>
<filter id="cloth" x="-5%" y="-15%" width="110%" height="130%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".035 .5" numOctaves="2" seed="3" result="x"/>
  <feTurbulence type="fractalNoise" baseFrequency=".5 .035" numOctaves="2" seed="8" result="y"/>
  <feTurbulence type="fractalNoise" baseFrequency=".03 .05" numOctaves="3" seed="14" result="z"/>
  <feComposite in="x" in2="y" operator="arithmetic" k2=".5" k3=".5" result="xy"/><feComposite in="xy" in2="z" operator="arithmetic" k2=".55" k3=".9"/>
  <feColorMatrix values="${A} 1.3 0 0 0 -.3" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="1.9" diffuseConstant="1.25" lighting-color="#fff3dc" result="l">${LAMP}"50"/></feDiffuseLighting>
  <feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="1" result="e"/>
  <feDisplacementMap in="SourceGraphic" in2="e" scale="5" result="s"/>
  <feBlend in="l" in2="s" mode="multiply"/><feComposite in2="s" operator="in"/>
</filter>
<filter id="grip" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="6"/><feColorMatrix values="${A} 2 0 0 0 -.5" result="h"/>
  <feSpecularLighting in="h" surfaceScale="5" specularConstant="1" specularExponent="9" lighting-color="#ffc98a" result="s"><fePointLight x="20" y="-120" z="150"/></feSpecularLighting>
  <feDiffuseLighting in="h" surfaceScale="4" diffuseConstant=".3" lighting-color="#8d93a8" result="d">${LAMP}"45"/></feDiffuseLighting>
  <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="1" seed="40"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 .93 0 0 0 0 .8 26 0 0 0 -18.2" result="k"/>
  <feComposite in="s" in2="d" operator="arithmetic" k2=".55" k3=".95" result="g"/>
  <feMerge><feMergeNode in="g"/><feMergeNode in="k"/></feMerge><feComposite in2="SourceAlpha" operator="in"/>
</filter>
<filter id="scrape" x="-10%" y="-40%" width="120%" height="180%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".09 .5" numOctaves="3" seed="4" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" result="t"/>
  <feColorMatrix in="n" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 -6 0 0 4.5" result="g"/><feComposite in="t" in2="g" operator="in"/>
</filter>
<filter id="paper" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".02 .03" numOctaves="5" seed="5"/><feColorMatrix values="${A} 1.4 0 0 0 -.2" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="2.2" diffuseConstant="1.15" lighting-color="#fff4e0" result="l">${LAMP}"60"/></feDiffuseLighting>
  <feBlend in="l" in2="SourceGraphic" mode="multiply"/><feComposite in2="SourceAlpha" operator="in"/>
</filter>
<filter id="board" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".5 .3" numOctaves="4" seed="9"/><feColorMatrix values="${A} 1.5 0 0 0 -.25" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="2" diffuseConstant="1.2" lighting-color="#ffe6c4" result="l">${LAMP}"52"/></feDiffuseLighting>
  <feBlend in="l" in2="SourceGraphic" mode="multiply"/><feComposite in2="SourceAlpha" operator="in"/>
</filter>
<filter id="asphalt" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="3" seed="31" stitchTiles="stitch"/><feColorMatrix values="${A} 1.9 0 0 0 -.45" result="h"/>
  <feDiffuseLighting in="h" surfaceScale="3.4" diffuseConstant=".62" lighting-color="#8d9bc4" result="l">${LAMP}"40"/></feDiffuseLighting>
  <feTurbulence type="fractalNoise" baseFrequency=".0156" numOctaves="3" seed="5" stitchTiles="stitch"/><feColorMatrix values="1.2 0 0 0 .02 1.2 0 0 0 .02 1.2 0 0 0 .04 0 0 0 0 1" result="c"/>
  <feBlend in="l" in2="c" mode="multiply"/>
</filter>
<radialGradient id="pool" gradientUnits="userSpaceOnUse" cx="54" cy="-32" r="690">
  <stop offset="0" stop-color="#ffcf8c"/><stop offset=".2" stop-color="#f2b673"/><stop offset=".42" stop-color="#b9a392"/>
  <stop offset=".66" stop-color="#75798a"/><stop offset=".85" stop-color="#4b5a7c"/><stop offset="1" stop-color="#364870"/>
</radialGradient>
<linearGradient id="curl" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#6d675f"/><stop offset=".45" stop-color="#efe7d8"/><stop offset=".62" stop-color="#fffaf0"/><stop offset="1" stop-color="#a59d90"/>
</linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#f4ead9"/><stop offset=".22" stop-color="#a9a6a2"/><stop offset=".5" stop-color="#6b6d74"/><stop offset=".8" stop-color="#3b3e47"/><stop offset="1" stop-color="#8b8a8a"/>
</linearGradient>
<radialGradient id="urethane" cx=".34" cy=".28" r=".85">
  <stop offset="0" stop-color="#fffbef"/><stop offset=".45" stop-color="#e9dfc6"/><stop offset=".8" stop-color="#a59678"/><stop offset="1" stop-color="#54493a"/>
</radialGradient>`;

/** Poured concrete under a street lamp: the lamp is above on the left, the far corner is blue night. */
function wall(w: number, h: number, seed: number) {
  const roll = dice(seed);
  const between = (a: number, b: number) => a + roll() * (b - a);
  const holes: [number, number][] = [];
  for (let x = w > 450 ? 137 : 54; x < w; x += 156) for (let y = 24; y < h; y += 152) holes.push([x, y]);
  const bubbles = Array.from({ length: Math.round((w * h) / 950) }, () => [between(0, w), between(0, h), 0.5 + roll() ** 3 * 2.2] as const);
  const dots = (grow: number) =>
    bubbles
      .map(([x, y, r]) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(r * grow).toFixed(2)}" ry="${(r * grow * 0.92).toFixed(2)}"/>`)
      .join("");
  const crack = (x: number, y: number, dx: number, dy: number, n: number) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < n; i++) d += `L${(x += dx + between(-5, 5)).toFixed(1)} ${(y += dy + between(-3, 3)).toFixed(1)}`;
    return d;
  };
  const cracks = crack(w * 0.8, -3, -0.7, 7, 11) + crack(w + 3, h * 0.64, -8, 0.6, 9) + crack(w * 0.12, h + 3, 2, -6, 6);
  const seams = Array.from({ length: Math.ceil(h / 76) }, (_, i) => `M-5 ${50 + i * 76}Q${w / 2} ${50 + i * 76 + between(-3, 3)} ${w + 5} ${50 + i * 76}`).join(
    "",
  );
  const all = `<rect width="${w}" height="${h}"`;
  return `
<g filter="url(#concrete)">${all} fill="none"/><g opacity=".95">${holes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5"/>`).join("")}</g><g opacity=".8">${dots(1)}</g>
  <path d="${seams}" fill="none" stroke="#000" opacity=".15"/><path d="${cracks}" fill="none" stroke="#000" stroke-width=".9" opacity=".7"/></g>
${all} filter="url(#clouds)" style="mix-blend-mode:multiply" opacity=".62"/>${all} filter="url(#speckle)" style="mix-blend-mode:overlay" opacity=".24"/>
<g filter="url(#stain)" style="mix-blend-mode:multiply">
  ${holes.map(([x, y], i) => `<path d="M${x - 4} ${y + 4}H${x + 4}L${x + 2} ${y + 28 + ((i * 17) % 34)}H${x - 2}Z" fill="#4c4a48" opacity=".42"/>`).join("")}
  <ellipse cx="${w * 0.62}" cy="122" rx="58" ry="26" fill="#55534f" opacity=".3"/><ellipse cx="${w * 0.2}" cy="${h * 0.74}" rx="70" ry="22" fill="#55534f" opacity=".28"/></g>
<g fill="#0b0c10"><g opacity=".6">${dots(0.9)}</g>
  ${holes.map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="8.6" fill="#000" opacity=".22"/><circle r="5.6" opacity=".92"/><circle cx="-.8" cy="-.8" r="6.4" fill="none" stroke="#000" opacity=".4"/><path d="M-4.5 5.4A7 7 0 0 0 5.4-4.5" fill="none" stroke="#f3dfc2" stroke-width="1.1" opacity=".6"/></g>`).join("")}</g>
<g fill="none" stroke="#f3e3cb" stroke-width=".6" opacity=".6">${bubbles
    .filter((b) => b[2] > 1.1)
    .map(
      ([x, y, r]) =>
        `<path d="M${(x - r * 0.6).toFixed(1)} ${(y + r * 0.9).toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 0 ${(x + r * 0.9).toFixed(1)} ${(y - r * 0.5).toFixed(1)}"/>`,
    )
    .join("")}</g>
<path d="${cracks}" fill="none" stroke="#0b0c10" stroke-width=".7" opacity=".65"/>
${all} fill="url(#pool)" style="mix-blend-mode:multiply"/>
<g filter="url(#blur8)" opacity=".28" stroke="#070c1c" stroke-width="16" fill="none" style="mix-blend-mode:multiply"><path d="M${w * 0.66} -20L${w * 1.07} 202M${w * 0.84} 89V${h + 20}"/></g>`;
}

/** A torn strip of cloth tape that may be stretched to any width. */
function strip(w: number, h: number, colour: string, seed: number) {
  const roll = dice(seed);
  let d = "M8 5";
  for (let x = 20; x < w - 8; x += 12) d += `L${x} ${(5 + roll() * 1.2).toFixed(1)}`;
  for (let y = 5; y < h - 8; y += 4) d += `L${(w - 8 + (roll() - 0.5) * 6).toFixed(1)} ${y}`;
  for (let x = w - 8; x > 8; x -= 12) d += `L${x} ${(h - 8 + roll() * 1.2).toFixed(1)}`;
  for (let y = h - 8; y > 5; y -= 4) d += `L${(8 + (roll() - 0.5) * 6).toFixed(1)} ${y}`;
  return `<path d="${d}Z" transform="translate(3 4)" filter="url(#b3)" opacity=".75"/><path d="${d}Z" transform="translate(1 1.5)" opacity=".5"/><path d="${d}Z" fill="${colour}" filter="url(#cloth)"/>`;
}

function grip(w: number, h: number) {
  const roll = dice(5);
  let edge = "M0 3";
  for (let x = 9; x < w; x += 9) edge += `L${x} ${(1.6 + roll() * 1.8).toFixed(1)}`;
  const shape = `${edge}L${w} 3V${h}H0Z`;
  return `<path d="${shape}" filter="url(#grip)"/><path d="${edge}" stroke="#c99a63" fill="none" opacity=".55"/><g filter="url(#scuff)" opacity=".16"><rect y="4" width="${w}" height="${h}" fill="#d8cdbb"/></g>`;
}

const PICTURES: [name: string, w: number, h: number, svg: string, quality: number][] = [
  ["wall-wide", 538, 468, wall(538, 468, 7), 74],
  ["wall-tall", 420, 600, wall(420, 600, 19), 74],
  ["grip", 538, 62, grip(538, 62), 70],
  ["gaffer", 168, 58, strip(168, 58, "#ecdcb8", 3), 84],
  ["red-tape", 200, 58, strip(200, 58, "#c8301f", 8), 84],
  [
    "place",
    200,
    52,
    `<g transform="translate(3 4)" filter="url(#b3)" opacity=".7"><rect x="4" y="4" width="190" height="40" rx="4"/></g>
     <g clip-path="inset(0)"><path d="M4 7Q4 4 7 4H191Q194 4 194 7V28L180 44H7Q4 44 4 41Z" filter="url(#vinyl)" fill="#f4efe0"/><path d="M8 8H190V27L178 40H8Z" fill="#2c6f86" filter="url(#vinyl)"/></g>
     <path d="M194 28Q187 27 183 32Q179 37 180 44Q189 39 194 28Z" fill="url(#curl)"/>`,
    86,
  ],
  [
    "paper",
    538,
    468,
    `<rect width="538" height="468" fill="#efe2c4" filter="url(#paper)"/><rect width="538" height="468" filter="url(#speckle)" style="mix-blend-mode:multiply" opacity=".1"/>`,
    66,
  ],
  [
    "board",
    506,
    440,
    `<rect width="506" height="440" rx="12" fill="#8a5a34" filter="url(#board)"/><rect x="1" y="1" width="504" height="438" rx="11" fill="none" stroke="#e0ab73" stroke-width="1.4" opacity=".5"/>`,
    66,
  ],
  [
    "clip",
    180,
    52,
    `<g transform="translate(3 5)" filter="url(#b3)" opacity=".75"><path d="M10 44V32Q10 24 22 23H58Q64 4 90 4T122 23H158Q170 24 170 32V44Z"/></g>
     <path fill-rule="evenodd" d="M10 44V32Q10 24 22 23H58Q64 4 90 4T122 23H158Q170 24 170 32V44ZM90 10a7 7 0 1 0 .1 0Z" fill="url(#steel)"/>
     <path d="M12 42V32Q12 26 22 25H60Q66 6 90 6T120 25H158Q168 26 168 32" fill="none" stroke="#fff6e4" stroke-width="1.2" opacity=".75"/>
     <circle cx="30" cy="34" r="4" fill="#4b4c52"/><circle cx="29.3" cy="33.3" r="2.6" fill="#d8d2c6"/><circle cx="150" cy="34" r="4" fill="#4b4c52"/><circle cx="149.3" cy="33.3" r="2.6" fill="#d8d2c6"/>`,
    88,
  ],
  ["asphalt", 256, 256, `<rect width="256" height="256" filter="url(#asphalt)"/><rect width="256" height="256" fill="#0d1120" opacity=".3"/>`, 62],
  ["stroke", 120, 12, `<path d="M4 5C34 1 74 7 114 3L116 8C78 11 42 7 6 10Z" fill="#f7ecd4" filter="url(#scrape)"/>`, 84],
  [
    "wheel",
    48,
    48,
    `<circle cx="26" cy="27" r="19" filter="url(#b3)" opacity=".7"/><circle cx="24" cy="24" r="20" fill="url(#urethane)"/>
     <circle cx="24" cy="24" r="14.5" fill="none" stroke="#7d6e54" stroke-width="1" opacity=".7"/><path d="M12 16A15 15 0 0 1 24 8.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>
     <path id="w" d="M14.6 31.6A12 12 0 0 0 33.4 31.6" fill="none" stroke="#c2441f" stroke-width="3.2" stroke-linecap="round"/>
     <circle cx="24" cy="24" r="8" fill="#2b2a2b"/><circle cx="24" cy="24" r="7" fill="url(#steel)"/><circle cx="24" cy="24" r="4.4" fill="#17171a"/><circle cx="23.4" cy="23.4" r="2.7" fill="#b4ada2"/>`,
    90,
  ],
];

mkdirSync(out, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), "session-art-"));
const browser = await chromium.launch({ executablePath: chromiumPath() });
const only = process.argv[2] ?? "";
await Promise.all(
  PICTURES.filter(([name]) => name.includes(only)).map(async ([name, width, height, svg, quality]) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.setContent(
      `<style>body{margin:0}svg{display:block}</style><svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${FILTERS}</defs>${svg}</svg>`,
    );
    const png = join(temp, `${name}.png`);
    await page.screenshot({ path: png, omitBackground: true });
    execFileSync("cwebp", ["-quiet", "-m", "6", "-q", String(quality), png, "-o", join(out, `${name}.webp`)]);
    console.log(name, Math.round(statSync(join(out, `${name}.webp`)).size / 1024), "kB");
  }),
);
await browser.close();
rmSync(temp, { recursive: true });
