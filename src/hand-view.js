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
 <linearGradient id="thumbSkin" gradientUnits="userSpaceOnUse" x1="-20" x2="20">
 <stop stop-color="#b96649"/><stop offset=".12" stop-color="#de8663"/><stop offset=".34" stop-color="#f5ac82"/><stop offset=".57" stop-color="#ffca9e"/><stop offset=".82" stop-color="#eeac84"/><stop offset="1" stop-color="#d88c6b"/>
 </linearGradient>
 <linearGradient id="thumbFade" gradientUnits="userSpaceOnUse" x2="0" y1="16" y2="72">
 <stop stop-color="white"/><stop offset="1" stop-color="black"/>
 </linearGradient>
 <mask id="thumbBlend"><rect x="-22" y="-20" width="55" height="100" fill="url(#thumbFade)"/></mask>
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
  const clip = left ? "leftPalm" : "rightPalm";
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
    <g clip-path="url(#${clip})">
      <clipPath id="${clip}"><path/></clipPath>
      <g class="thumbBase">
        <ellipse rx="46" ry="22" fill="url(#jointLight)" opacity=".7"/>
        <path d="M-34 -15 Q-15 -22 17 -12 Q3 -16 -34 -15" fill="#b96f50" opacity=".29"/>
      </g>
      <g class="thumb">
        <rect x="-24" y="-20" width="52" height="100" fill="url(#thumbSkin)" mask="url(#thumbBlend)"/>
        <g class="nail">
          <path d="M-15 1 Q-15 -9 -8 -12 Q-3 -14 -3 -8 L-4 5 Q-5 14 -13 13 Q-17 10 -15 1Z" fill="url(#nailBed)" stroke="#b76d52" stroke-width=".85"/>
          <path d="M-13 -4 Q-12 -8 -8 -9" fill="none" stroke="#fff5df" stroke-width="1.7" stroke-linecap="round"/>
        </g>
        <path d="M-15 -1 Q-10 2 -4 1 M-14 2 Q-11 4 -7 4" fill="none" stroke="#92412d" stroke-width="1" opacity=".38" stroke-linecap="round"/>
      </g>
    </g>
    ${widths.slice(1).map(digitMarkup).join("")}
  </g>
  ${widths.map((_, i) => `<g class="tipNumber"><circle r="13" stroke-width="1.6" stroke="white"/><text y="6" text-anchor="middle" font-size="17" font-weight="900">${i + 1}</text></g>`).join("")}
  </g>`;
}

// The thumb meets the key on its side. Trace its outer edge directly into
// the wrist and the inner pad into the web at the base of the index finger.
function thumbContour(thumb, index, wrist) {
  const { x, y, base, root, hinge } = thumb;
  // When the pad curls under, its projection shortens. Use both
  // segments for the tangent so the contour still rounds the joint.
  const dx = hinge.x - x + 0.24 * (base - hinge.x),
    dy = hinge.y - y + 0.24 * (root - hinge.y);
  const length = Math.hypot(dx, dy);
  const s = dx / length,
    c = dy / length;
  // Local coordinates across the pad and down the distal phalanx.
  const point = (u, v) => `${x + c * u + s * v} ${y - s * u + c * v}`;
  const joint = Math.max(18, Math.hypot(hinge.x - x, hinge.y - y));
  const web = index.base - 14;
  const webY = Math.max(4, Math.min(root + 2, hinge.y + 12));
  const path = `C${wrist - 52} 74 ${base - 10} ${root + 28} ${base - 23} ${root + 12}
    C${base - 35} ${root - 2} ${point(-19, joint + 13)} ${point(-19, joint)}
    C${point(-19, joint * 0.7)} ${point(-17, 10)} ${point(-17, 2)}
    C${point(-17, -9)} ${point(-10, -16)} ${point(0, -16)}
    C${point(12, -16)} ${point(19, -6)} ${point(18, 6)}
    C${point(17, 15)} ${point(14, joint * 0.78)} ${point(17, joint)}
    C${point(22, joint + 8)} ${web - 2} ${webY + 12} ${web} ${index.root - 5}`;
  return {
    path,
    joint,
    transform: `translate(${x} ${y}) rotate(${(-Math.atan2(s, c) * 180) / Math.PI})`,
  };
}

export function bindHand(hand) {
  const node = document.getElementById(hand.left ? "lh" : "rh");
  const skin = node.querySelector(".skin");
  const [palm, tendons, cuff, thumbLayer, ...digits] = skin.children;
  const clip = thumbLayer.querySelector("clipPath path");
  const thumbNode = thumbLayer.querySelector(".thumb");
  const thumbnail = thumbNode.querySelector(".nail");
  const thumbBase = thumbLayer.querySelector(".thumbBase");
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
    const contour = thumbContour(thumb, index, wrist);
    const axis =
      (Math.atan2(thumb.root - thumb.hinge.y, thumb.base - thumb.hinge.x) *
        180) /
      Math.PI;
    thumbBase.setAttribute(
      "transform",
      `translate(${thumb.base} ${thumb.root}) rotate(${axis})`,
    );
    thumbNode.setAttribute("transform", contour.transform);
    // The nail turns out of view as the pad curls underneath the hand.
    thumbnail.setAttribute(
      "transform",
      `scale(1 ${Math.min(1, contour.joint / 34)})`,
    );
    thumbNode.lastElementChild.setAttribute(
      "transform",
      `translate(0 ${contour.joint})`,
    );
    palm.setAttribute(
      "d",
      `M${wrist - 52} 166 L${wrist - 52} 104
      ${contour.path}
      Q${index.base} -28 ${middle.base} -20
      Q${ring.base} -22 ${side - 5} ${pinky.root - 8}
      C${side + 9} ${pinky.root + 7} ${wrist + 52} 79 ${wrist + 52} 105 L${wrist + 52} 166Z`,
    );
    clip.setAttribute("d", palm.getAttribute("d"));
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
      if (i) paintDigit(digits[i - 1], part, i, f);
      const tip = tips[i],
        active = pose.fingers[i].key;
      // Keep the number on the proximal segment, clear of the index finger.
      const label =
        i === 0
          ? {
              x: 0.65 * thumb.hinge.x + 0.35 * thumb.base - 3,
              y: 0.65 * thumb.hinge.y + 0.35 * thumb.root,
            }
          : { x: (part.base + part.x) / 2, y: (part.root + part.y) / 2 };
      tip.setAttribute(
        "transform",
        `translate(${label.x} ${label.y}) scale(${sign} 1)`,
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
  const tip = r * 0.79 + finger.down * 0.7;
  node.setAttribute("transform", `translate(${base} ${root}) rotate(${angle})`);
  // The sides taper between slightly wider knuckles.
  const bow = (i - 2) * 1.5;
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
    `translate(0 ${-end + 2}) scale(${r / 17} ${(exposed * r) / 17})`,
  );
}
