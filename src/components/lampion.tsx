import { memo, useEffect, useRef, useState, type SVGProps } from "react";

/**
 * Lampion, la lanterne de papier de mlsANIME : défini une seule fois dans le document (voir AppShell),
 * puis chaque pose est référencée par <use>. Corps, calottes et visages sont dessinés une fois.
 */
const RIG = `
  
  <path id="lp-shape" d="M40 66C38 44 66 36 100 36C134 36 162 44 160 66L163 118C164 144 136 158 100 158C64 158 36 144 37 118Z"/>
  <clipPath id="lp-clip"><use href="#lp-shape"/></clipPath>
  <mask id="lp-shade"><rect width="200" height="200" fill="#fff"/><ellipse cx="86" cy="94" rx="80" ry="66" fill="#000"/></mask>
  <g id="lp-body">
    <use href="#lp-shape" fill="#f5a02a"/>
    <g clip-path="url(#lp-clip)">
      <ellipse cx="78" cy="84" rx="58" ry="44" fill="#ffc861"/>
      <ellipse cx="70" cy="76" rx="30" ry="22" fill="#ffe0a0" opacity=".7"/>
      
      <g fill="none" stroke="#c45f16" stroke-width="3" stroke-linecap="round" opacity=".55">
        <path d="M34 62Q100 76 166 62"/><path d="M34 84Q100 100 166 84"/><path d="M34 128Q100 146 166 128"/>
      </g>
      <rect width="200" height="200" fill="#8a3a0c" opacity=".38" mask="url(#lp-shade)"/>
      <path d="M58 156C88 163 124 162 150 148" fill="none" stroke="#fff3d6" stroke-width="3" opacity=".3"/>
    </g>
    
    <path d="M52 40Q100 28 148 40L146 52Q100 42 54 52Z" fill="#2b1a17"/>
    <path d="M44 152Q100 168 156 152L152 166Q100 178 48 166Z" fill="#2b1a17"/>
    <path d="M70 34Q100 4 130 34" fill="none" stroke="#2b1a17" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="72" cy="62" rx="14" ry="6" fill="#fff" opacity=".45" transform="rotate(-18 72 62)"/>
    <circle cx="94" cy="53" r="3" fill="#fff" opacity=".6"/>
  </g>
  <g id="lp-cheeks" fill="#e8452c" opacity=".5"><ellipse cx="62" cy="112" rx="9" ry="5.5"/><ellipse cx="138" cy="112" rx="9" ry="5.5"/></g>
  <g id="lp-face-open">
    <use href="#lp-cheeks"/>
    <g class="lp-look"><g class="lp-eyes"><g fill="#2b1a17"><ellipse cx="80" cy="98" rx="7" ry="9"/><ellipse cx="120" cy="98" rx="7" ry="9"/></g>
    <g fill="#fff"><circle cx="78" cy="94" r="2.6"/><circle cx="118" cy="94" r="2.6"/></g></g></g>
    <path d="M91 112Q100 122 110 112" fill="none" stroke="#2b1a17" stroke-width="3.4" stroke-linecap="round"/>
  </g>
  <g id="lp-face-joy">
    <use href="#lp-cheeks"/>
    <g fill="none" stroke="#2b1a17" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"><path d="M70 102Q80 90 90 102"/><path d="M110 102Q120 90 130 102"/></g>
    <path d="M88 110Q100 130 112 110Z" fill="#2b1a17"/><path d="M94 118Q100 124 107 117Q100 114 94 118Z" fill="#e8452c"/>
  </g>
  <g id="lp-face-sleep">
    <use href="#lp-cheeks"/>
    <g fill="none" stroke="#2b1a17" stroke-width="3.6" stroke-linecap="round"><path d="M70 100Q80 108 90 100"/><path d="M110 100Q120 108 130 100"/></g>
    <ellipse cx="100" cy="116" rx="3.6" ry="4.2" fill="#2b1a17"/>
  </g>
  <g id="lp-face-sad">
    <g class="lp-look"><g class="lp-eyes">
      <g fill="#2b1a17"><ellipse cx="80" cy="102" rx="7" ry="9"/><ellipse cx="120" cy="102" rx="7" ry="9"/></g>
      <g fill="#fff"><circle cx="78" cy="98" r="2.8"/><circle cx="118" cy="98" r="2.8"/></g>
    </g></g>
    <g fill="none" stroke="#2b1a17" stroke-width="3.4" stroke-linecap="round"><path d="M70 91L88 85"/><path d="M130 91L112 85"/><path d="M91 120Q100 110 110 120"/></g>
    <path class="lp-tear" d="M66 108Q61 117 66 120Q71 117 66 108Z" fill="#8fd0ff"/>
  </g>
  <g id="lp-foot"><ellipse rx="17" ry="9.5" fill="#2b1a17"/><ellipse cx="-3" cy="-3" rx="9" ry="3.5" fill="#5a3a30" opacity=".8"/></g>

  <g id="pose-wave">
    <ellipse cx="102" cy="176" rx="66" ry="9" fill="#000" opacity=".28"/>
    <use href="#lp-foot" transform="translate(76 172) rotate(-6)"/><use href="#lp-foot" transform="translate(130 173) rotate(8)"/>
    <g transform="rotate(-6 100 168)">
      <g fill="none" stroke-linecap="round"><path class="lp-arm" d="M160 112Q192 100 184 62" stroke="#2b1a17" stroke-width="13"/><path d="M40 118Q20 130 38 146" stroke="#2b1a17" stroke-width="13"/></g>
      <g class="lp-breathe"><use href="#lp-body"/><use href="#lp-face-open"/></g>
      <g fill="none" stroke="#ffd27a" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M166 48Q176 40 188 42"/><path d="M198 54Q205 64 202 76"/></g>
    </g>
  </g>
  <g id="pose-cheer">
    <ellipse cx="100" cy="178" rx="44" ry="6" fill="#000" opacity=".2"/>
    <g class="lp-hop"><g transform="translate(0 -28) translate(100 164) scale(.95 1.07) translate(-100 -164)">
      <use href="#lp-foot" transform="translate(72 170) rotate(24)"/><use href="#lp-foot" transform="translate(128 170) rotate(-24)"/>
      <g fill="none" stroke-linecap="round"><path d="M42 108Q14 90 24 54" stroke="#2b1a17" stroke-width="13"/><path d="M158 108Q186 90 176 54" stroke="#2b1a17" stroke-width="13"/></g>
      <use href="#lp-body"/><use href="#lp-face-joy"/>
    </g></g>
    <g fill="#ffd27a"><circle cx="38" cy="6" r="4"/><rect x="160" y="-6" width="8" height="8" rx="2" transform="rotate(20 164 -2)"/></g>
    <circle cx="190" cy="14" r="3" fill="#fdf3df"/><circle cx="16" cy="36" r="2.5" fill="#e8452c"/>
  </g>
  <g id="pose-sad">
    <ellipse cx="100" cy="176" rx="60" ry="8" fill="#000" opacity=".26"/>
    <use href="#lp-foot" transform="translate(78 172)"/><use href="#lp-foot" transform="translate(124 172)"/>
    <g class="lp-sway">
      <g fill="none" stroke-linecap="round"><path d="M40 118Q26 140 40 162" stroke="#2b1a17" stroke-width="13"/><path d="M160 118Q174 140 160 162" stroke="#2b1a17" stroke-width="13"/></g>
      <use href="#lp-body"/><use href="#lp-face-sad"/>
    </g>
  </g>
  <g id="pose-rest">
    <ellipse cx="100" cy="174" rx="78" ry="10" fill="#000" opacity=".3"/>
    <g transform="translate(100 168) scale(1.1 .86) translate(-100 -168) rotate(4 100 168)">
      <g fill="none" stroke-linecap="round"><path d="M40 122Q24 140 38 158" stroke="#2b1a17" stroke-width="13"/><path d="M160 122Q176 140 162 158" stroke="#2b1a17" stroke-width="13"/></g>
      <g class="lp-breathe"><use href="#lp-body"/><rect x="30" y="30" width="140" height="140" fill="#0b1f33" opacity=".38" clip-path="url(#lp-clip)"/><use href="#lp-face-sleep"/></g>
    </g>
    <use href="#lp-foot" transform="translate(70 170) scale(1.05)"/><use href="#lp-foot" transform="translate(132 171) scale(1.05)"/>
    <g class="lp-z" font-family="Anybody, system-ui, sans-serif" font-weight="700" fill="#fdf3df"><text x="150" y="50" font-size="22" opacity=".85">z</text><text x="168" y="30" font-size="16" opacity=".6">z</text><text x="180" y="14" font-size="11" opacity=".4">z</text></g>
  </g>
`;

export const LampionDefs = memo(function LampionDefs() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1 1"
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute size-0"
      dangerouslySetInnerHTML={{ __html: `<defs>${RIG}</defs>` }}
    />
  );
});

export type LampionPose = "wave" | "cheer" | "rest" | "sad";

const VIEWBOX: Record<LampionPose, string> = {
  wave: "-10 -30 230 230",
  cheer: "-10 -40 220 230",
  rest: "-10 20 230 170",
  sad: "-10 10 220 180",
};

/** Poses où il a les yeux ouverts : ses yeux suivent le curseur, et un clic le rend content. */
const ALIVE: LampionPose[] = ["wave", "sad"];
const LOOK_RANGE = 4;

/**
 * Lampion dans l'une de ses poses : salue (accueil), saute (bonne nouvelle, chargement), dort (rien à
 * reprendre), triste (erreur, rien trouvé). Salut et tristesse : les yeux suivent le curseur ; un clic
 * le fait sauter de joie.
 */
export function Lampion({
  pose,
  label,
  className,
  ...rest
}: { pose: LampionPose; label: string } & Omit<SVGProps<SVGSVGElement>, "viewBox">) {
  const ref = useRef<SVGSVGElement>(null);
  const [joy, setJoy] = useState(false);
  const alive = ALIVE.includes(pose);

  useEffect(() => {
    if (!alive || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const svg = ref.current;
        if (!svg) return;
        const box = svg.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height / 2);
        const dist = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, dist / 240);
        svg.style.setProperty("--lx", String((dx / dist) * LOOK_RANGE * k));
        svg.style.setProperty("--ly", String((dy / dist) * LOOK_RANGE * k));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, [alive]);

  useEffect(() => {
    if (!joy) return;
    const id = window.setTimeout(() => setJoy(false), 1200);
    return () => window.clearTimeout(id);
  }, [joy]);

  return (
    <svg
      ref={ref}
      viewBox={VIEWBOX[joy ? "cheer" : pose]}
      role="img"
      aria-label={label}
      className={alive ? `${className ?? ""} cursor-pointer` : className}
      onClick={alive ? () => setJoy(true) : undefined}
      {...rest}
    >
      <use href={`#pose-${joy ? "cheer" : pose}`} />
    </svg>
  );
}

/** Logotype dessiné « mlsANIME » : à n'utiliser qu'en grand, jamais en dessous de 120 px de large. */
export const Wordmark = memo(function Wordmark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 700.88 104"
      role="img"
      aria-label="mlsANIME"
      className={className}
      dangerouslySetInnerHTML={{
        __html: `<g fill="currentColor" fill-rule="evenodd"><g transform="matrix(1 0 0 1 1 1)"><g transform="translate(0 0)"><path d="M2 26L31 22L30 40Q36 21 54 21Q69 21 73 38Q82 20 98 21Q121 21 120 52L122 97L91 100L90 59Q90 50 84 50Q75 50 76 65L77 98L47 100L47 59Q47 50 41 50C30 50 35 81 35 98L5 101Z"/></g><g transform="translate(121.9 0)"><path d="M2 5L35 1L34 64Q34 78 48 73L49 97Q3 110 4 72Z"/></g><g transform="translate(174.18 0)"><path d="M0 75L25 70Q26 81 38 81Q44 80 45 77C45 68 5 73 3 51Q0 27 30 23C53 19 71 27 74 43L49 49C47 44 43 41 38 41Q31 41 32 46Q32 50 49 51Q77 53 76 74C75 92 58 101 34 99Q7 99 0 75Z"/></g><g transform="translate(248.23 0)"><path d="M1 99L22 7Q48 3 72 3L97 96L61 101L58 84L37 85L35 98Z M40 63L55 62L46 29Z"/></g><g transform="translate(345.27 0)"><path d="M2 5L37 2L62 52L58 5L89 1L90 97L59 100L32 53L36 98L4 101Q6 44 2 5Z"/></g><g transform="translate(437.73 0)"><path d="M1 3L59 1L58 23L46 24L47 77L61 75L60 99L2 100L2 78L15 77L14 24L1 26Z"/></g><g transform="translate(500.06 0)"><path d="M2 96L7 3L46 1L58 51L72 4L112 2L116 98L82 100L83 52L69 96L43 98L31 50L34 100Z"/></g><g transform="translate(617.88 0)"><path d="M1 5L75 1L76 29L34 28L35 39L70 37L70 61L35 60L36 73L79 71L79 98Q41 101 4 99Z"/></g></g></g>`,
      }}
    />
  );
});
