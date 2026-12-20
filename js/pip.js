// Pip, Fledgeboard's orange bird, as the interviewer. States: idle, talking
// (beak moves), listening (leans in, rings follow your voice), thinking.
export const PIP = `<svg viewBox="0 0 120 120" aria-hidden="true" class="pipsvg">
  <g class="pip-rings"><circle cx="60" cy="64" r="44"/><circle cx="60" cy="64" r="44"/></g>
  <g class="pip-legs"><path d="M50 96v11m0 0h-5m5 0h4"/><path d="M68 96v11m0 0h-5m5 0h4"/></g>
  <g class="pip-body">
    <path class="pip-tail" d="M24 70 10 59l17 2Z"/>
    <ellipse class="pip-fill" cx="60" cy="64" rx="36" ry="34"/>
    <ellipse class="pip-belly" cx="67" cy="75" rx="21" ry="19"/>
    <path class="pip-wing" d="M31 59c12-6 24-3 28 9-5 11-18 15-29 9Z"/>
    <path class="pip-tuft" d="M57 30c-1-8 3-13 9-15-1 5 0 9 4 14"/>
    <g class="pip-eye"><circle cx="77" cy="52" r="6"/><circle class="pip-glint" cx="79" cy="50" r="2"/></g>
    <g class="pip-beak"><path class="pip-beak-top" d="M93 57 110 63 93 65Z"/><path class="pip-beak-low" d="M93 65 107 65 93 71Z"/></g>
    <g class="pip-dots"><circle cx="50" cy="16" r="3"/><circle cx="60" cy="12" r="3"/><circle cx="70" cy="16" r="3"/></g>
  </g>
</svg>`;

export function mountPip(el) { el.innerHTML = PIP; return el; }
export function pipState(el, state) { if (el) el.dataset.state = state; }
// 0..1 from the microphone, while listening
export function pipLevel(el, v) { if (el) el.style.setProperty("--lvl", v.toFixed(3)); }
