import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  animoflixEpisodeId,
  buildStreams,
  hasNextCataloguePage,
  isHlsHost,
  parseAutocomplete,
  parseEmbedUrls,
  parseEpisodes,
  parseHlsUrl,
  parseHomeSections,
  parseScanChapters,
  parseScanPages,
  parseSeasonLinks,
  parseSeries,
} from "./animoflix.parsers";

const fx = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

test("accueil : sections et vignettes dédupliquées", () => {
  const sections = parseHomeSections(fx("animoflix-home.html"));
  assert.ok(sections.length > 0);
  assert.ok(sections.every((s) => s.items.length > 0));
});

test("fiche : titre, synopsis, couverture et saisons anime + scans", () => {
  const series = parseSeries(fx("animoflix-series.html"), "black-clover");
  assert.equal(series.slug, "af:black-clover");
  assert.equal(series.source, "animoflix");
  assert.equal(series.title, "Black Clover");
  assert.match(series.description, /Asta rêve/);
  assert.equal(series.image, "https://animoflix.to/covers/black-clover.webp");
  assert.deepEqual(series.seasons, [
    { base: "scan", label: "Scans", langs: ["vf"], kind: "scan" },
    { base: "saison-2", label: "Saison 2", langs: ["vostfr", "vf"], kind: "anime" },
    { base: "film", label: "Film", langs: ["vostfr", "vf"], kind: "anime" },
  ]);
});

test("saison : épisodes avec langues VF et VOSTFR", () => {
  const episodes = parseEpisodes(fx("animoflix-season.html"), "black-clover", "saison-2");
  assert.deepEqual(episodes, [
    {
      id: "af:black-clover:saison-2/vostfr:8",
      number: 8,
      label: "8",
      title: "Épisode 8",
      sub: true,
      dub: true,
    },
    {
      id: "af:black-clover:saison-2/vostfr:9",
      number: 9,
      label: "9",
      title: "Épisode 9",
      sub: true,
      dub: true,
    },
  ]);
  assert.equal(animoflixEpisodeId(episodes[0].id)?.index, 8);
});

test("chapitres : tri croissant et déduplication", () => {
  assert.deepEqual(parseScanChapters(fx("animoflix-scanlist.html")), [
    { number: 2, pages: 0 },
    { number: 10, pages: 0 },
    { number: 189, pages: 0 },
  ]);
});

test("planches : URLs absolues triées par numéro", () => {
  assert.deepEqual(parseScanPages(fx("animoflix-chapter.html")), [
    "https://s2.animoflix.com/s2/scans/black-clover/189/1.jpg",
    "https://s2.animoflix.com/s2/scans/black-clover/189/2.jpg",
    "https://s2.animoflix.com/s2/scans/black-clover/189/3.jpg",
  ]);
});

test("lecteurs : URL d'intégration, HLS et construction des flux", () => {
  const html = fx("animoflix-episode.html");
  const embeds = parseEmbedUrls(html);
  assert.deepEqual(embeds, [
    "https://allisonargueworker.com/e/7exmo0ahrqth",
    "https://vidmoly.to/abc123",
  ]);
  assert.equal(parseHlsUrl(html), "https://cdn.example/stream/master.m3u8");
  assert.equal(isHlsHost(embeds[1]), true);
  assert.equal(isHlsHost(embeds[0]), false);
  const streams = buildStreams(embeds, "dub", {
    [embeds[1]]: "https://cdn.example/stream/master.m3u8",
  });
  assert.equal(streams.length, 2);
  assert.equal(streams[0].kind, "iframe");
  assert.equal(streams[1].kind, "hls");
  assert.match(streams[1].url, /^\/api\/proxy\?u=/);
});

test("autocomplétion et pagination du catalogue", () => {
  assert.equal(
    parseAutocomplete(
      JSON.stringify([{ title: "Black Clover", slug: "black-clover", cover: "black-clover.webp" }]),
    ).length,
    1,
  );
  assert.equal(hasNextCataloguePage('<a data-page="3">3</a>', 2), true);
  assert.ok(parseSeasonLinks(fx("animoflix-series.html")).length >= 3);
});
