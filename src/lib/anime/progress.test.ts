import assert from "node:assert/strict";
import { test } from "node:test";
import { seenIndex, weekRecap } from "./progress";
import { resumeItems } from "./resume";
import type { ReadingProgress, WatchProgress } from "./library-store";

const ep = (slug: string, index: number, patch: Partial<WatchProgress> = {}): WatchProgress => ({
  episodeId: `as:${slug}:saison1/vostfr:${index}`,
  slug,
  animeTitle: slug,
  image: "",
  label: String(index),
  lang: "sub",
  time: 0,
  duration: 0,
  updatedAt: 1000 + index,
  ...patch,
});
const scan = (slug: string, chapter: number, updatedAt: number): ReadingProgress => ({
  slug,
  base: "scan",
  animeTitle: slug,
  image: "",
  chapter,
  max: chapter,
  updatedAt,
});

test("seenIndex retient le plus grand épisode ouvert de la saison", () => {
  const progress = { a: ep("x", 3), b: ep("x", 7), c: ep("y", 20) };
  assert.equal(seenIndex(progress, "x", "saison1"), 7);
  assert.equal(seenIndex(progress, "x", "saison2"), 0);
});

test("resumeItems mélange épisodes et scans du plus récent au plus ancien", () => {
  const items = resumeItems({ a: ep("x", 5, { updatedAt: 100 }) }, { r: scan("y", 12, 200) });
  assert.deepEqual(
    items.map((i) => [i.kind, i.slug]),
    [
      ["scan", "y"],
      ["episode", "x"],
    ],
  );
});

test("resumeItems garde un seul épisode par anime et écarte les épisodes terminés", () => {
  const done = ep("x", 9, { time: 99, duration: 100, updatedAt: 9000 });
  const items = resumeItems({ a: ep("x", 2), b: done }, {});
  assert.equal(items.length, 0);
});

test("weekRecap compte épisodes, chapitres et séries des sept derniers jours", () => {
  const now = 10 * 24 * 3600 * 1000;
  const recent = now - 1000;
  const old = now - 8 * 24 * 3600 * 1000;
  const recap = weekRecap(
    {
      a: ep("x", 1, { updatedAt: recent }),
      b: ep("x", 2, { updatedAt: recent }),
      c: ep("z", 1, { updatedAt: old }),
    },
    { r: scan("y", 3, recent) },
    now,
  );
  assert.equal(recap.episodes, 2);
  assert.equal(recap.chapters, 1);
  assert.equal(recap.series, 2);
  assert.equal(recap.top?.count, 2);
});

test("la sauvegarde mlsANIME fait l'aller-retour et refuse les autres formats", async () => {
  const { buildBackup, parseBackup } = await import("./backup");
  const json = buildBackup({
    favorites: {},
    progress: { a: ep("x", 1) },
    reading: { r: scan("y", 2, 5) },
  });
  const back = parseBackup(json);
  assert.equal(Object.keys(back?.progress ?? {}).length, 1);
  assert.equal(back?.reading.r.chapter, 2);
  assert.equal(parseBackup('{"_app":"anime-sama"}'), null);
  assert.equal(parseBackup("pas du json"), null);
});
