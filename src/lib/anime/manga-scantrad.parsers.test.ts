import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  hasNextPage,
  parseCards,
  parseChapterList,
  parseMangaConfig,
  parseScanPages,
  parseSeriesPage,
} from "./manga-scantrad.parsers";

const fx = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

test("accueil : cartes .bsx, captions .epxs, source et slug préfixé", () => {
  const cards = parseCards(fx("manga-scantrad-home.html"));
  assert.equal(cards.length, 3);
  assert.deepEqual(
    cards.map((c) => [c.slug, c.title, c.caption, c.source]),
    [
      ["ms:colorist", "Colorist", "Chapitre 54", "manga-scantrad"],
      ["ms:santa-industries", "Santa Industries", "Chapitre 12", "manga-scantrad"],
      ["ms:other", "Other", undefined, "manga-scantrad"],
    ],
  );
  assert.equal(
    cards[0].image,
    "https://manga-scantrad.com/wp-content/uploads/2026/11/cover-33874.webp?ver=1",
  );
  assert.equal(cards[0].banner, cards[0].image);
  assert.equal(hasNextPage(fx("manga-scantrad-home.html"), 1), true);
  assert.equal(hasNextPage(fx("manga-scantrad-home.html"), 2), false);
});

test("fiche : titre, description décodée, couverture, saison scan et config AJAX", () => {
  const html = fx("manga-scantrad-series.html");
  const details = parseSeriesPage(html, "colorist");
  assert.equal(details.slug, "ms:colorist");
  assert.equal(details.source, "manga-scantrad");
  assert.equal(details.title, "Colorist");
  assert.equal(
    details.description,
    "Un monde plongé dans les ténèbres & la lumière. Kay rêve d’obtenir une couleur…",
  );
  assert.equal(
    details.image,
    "https://manga-scantrad.com/wp-content/uploads/2026/11/cover-33874.webp",
  );
  assert.equal(details.banner, details.image);
  assert.deepEqual(details.seasons, [
    { base: "scan", label: "Scans", langs: ["vf"], kind: "scan" },
  ]);
  assert.equal(parseMangaConfig(html)?.manga_id, "33874");
  assert.equal(parseMangaConfig(html)?.base_url, "https://manga-scantrad.com/manga/colorist/");
});

test("chapitres AJAX : tri croissant et pages à 0", () => {
  assert.deepEqual(parseChapterList(fx("manga-scantrad-chapters.html")), [
    { number: 1, pages: 0 },
    { number: 2, pages: 0 },
    { number: 53, pages: 0 },
    { number: 54, pages: 0 },
  ]);
  assert.deepEqual(parseChapterList("<p>rien</p>"), []);
});

test("planches : URLs absolues de stockage, ordre du document et déduplication", () => {
  const pages = parseScanPages(fx("manga-scantrad-chapter.html"));
  assert.deepEqual(
    pages.map((u) => u.split("/").pop()),
    ["1.webp?mst_rev=abc", "2.webp?mst_rev=abc", "3.webp?mst_rev=abc"],
  );
  assert.ok(pages.every((u) => u.startsWith("https://stockage.manga-scantrad.com/")));
});

test("mise en page actuelle : .page-item-detail, .tab-thumb et data-mst-reader-src", () => {
  const detail = `<div class="page-item-detail manga">
    <div class="item-thumb"><a href="https://manga-scantrad.com/manga/colorist/" title="Colorist"><img src="/wp-content/uploads/cover.webp"/></a></div>
    <div class="item-summary"><h3 class="h5"><a href="https://manga-scantrad.com/manga/colorist/">Colorist</a></h3>
    <div class="list-chapter"><div class="chapter-item"><span class="chapter font-meta"><a href="https://manga-scantrad.com/manga/colorist/chapitre-54/"><span title="Chapitre 54">Chapitre 54</span></a></span></div></div></div>
  </div>`;
  const cards = parseCards(detail);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].slug, "ms:colorist");
  assert.equal(cards[0].caption, "Chapitre 54");
  assert.equal(cards[0].image, "https://manga-scantrad.com/wp-content/uploads/cover.webp");

  const tab = `<div class="row c-tabs-item__content"><div class="tab-thumb"><a href="https://manga-scantrad.com/manga/colorist/" title="Colorist"><img src="https://manga-scantrad.com/wp-content/uploads/c-193x278.webp"/></a></div>
    <div class="tab-summary"><div class="post-title"><h3 class="h4"><a href="https://manga-scantrad.com/manga/colorist/">Colorist</a></h3></div>
    <div class="tab-meta"><span class="font-meta chapter"><a href="https://manga-scantrad.com/manga/colorist/chapitre-54/">Chapitre 54</a></span></div></div></div>`;
  assert.equal(parseCards(tab)[0].caption, "Chapitre 54");

  const pages = parseScanPages(
    '<div class="reading-content"><img data-mst-reader-src="https://stockage.manga-scantrad.com/a/1.webp" class="wp-manga-chapter-img"></div>',
  );
  assert.deepEqual(pages, ["https://stockage.manga-scantrad.com/a/1.webp"]);
});

test("HTML invalide ou vide : aucun résultat plutôt qu'une exception", () => {
  assert.deepEqual(parseCards("<html></html>"), []);
  assert.deepEqual(parseCards("not html at all"), []);
  assert.deepEqual(parseChapterList(""), []);
  assert.deepEqual(parseScanPages(""), []);
  assert.equal(parseMangaConfig("var manga = {invalid"), null);
  assert.equal(hasNextPage("<!doctype html><html></html>", 1), false);
});
