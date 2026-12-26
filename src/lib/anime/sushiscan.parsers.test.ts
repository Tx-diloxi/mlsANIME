import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  chapterUrl,
  cleanText,
  extractReaderJson,
  genreSlug,
  hasNextPage,
  parseCards,
  parseCardsWithCaptions,
  parseChapterLinks,
  parseScanChapters,
  parseScanPages,
  parseSeriesLinks,
  parseSeriesPage,
  seriesUrl,
} from "./sushiscan.parsers";

const fx = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

test("accueil : cartes .bsx, légendes, dédoublonnage et pagination", () => {
  const entries = parseCardsWithCaptions(fx("sushiscan-home.html"));
  assert.deepEqual(
    entries.map((e) => [e.card.slug, e.card.title, e.caption]),
    [
      ["ss:one-piece", "One Piece", "Chapitre 1180"],
      ["ss:black-clover", "Black Clover", "Chapitre 392"],
      ["ss:kingdom", "Kingdom", "Chapitre 874"],
    ],
  );
  assert.ok(entries.every((e) => e.card.source === "sushiscan"));
  assert.ok(
    entries.every((e) => e.card.image === e.card.banner && /^https:\/\//.test(e.card.image)),
  );
  assert.deepEqual(parseCards(fx("sushiscan-home.html")).length, 3);
  assert.equal(hasNextPage(fx("sushiscan-home.html"), 1), true);
  assert.equal(hasNextPage(fx("sushiscan-home.html"), 2), false);
});

test("fiche série : titre, image, description décodée, genres, infos et saison scan", () => {
  const page = parseSeriesPage(fx("sushiscan-series.html"), "one-piece");
  assert.equal(page.source, "sushiscan");
  assert.equal(page.slug, "ss:one-piece");
  assert.equal(page.title, "One Piece");
  assert.match(page.image, /OnePieceCov\.jpg$/);
  assert.equal(page.banner, page.image);
  assert.equal(
    page.description,
    "Fortune, gloire & pouvoir, c’est ce que possédait Gold Roger. L’aventure est lancée'!",
  );
  assert.deepEqual(page.genres, ["Action", "Aventure"]);
  assert.equal(page.info["Statut"], "En Cours");
  assert.equal(page.info["Année"], "1997");
  assert.deepEqual(page.seasons, [{ base: "scan", label: "Scans", langs: ["vf"], kind: "scan" }]);
});

test("chapitres : tri croissant, volumes ignorés, pages inconnues", () => {
  const links = parseChapterLinks(fx("sushiscan-series.html"));
  assert.deepEqual(links, [
    { number: 2, url: "https://sushiscan.net/one-piece-chapitre-2/" },
    { number: 10, url: "https://sushiscan.net/one-piece-chapitre-10/" },
  ]);
  assert.deepEqual(parseScanChapters(fx("sushiscan-series.html")), [
    { number: 2, pages: 0 },
    { number: 10, pages: 0 },
  ]);
  assert.deepEqual(parseScanChapters(""), []);
  assert.equal(chapterUrl("black-clover", 392), "https://sushiscan.net/black-clover-chapitre-392/");
});

test("lecteur : JSON échappé, toutes sources, URLs absolues dédupliquées", () => {
  const html = fx("sushiscan-chapter.html");
  assert.ok(extractReaderJson(html));
  assert.deepEqual(parseScanPages(html), [
    "https://c.sushiscan.net/wp-content/uploads97/BCChap392-01.webp",
    "https://c.sushiscan.net/wp-content/uploads97/BCChap392-02.webp",
    "https://c.sushiscan.net/wp-content/uploads97/BCChap392-03.webp",
  ]);
  assert.deepEqual(parseScanPages("<html></html>"), []);
  assert.deepEqual(parseScanPages('ts_reader.run({"sources":[{"images":[]}]})'), []);
});

test("utilitaires : texte, liens de série, genre et URL", () => {
  assert.equal(cleanText("<p>Un &amp; deux<br/> &#039;trois&#039;</p>"), "Un & deux 'trois'");
  assert.equal(genreSlug("Science-Fiction"), "science-fiction");
  assert.equal(genreSlug("Comédie"), "comedie");
  assert.equal(seriesUrl("one-piece"), "https://sushiscan.net/catalogue/one-piece/");
  const links = parseSeriesLinks(
    '<a class="series" href="https://sushiscan.net/catalogue/one-piece/" rel="1"><img src="/wp-content/uploads/OnePieceCov.jpg" title="One Piece"/></a>',
  );
  assert.equal(links[0].slug, "ss:one-piece");
  assert.equal(links[0].image, "https://sushiscan.net/wp-content/uploads/OnePieceCov.jpg");
  assert.equal(
    hasNextPage(
      '<div class="pagination"><a class="next" href="/genres/action/page/2/">2</a></div>',
      1,
    ),
    true,
  );
});
