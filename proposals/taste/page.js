(() => {
  const $ = (s) => document.querySelector(s);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Ouverture : la lune suit la position dans l'épisode d'exemple.
  const seek = $("#seek"), play = $("#play"), clock = $("#clock"), moon = $("#moon"), scene = $("#scene");
  const TOTAL = 24 * 60 + 10;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const draw = () => {
    const t = seek.value / 1000, s = t * TOTAL;
    moon.setAttribute("transform", `translate(${70 + t * 500} ${190 - Math.sin(t * Math.PI) * 120})`);
    scene.style.setProperty("--sky-top", `rgb(${mix([22, 36, 74], [10, 12, 26], t).join()})`);
    scene.style.setProperty("--sky-low", `rgb(${mix([88, 82, 120], [34, 36, 66], t).join()})`);
    clock.textContent = `${fmt(s)} / ${fmt(TOTAL)}`;
    seek.setAttribute("aria-valuetext", `${fmt(s)} sur ${fmt(TOTAL)}`);
  };
  let timer = null;
  const setPlaying = (on) => {
    play.setAttribute("aria-pressed", on);
    play.setAttribute("aria-label", on ? "Pause" : "Lecture");
    clearInterval(timer);
    if (!on) return;
    timer = setInterval(() => {
      seek.value = Math.min(1000, +seek.value + (reduce ? 10 : 1));
      draw();
      if (+seek.value >= 1000) setPlaying(false);
    }, reduce ? 1000 : 60);
  };
  const step = (sec) => { seek.value = Math.max(0, Math.min(1000, +seek.value + (sec / TOTAL) * 1000)); draw(); };
  seek.addEventListener("input", draw);
  play.addEventListener("click", () => setPlaying(play.getAttribute("aria-pressed") !== "true"));
  addEventListener("keydown", (e) => {
    if (e.target.closest("input, button, select, textarea, a") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " ") { e.preventDefault(); play.click(); }
    else if (e.key === "ArrowRight") step(5);
    else if (e.key === "ArrowLeft") step(-5);
  });
  play.setAttribute("aria-label", "Lecture");
  draw();

  // Recherche : titres inventés.
  const titles = [
    ["Le dernier train de lune", "Série"], ["Toits de verre", "Série"], ["Atelier des marées", "Série"],
    ["La lune sur les rails", "Film"], ["Train de nuit pour Aoi", "Série"], ["Verre et lumière", "Film"],
  ];
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const q = $("#q"), out = $("#results");
  const find = () => {
    const v = norm(q.value.trim());
    const hits = v ? titles.filter(([t]) => norm(t).includes(v)) : titles.slice(0, 3);
    out.innerHTML = "";
    if (!hits.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = "Aucun titre dans le catalogue. La recherche essaie AniList.";
      out.append(li);
      return;
    }
    for (const [t, k] of hits) {
      const li = document.createElement("li");
      const a = document.createElement("span"), b = document.createElement("span");
      a.textContent = t; b.textContent = k;
      li.append(a, b); out.append(li);
    }
  };
  q.addEventListener("input", find);
  find();

  // Langue
  const langs = { vostfr: "Voix d’origine, sous-titres français.", vf: "Doublage français." };
  document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-lang]").forEach((x) => x.setAttribute("aria-checked", x === b));
    $("#lang-out").textContent = langs[b.dataset.lang];
  }));

  // Lecteurs
  const rows = [...document.querySelectorAll("#players li")];
  const fail = $("#fail"), reset = $("#reset");
  const states = (on) => rows.forEach((r, i) => {
    const s = i < on ? "fail" : i === on ? "on" : "wait";
    r.dataset.state = s;
    const em = r.querySelector("em");
    if (i === 3) em.textContent = s === "on" ? "en lecture, sans suivi de progression" : s === "fail" ? "échec" : "intégré, sans suivi de progression";
    else em.textContent = { fail: "échec", on: "en lecture", wait: "en attente" }[s];
  });
  let cur = 0;
  fail.addEventListener("click", () => {
    if (cur < rows.length - 1) states(++cur);
    if (cur === rows.length - 1) { fail.hidden = true; reset.hidden = false; reset.focus(); }
  });
  reset.addEventListener("click", () => { cur = 0; states(0); reset.hidden = true; fail.hidden = false; fail.focus(); });

  // Statut
  const verbs = { "À voir": "est à voir", "En cours": "est en cours", "Terminé": "est terminé", "Abandonné": "est abandonné" };
  document.querySelectorAll("[data-s]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-s]").forEach((x) => x.setAttribute("aria-checked", x === b));
    $("#status-out").textContent = `« Le dernier train de lune » ${verbs[b.dataset.s]}.`;
  }));
})();
