import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  decodeEntities,
  parseToonakiCards,
  parseToonakiSeries,
  parseToonakiUpdates,
} from "./toonaki.parsers";

const fixture = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

test("décode les entités HTML courantes", () => {
  assert.equal(decodeEntities("I&#x27;m &amp; &#39;toi&#39; &quot;là&quot;"), "I'm & 'toi' \"là\"");
});

test("extrait les vignettes Toonaki sans doublons ni carte sans image", () => {
  const cards = parseToonakiCards(fixture("toonaki-cards.html"));
  assert.deepEqual(
    cards.map((c) => c.slug),
    [
      "toonaki:emperor-of-solo-play-1803",
      "toonaki:solo-ex-rank-summoner-6934",
      "toonaki:i-m-being-mistaken-for-an-s-rank-employee-4867",
      "toonaki:colorist-6891",
    ],
  );
  assert.equal(cards[0].title, "The Emperor of Solo Play");
  assert.equal(cards[2].title, "I'm Being Mistaken for an S-Rank Employee");
  assert.equal(cards[0].source, "toonaki");
  assert.match(cards[0].image, /^https:\/\/cdn\.toonaki\.com\/webtoons\//);
});

test("lit les nouveautés avec le numéro du dernier chapitre", () => {
  const cards = parseToonakiUpdates(fixture("toonaki-cards.html"));
  assert.equal(cards.find((c) => c.slug === "toonaki:colorist-6891")?.caption, "Chapitre 53");
});

test("lit une fiche Toonaki : titre, synopsis, auteur, genres et chapitres", () => {
  const series = parseToonakiSeries(fixture("toonaki-series.html"), "solo-ex-rank-summoner-6934");
  assert.ok(series);
  assert.equal(series.slug, "toonaki:solo-ex-rank-summoner-6934");
  assert.equal(series.source, "toonaki");
  assert.equal(series.title, "Solo Ex Rank Summoner");
  assert.equal(series.author, "Je-Yeol Lim / Studio Inus");
  assert.equal(series.totalChapters, 48);
  assert.deepEqual(series.genres, ["Action", "Fantaisie"]);
  assert.match(series.description, /Les invocations ont des rangs/);
  assert.deepEqual(
    series.chapters.map((c) => c.number),
    [1, 47, 48],
  );
  assert.equal(series.chapters[1].url, "https://toonaki.com/fr/solo-ex-rank-summoner-6934/47");
});

test("renvoie null si la page n'est pas une fiche", () => {
  assert.equal(parseToonakiSeries("<html><body>Erreur</body></html>", "inconnu-1"), null);
});
