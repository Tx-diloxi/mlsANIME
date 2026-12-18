import assert from "node:assert/strict";
import { test } from "node:test";
import { availableLangs, resolveLang } from "./lang";
import type { Episode } from "./types";

const ep = (sub: boolean, dub: boolean): Episode => ({
  id: "as:x:saison1/vostfr:1",
  number: 1,
  label: "1",
  title: "",
  sub,
  dub,
});

test("la VF demandée est gardée quand la saison l'a", () => {
  assert.equal(resolveLang("dub", availableLangs([ep(true, true)])), "dub");
});

test("sans VF, la VF demandée retombe sur le VOSTFR", () => {
  assert.equal(resolveLang("dub", availableLangs([ep(true, false)])), "sub");
});

test("sans VOSTFR, le VOSTFR demandé retombe sur la VF", () => {
  assert.equal(resolveLang("sub", availableLangs([ep(false, true)])), "dub");
});

test("liste encore inconnue ou vide : on garde la langue demandée", () => {
  assert.equal(resolveLang("dub", availableLangs(undefined), false), "dub");
  assert.equal(resolveLang("dub", availableLangs([])), "dub");
});
