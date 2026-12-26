import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  decodeEntities,
  matchesQuery,
  parseCards,
  parseMaxPage,
  parsePageCount,
  parseScanChapters,
  parseScanPages,
  parseSeries,
  rscPayload,
} from "./poseidon.parsers";

const fx = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

test("accueil : cartes dédupliquées, titres du HTML et du payload RSC", () => {
  const cards = parseCards(fx("poseidon-home.html"));
  assert.deepEqual(
    cards.map((c) => c.slug),
    [
      "ps:absolute-dominion",
      "ps:star-embracing-swordmaster",
      "ps:reincarnation-of-the-suicidal-battle-god",
      "ps:the-extras-academy-survival-guide",
    ],
  );
  assert.equal(cards[0].title, "Absolute Dominion");
  assert.equal(cards[1].title, "Star-Embracing Swordmaster");
  assert.equal(cards[3].title, "The Extra’s Academy Survival Guide");
  assert.ok(cards.every((c) => c.source === "poseidon"));
  assert.ok(
    cards.every((c) => c.image === `https://poseidon-scans.net/api/covers/${c.slug.slice(3)}.webp`),
  );
  assert.ok(cards.every((c) => c.banner === c.image));
  assert.match(rscPayload(fx("poseidon-home.html")), /L'Épéiste raté de Sylvania/);
});

test("fiche : titre, description décodée sans balises, genres, saison scan et chapitres", () => {
  const series = parseSeries(fx("poseidon-series.html"), "absolute-dominion");
  assert.equal(series.source, "poseidon");
  assert.equal(series.slug, "ps:absolute-dominion");
  assert.equal(series.title, "Absolute Dominion");
  assert.equal(
    series.description,
    'Par l’auteur de Absolute Regression. « Je vais dominer le Jianghu ! » "Périple"',
  );
  assert.ok(!/<[^>]+>/.test(series.description));
  assert.equal(series.image, "https://poseidon-scans.net/api/covers/absolute-dominion.webp");
  assert.equal(series.banner, series.image);
  assert.deepEqual(series.genres, ["action", "aventure", "arts-martiaux"]);
  assert.deepEqual(series.seasons, [{ base: "scan", label: "Scans", langs: ["vf"], kind: "scan" }]);
  assert.deepEqual(
    series.chapters,
    [0, 1, 2, 3].map((number) => ({ number, pages: 0 })),
  );
  assert.throws(() => parseSeries("<html></html>", "inconnu"), /fiche invalide/);
});

test("chapitres : tri croissant, déduplication et filtrage par slug", () => {
  assert.deepEqual(parseScanChapters(fx("poseidon-series.html"), "absolute-dominion"), [
    { number: 0, pages: 0 },
    { number: 1, pages: 0 },
    { number: 2, pages: 0 },
    { number: 3, pages: 0 },
  ]);
  assert.deepEqual(parseScanChapters(fx("poseidon-series.html"), "other-manga"), [
    { number: 9, pages: 0 },
  ]);
  assert.deepEqual(parseScanChapters("<div></div>", "absolute-dominion"), []);
});

test("planches : ordre `order`, échappements RSC et URL absolues", () => {
  const html = fx("poseidon-chapter.html");
  assert.equal(parsePageCount(html), 3);
  assert.deepEqual(parseScanPages(html), [
    "https://poseidon-scans.net/api/chapters/absolute-dominion/cm1/page-a",
    "https://poseidon-scans.net/api/chapters/absolute-dominion/cm1/page-b",
    "https://poseidon-scans.net/api/chapters/absolute-dominion/cm1/page-c",
  ]);
  assert.throws(
    () => parseScanPages("<html>pas de planches</html>", "chapitre 1"),
    /aucune planche/,
  );
});

test("utilitaires : entités HTML, pagination SSR et filtre de recherche", () => {
  assert.equal(
    decodeEntities("Hero&#x27;s &amp; &quot;Lire&quot; &#39;VF&#39;"),
    "Hero's & \"Lire\" 'VF'",
  );
  assert.equal(parseMaxPage('<a href="/series?page=1">1</a><a href="/series?page=42">42</a>'), 42);
  assert.equal(parseMaxPage("<html></html>"), 1);
  const cards = parseCards(fx("poseidon-home.html"));
  assert.equal(matchesQuery(cards[0], "absolute"), true);
  assert.equal(matchesQuery(cards[0], "Dominion ABSOLUTE"), true);
  assert.equal(matchesQuery(cards[0], "solo leveling"), false);
});
