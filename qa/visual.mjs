/**
 * Contrôle visuel : ouvre les pages clés en mobile et en bureau (Chrome installé sur la machine),
 * vérifie des invariants de mise en page et enregistre des captures dans qa/screens/.
 *
 *   npm run dev            # dans un terminal
 *   npm run visual         # dans un autre (BASE_URL pour une autre adresse)
 *
 * Les invariants sont volontairement géométriques : les données viennent d'un site en ligne et
 * changent, donc pas de comparaison pixel à pixel.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:8082";
const OUT = new URL("./screens/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

// Thème de l'appareil : l'app le suit par défaut (réglage « Auto »).
const SCHEMES = (process.env.SCHEMES ?? "light,dark").split(",");

const VIEWPORTS = {
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  bureau: { viewport: { width: 1280, height: 800 } },
};

const PAGES = [
  { name: "accueil", path: "/" },
  { name: "explorer", path: "/search" },
  { name: "calendrier", path: "/planning" },
  { name: "suivi", path: "/library" },
  { name: "reglages", path: "/settings" },
  { name: "fiche", path: "/anime/tokyo-revengers?season=" },
  { name: "scans", path: "/read?slug=tokyo-revengers&base=scan&chapter=1" },
];

/** Évalué dans la page : renvoie la liste des invariants cassés. */
function check() {
  const problems = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth + 1) {
    problems.push(`défilement horizontal (${root.scrollWidth}px > ${innerWidth}px)`);
  }
  for (const chip of document.querySelectorAll(".chip")) {
    const h = Math.round(chip.getBoundingClientRect().height);
    if (Math.abs(h - 44) > 1)
      problems.push(`puce « ${chip.textContent.trim()} » haute de ${h}px (attendu 44)`);
  }
  // Badges d'heure du calendrier : même hauteur, jamais étirés.
  const badges = [
    ...document.querySelectorAll("ul.mt-6 li a > span:last-child > span:first-child"),
  ];
  for (const b of badges) {
    const r = b.getBoundingClientRect();
    if (r.width > 90)
      problems.push(`badge d'heure « ${b.textContent.trim()} » étiré (${Math.round(r.width)}px)`);
  }
  // Lecteur de scans : le titre ne passe pas sous la barre fixe du haut.
  const header = document.querySelector("header");
  const h1 = document.querySelector("main h1");
  if (header && h1 && location.pathname === "/read") {
    const headerBottom = header.getBoundingClientRect().bottom;
    if (h1.getBoundingClientRect().top < headerBottom - 1) {
      problems.push("le titre du chapitre passe sous la barre du haut");
    }
  }
  // Les boutons et liens tactiles restent assez grands.
  for (const el of document.querySelectorAll("main button, main a.chip")) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height && r.height < 40) {
      problems.push(
        `cible tactile trop basse : « ${(el.textContent || el.ariaLabel || "").trim().slice(0, 20)} » (${Math.round(r.height)}px)`,
      );
    }
  }
  return [...new Set(problems)];
}

const browser = await chromium.launch({ channel: "chrome" });
let failures = 0;

const runs = Object.entries(VIEWPORTS).flatMap(([vpName, options]) =>
  SCHEMES.map((scheme) => ({ vpName, options, scheme })),
);

for (const { vpName, options, scheme } of runs) {
  const label = `${vpName}, ${scheme === "dark" ? "sombre" : "clair"}`;
  const context = await browser.newContext({
    ...options,
    locale: "fr-FR",
    colorScheme: scheme,
    reducedMotion: "reduce",
  });
  for (const { name, path } of PAGES) {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    try {
      await page.goto(BASE + path, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(3500);
      const problems = await page.evaluate(check);
      problems.push(...errors.map((e) => `erreur de page : ${e}`));
      await page.screenshot({ path: `${OUT}${name}-${vpName}-${scheme}.png` });
      if (problems.length) {
        failures += problems.length;
        console.log(`✖ ${name} (${label})`);
        for (const p of problems) console.log(`    ${p}`);
      } else {
        console.log(`✔ ${name} (${label})`);
      }
    } catch (error) {
      failures++;
      console.log(`✖ ${name} (${label}) : ${error.message.split("\n")[0]}`);
    }
    await page.close();
  }
  await context.close();
}

await browser.close();
console.log(
  failures
    ? `\n${failures} problème(s). Captures : qa/screens/`
    : "\nTout est bon. Captures : qa/screens/",
);
process.exit(failures ? 1 : 0);
