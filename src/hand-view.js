import { articulate } from "./hand-rig.js";

const widths = [19.8, 16.2, 16.8, 15.3, 12.9];
const color = (left) => (left ? "#007d74" : "#6542d8");

export const handDefs = `<defs>
 <linearGradient id="palmSkin">
 <stop stop-color="#b46145"/><stop offset=".09" stop-color="#dc916b"/><stop offset=".32" stop-color="#f0b58d"/><stop offset=".54" stop-color="#f6bf97"/><stop offset=".8" stop-color="#eaa780"/><stop offset=".96" stop-color="#cf815e"/><stop offset="1" stop-color="#a75b41"/>
 </linearGradient>
 <linearGradient id="fingerSkin">
 <stop stop-color="#a3523c"/><stop offset=".1" stop-color="#d78360"/><stop offset=".27" stop-color="#f0ac83"/><stop offset=".48" stop-color="#ffca9e"/><stop offset=".7" stop-color="#efae86"/><stop offset=".91" stop-color="#d48966"/><stop offset="1" stop-color="#a7533d"/>
 </linearGradient>
 <radialGradient id="jointLight" cx=".43" cy=".42" r=".54">
 <stop stop-color="#ffe2bb" stop-opacity=".68"/><stop offset=".55" stop-color="#ffc59c" stop-opacity=".28"/><stop offset="1" stop-color="#ef8c69" stop-opacity="0"/>
 </radialGradient>
 <radialGradient id="fingerShadow">
 <stop stop-color="#371625" stop-opacity=".52"/><stop offset="1" stop-color="#371625" stop-opacity="0"/>
 </radialGradient>
 <linearGradient id="nailBed" x2=".14" y2="1">
 <stop stop-color="#fff1dc"/><stop offset=".18" stop-color="#fce0cb"/><stop offset=".3" stop-color="#eda488"/><stop offset=".8" stop-color="#f4b69f"/><stop offset="1" stop-color="#ffcfb1"/>
 </linearGradient>
 <linearGradient id="fadeDigit" gradientUnits="userSpaceOnUse" x2="0" y1="-3" y2="28">
 <stop offset="0" stop-color="white"/><stop offset="1" stop-color="black"/>
 </linearGradient>
 <mask id="digitBlend" ><rect x="-30" y="-200" width="60" height="250" fill="url(#fadeDigit)"/></mask>
 </defs>`;

function digitMarkup() {
  return `<g class="digit">
    <path fill="url(#fingerSkin)" mask="url(#digitBlend)"/>
    <ellipse rx="20" ry="25" fill="url(#jointLight)"/>
    <g class="joint">
      <ellipse rx="15" ry="16" fill="url(#jointLight)"/>
      <path d="M-9 0 Q-2 3 9 -1 M-6 3 Q0 5 6 2" fill="none" stroke="#843d2d" stroke-width="1.1" opacity=".38" stroke-linecap="round"/>
    </g>
    <g class="nail">
      <path d="M-10 4 Q-11 -6 -8 -9 Q-1 -12 8 -9 Q11 -7 10 4 C10 15 -9 15 -10 4Z" fill="url(#nailBed)" stroke="#ba7059" stroke-width=".95"/>
      <path d="M-7 -5 Q-4 -7 3 -6" fill="none" stroke="white" opacity=".72" stroke-linecap="round" stroke-width="1.8"/>
    </g>
  </g>`;
}

export function handMarkup({ left }) {
  const tint = color(left);
  return `<g id="${left ? "lh" : "rh"}" pointer-events="none">
  <g class="shadows">${widths.map((r) => `<ellipse rx="${r * 1.55}" ry="${r * 1.8}" fill="url(#fingerShadow)"/>`).join("")}</g>
  <g class="skin">
    <path fill="url(#palmSkin)"/>
    <path fill="none" stroke="#fff0cd" stroke-width="5" opacity=".09" stroke-linecap="round"/>
    <g class="cuff">
      <rect x="-64" y="0" width="128" height="118" rx="12" fill="${tint}"/>
      <rect x="-61" y="4" width="122" height="110" rx="10" fill="${left ? "#43b9a7" : "#9982f4"}"/>
      <path d="M-55 12H55" stroke="white" stroke-width="3" opacity=".42"/>
    </g>
    ${widths.map(digitMarkup).join("")}
  </g>
  ${widths.map((_, i) => `<g class="tipNumber"><circle r="13" stroke-width="1.6" stroke="white"/><text y="6" text-anchor="middle" font-size="17" font-weight="900">${i + 1}</text></g>`).join("")}
  </g>`;
}

export function bindHand(hand) {
  const node = document.getElementById(hand.left ? "lh" : "rh");
  const skin = node.querySelector(".skin");
  const [palm, tendons, cuff, ...digits] = skin.children;
  const shadows = node.querySelector(".shadows").children;
  const tips = [...node.querySelectorAll(".tipNumber")];
  return (pose) => {
    const sign = pose.left ? -1 : 1;
    node.setAttribute(
      "transform",
      `translate(${pose.center} ${pose.y}) scale(${sign} 1)`,
    );
    const rig = articulate(pose);
    const wrist = -pose.roll * 6;
    skin.style.filter = `drop-shadow(${sign * 3}px ${6 + pose.height * 0.19}px 4px #39181552)`;
    const [thumb, index, middle, ring, pinky] = rig;
    const side = pinky.base + 16;
    palm.setAttribute(
      "d",
      `M${wrist - 52} 166 L${wrist - 52} 104
      C${wrist - 53} 79 ${thumb.base - 18} ${thumb.root + 37} ${thumb.base - 18} ${thumb.root}
      Q${thumb.base - 17} ${thumb.root - 15} ${index.base - 17} ${index.root - 5}
      Q${index.base} -28 ${middle.base} -20
      Q${ring.base} -22 ${side - 5} ${pinky.root - 8}
      C${side + 9} ${pinky.root + 7} ${wrist + 52} 79 ${wrist + 52} 105 L${wrist + 52} 166Z`,
    );
    tendons.setAttribute(
      "d",
      rig
        .slice(1)
        .map(
          ({ base, root }) =>
            `M${base - 4} ${root + 3} Q${base * 0.85} 34 ${base * 0.57 + wrist} 67`,
        )
        .join(" "),
    );
    cuff.setAttribute(
      "transform",
      `translate(${wrist} 100) rotate(${pose.roll * 2})`,
    );
    rig.forEach((part, i) => {
      const f = pose.fingers[i];
      const shadow = shadows[i];
      shadow.setAttribute(
        "transform",
        `translate(${part.x} ${part.y + f.elevation * 0.46 + 3})`,
      );
      shadow.setAttribute("opacity", 0.5 + 0.5 * f.down);
      paintDigit(digits[i], part, i, f);
      const tip = tips[i],
        active = pose.fingers[i].key;
      const at = i === 0 ? 0.57 : 0.5;
      tip.setAttribute(
        "transform",
        `translate(${part.base + (part.x - part.base) * at} ${part.root + (part.y - part.root) * at}) scale(${sign} 1)`,
      );
      tip.firstChild.setAttribute(
        "fill",
        active ? color(pose.left) : "#fff9edcc",
      );
      tip.lastChild.setAttribute("fill", active ? "white" : "#75422e");
    });
  };
}

function paintDigit(node, { base, root, angle, joints, span }, i, finger) {
  const [skin, knuckle, joint, nail] = node.children;
  const r = widths[i];
  // Project the raised joints toward the back of the key. When the last
  // segment points down, the nail is foreshortened behind the knuckle.
  const project = ({ u, z }) => u + z * 0.13;
  const end =
    Math.max(span, project(joints.at(-2))) -
    Math.min(8, finger.elevation * 0.24);
  const hinge = Math.min(project(joints[1]), end - 14);
  const tip = r * (i === 0 ? 0.86 : 0.79) + finger.down * 0.7;
  node.setAttribute("transform", `translate(${base} ${root}) rotate(${angle})`);
  // The thumb turns in toward the keys. At the other joints the
  // sides taper between slightly wider knuckles.
  const bow = i === 0 ? -6 + finger.down * 2 : (i - 2) * 1.5;
  const path = `M${-r} 28
   C${-r * 1.4} 0 ${bow - r * 0.83} ${-hinge * 0.6} ${bow - r} ${-hinge + 6}
   C${bow - r * 1.08} ${-hinge - 3} ${-tip} ${-end + 11} ${-tip} ${-end}
   C${-tip} ${-end - tip * 1.3} ${tip} ${-end - tip * 1.3} ${tip} ${-end}
   C${tip} ${-end + 8} ${bow + r * 1.06} ${-hinge - 4} ${bow + r} ${-hinge + 5}
   C${bow + r * 0.86} ${-hinge * 0.56} ${r * 1.38} 0 ${r} 28Z`;
  skin.setAttribute("d", path);
  knuckle.setAttribute("cy", "-2");
  joint.setAttribute(
    "transform",
    `translate(${bow} ${-hinge + 2}) scale(${r / 16})`,
  );
  const exposed = Math.max(
    0.46,
    Math.min(1, (span - joints.at(-2).u + 21) / 28),
  );
  nail.setAttribute(
    "transform",
    `translate(${i ? 0 : 5} ${-end + 2}) rotate(${i ? 0 : 15}) scale(${i ? r / 17 : 0.72} ${(exposed * r) / 17})`,
  );
}
