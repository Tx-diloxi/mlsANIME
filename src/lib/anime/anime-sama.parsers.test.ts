import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  hasNextPage,
  parseAnimePage,
  parseCards,
  parseEpsArrays,
  parseHlsSource,
  parseJeton,
  parseLienResponse,
  parsePlanning,
  parseScanApiName,
  parseScanChapters,
  parseScanName,
  parseSendvidSource,
  parseSibnetSource,
  sourceEpisodeLabels,
} from "./anime-sama.parsers";

const fx = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

test("catalogue : cartes anime/film, sans scans seuls ni doublons", () => {
  const cards = parseCards(fx("catalogue.html"));
  assert.deepEqual(
    cards.map((c) => c.slug),
    ["one-piece", "frieren"],
  );
  assert.ok(cards.every((c) => c.title && c.image && c.banner));
  assert.equal(hasNextPage(fx("catalogue.html"), 1), true);
  assert.equal(hasNextPage(fx("catalogue.html"), 2), false);
});

test("fiche : titre, synopsis, saisons et langues", () => {
  const page = parseAnimePage(fx("anime.html"), "frieren");
  assert.equal(page.title, "Frieren");
  assert.equal(page.description, "Une elfe & ses compagnons.");
  assert.match(page.siteImage, /frieren\.jpg$/);
  assert.deepEqual(
    page.seasons.map((s) => [s.base, s.langs, s.kind]),
    [
      ["saison1", ["vostfr", "vf"], "anime"],
      ["scan", ["vf"], "scan"],
      ["film", ["vostfr"], "anime"],
    ],
  );
});

test("saison : tableaux epsN, jeton et repères lien:", () => {
  const html = fx("saison.html");
  const eps = parseEpsArrays(html);
  assert.deepEqual(Object.keys(eps), ["eps1", "eps2"]);
  assert.equal(eps.eps1[0], "lien:11");
  assert.equal(eps.eps2[1], "");
  assert.equal(parseJeton(html), "jeton-test-123");
  assert.deepEqual(sourceEpisodeLabels(html, 3), ["1", "2", "Spécial"]);
});

test("API lien.php et scans : réponses JSON", () => {
  assert.equal(parseLienResponse('{"u":"https://a.b/c"}'), "https://a.b/c");
  assert.equal(parseLienResponse('{"u":"http://a.b"}'), null);
  assert.equal(parseLienResponse("pas du json"), null);
  assert.deepEqual(parseScanChapters('{"2":10,"1":20,"0":5,"3":0}'), [
    { number: 1, pages: 20 },
    { number: 2, pages: 10 },
  ]);
  assert.deepEqual(parseScanChapters(""), []);
});

test("lecteurs : Sibnet, Sendvid, HLS", () => {
  assert.equal(parseSibnetSource(fx("sibnet.html")), "https://video.sibnet.ru/v/abc/123.mp4");
  assert.equal(parseSendvidSource(fx("sendvid.html")), "https://videos.sendvid.com/x.mp4?a=1&b=2");
  assert.equal(parseHlsSource(fx("hls.html")), "https://cdn.example/stream/master.m3u8");
  assert.equal(parseSibnetSource("<html></html>"), null);
});

test("planning : jours, aujourd'hui, cartes", () => {
  const days = parsePlanning(fx("planning.html"));
  assert.equal(days.length, 2);
  assert.equal(days[0].today, true);
  assert.equal(days[0].date, "14/12");
  assert.equal(days[0].items[0].slug, "frieren");
  assert.equal(days[0].items[0].lang, "dub");
  assert.equal(days[0].items[0].time, "18:00");
  assert.equal(days[1].items.length, 0);
});

test("scans : l'API reçoit le titre brut, espace finale comprise", () => {
  const html = '<h1 id="titreOeuvre" class="ct-titre">The Extra’s Academy Survival Guide </h1>';
  assert.equal(parseScanName(html), "The Extra’s Academy Survival Guide");
  assert.equal(parseScanApiName(html), "The Extra’s Academy Survival Guide ");
  assert.equal(parseScanApiName('<h1 id="titreOeuvre">L&#039;Épéiste</h1>'), "L'Épéiste");
});
