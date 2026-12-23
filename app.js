// Draws the three screens and the About sheet. Everything from the verses file is put on the
// page as text (textContent), never as markup, so nothing in the file can run or change the page.

import {
  DEFAULT_PICTURE,
  ownPassagesOf,
  parseContent,
  pictureName,
  topicsOf,
} from "./content.js";
import { formatRoute, parseRoute, readingFor, stepped } from "./route.js";
import { WORDING, counter, passageCount, topicCount } from "./wording.js";

const CONTENT_FILE = "verses.json";
const SVG = "http://www.w3.org/2000/svg";
/** A drag at least this many pixels across, and mostly sideways, steps the reader. */
const SWIPE_PIXELS = 40;

/** Each icon as drawing instructions on a 24 x 24 grid. */
const ICONS = {
  back: [["path", { d: "M20 12H5m6-6-6 6 6 6" }]],
  left: [["path", { d: "M15 5l-7 7 7 7" }]],
  right: [["path", { d: "M9 5l7 7-7 7" }]],
  info: [
    ["circle", { cx: 12, cy: 12, r: 10, class: "solid" }],
    ["path", { d: "M12 11v6", stroke: "var(--background)" }],
    ["circle", { cx: 12, cy: 7.4, r: 1.3, fill: "var(--background)", stroke: "none" }],
  ],
};

const app = document.getElementById("app");
let categories = [];
let touchStart = null;

// --- Building blocks ---------------------------------------------------------

/** An element with a class, text and attributes. Text is always set as text. */
function el(tag, { className, text, ...attributes } = {}, children = []) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  element.append(...children);
  return element;
}

function icon(name) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const [shape, attributes] of ICONS[name]) {
    const part = document.createElementNS(SVG, shape);
    for (const [attribute, value] of Object.entries(attributes)) {
      part.setAttribute(attribute, value);
    }
    svg.append(part);
  }
  return svg;
}

/** A category's picture, purely decorative. One it does not have becomes the default. */
function picture(category) {
  const image = el("img", {
    className: "picture",
    alt: "",
    src: `pictures/${pictureName(category)}.jpg`,
  });
  image.addEventListener(
    "error",
    () => image.setAttribute("src", `pictures/${DEFAULT_PICTURE}.jpg`),
    { once: true },
  );
  return image;
}

function backLink(href) {
  return el("a", { className: "bar-button", href, "aria-label": WORDING.back }, [icon("back")]);
}

function title(text, className) {
  return el("h1", { className, text, tabindex: "-1" });
}

// --- Screens -----------------------------------------------------------------

function homeScreen() {
  const about = el("button", { className: "bar-button", type: "button" }, [icon("info")]);
  about.setAttribute("aria-label", WORDING.about);
  about.addEventListener("click", showAbout);
  return [
    el("div", { className: "bar" }, [el("span", { className: "bar-space" }), about]),
    title(WORDING.appName, "screen-title"),
    el("ul", { className: "cards" }, categories.map(card)),
  ];
}

function card(category, index) {
  const topics = topicsOf(category).length;
  const caption = [el("span", { className: "card-name", text: category.category })];
  if (topics > 0) {
    caption.push(el("span", { className: "card-count", text: topicCount(topics) }));
  }
  const link = el("a", { className: "card", href: `#/${index + 1}` }, [
    picture(category),
    el("span", { className: "card-fade" }),
    el("span", { className: "card-caption" }, caption),
  ]);
  return el("li", {}, [link]);
}

function topicsScreen(route) {
  const category = categories[route.category - 1];
  const rows = topicsOf(category).map((topic, index) =>
    topicRow(topic, formatRoute({ ...route, screen: "reader", topic: index + 1, passage: 1 })),
  );
  return [
    el("div", { className: "bar" }, [backLink("#/")]),
    title(category.category, "screen-title"),
    el("div", { className: "topic-picture" }, [picture(category)]),
    el("ul", { className: "topics" }, rows),
  ];
}

/** On screen: the name and a number. Read aloud: the name, then "9 passages". */
function topicRow(topic, href) {
  const link = el("a", { className: "topic", href }, [
    el("span", { className: "topic-name", text: topic.name }),
    el("span", { className: "topic-count", text: String(topic.verses.length), "aria-hidden": "true" }),
    el("span", { className: "spoken", text: passageCount(topic.verses.length) }),
    icon("right"),
  ]);
  return el("li", {}, [link]);
}

function readerScreen(route) {
  const reading = readingFor(route, categories);
  const passage = reading.passages[route.passage - 1];
  const up = route.topic === 0 ? "#/" : formatRoute({ screen: "topics", category: route.category });
  const page = el("div", { className: "passage" }, [
    el("h2", { className: "passage-source", text: passage.source }),
    el("p", { className: "passage-text", text: passage.text }),
  ]);
  page.addEventListener("touchstart", rememberTouch, { passive: true });
  page.addEventListener("touchend", (event) => swipe(event, route), { passive: true });
  return [
    el("div", { className: "bar" }, [
      backLink(up),
      title(reading.title, "bar-title"),
      el("span", { className: "bar-space" }),
    ]),
    page,
    controls(route, reading.passages.length),
  ];
}

function controls(route, total) {
  return el("div", { className: "controls" }, [
    stepButton("previous", "left", route, -1),
    el("span", { className: "counter", text: counter(route.passage, total), "aria-live": "polite" }),
    stepButton("next", "right", route, 1),
  ]);
}

function stepButton(name, iconName, route, by) {
  const button = el("button", { className: "step", type: "button", "data-step": name }, [
    icon(iconName),
  ]);
  button.setAttribute("aria-label", WORDING[name]);
  button.disabled = stepped(route, by, categories) === route;
  button.addEventListener("click", () => step(route, by, name));
  return button;
}

function messageScreen(text) {
  return [el("p", { className: "message", text, role: "alert" })];
}

// --- Moving about ------------------------------------------------------------

function currentRoute() {
  return parseRoute(location.hash, categories);
}

function screenFor(route) {
  if (route.screen === "topics") {
    return topicsScreen(route);
  }
  return route.screen === "reader" ? readerScreen(route) : homeScreen();
}

/** Draws the screen the address names and puts a screen reader at its title. */
function showScreen() {
  app.replaceChildren(...screenFor(currentRoute()));
  window.scrollTo(0, 0);
  app.querySelector("h1").focus({ preventScroll: true });
}

/**
 * Steps the reader without adding to the browser's history, so Back leaves the reader as it
 * does in the apps. Focus stays on the button used, or moves to the other at either end.
 */
function step(route, by, name) {
  const next = stepped(route, by, categories);
  if (next === route) {
    return;
  }
  history.replaceState(null, "", formatRoute(next));
  app.replaceChildren(...readerScreen(next));
  const used = app.querySelector(`[data-step="${name}"]`);
  (used.disabled ? app.querySelector(".step:not(:disabled)") : used)?.focus();
}

function rememberTouch(event) {
  const touch = event.changedTouches[0];
  touchStart = { x: touch.clientX, y: touch.clientY };
}

/** A mostly sideways drag: left for the next passage, right for the previous one. */
function swipe(event, route) {
  if (touchStart === null) {
    return;
  }
  const touch = event.changedTouches[0];
  const across = touch.clientX - touchStart.x;
  const down = touch.clientY - touchStart.y;
  touchStart = null;
  if (Math.abs(across) >= SWIPE_PIXELS && Math.abs(across) > Math.abs(down) * 2) {
    step(route, across < 0 ? 1 : -1, across < 0 ? "next" : "previous");
  }
}

function stepWithArrowKeys(event) {
  const route = currentRoute();
  if (route.screen !== "reader" || document.querySelector("dialog[open]")) {
    return;
  }
  if (event.key === "ArrowRight") {
    step(route, 1, "next");
  } else if (event.key === "ArrowLeft") {
    step(route, -1, "previous");
  }
}

// --- About -------------------------------------------------------------------

function showAbout() {
  const sheet = el("dialog", { className: "about", "aria-label": WORDING.about });
  const done = el("button", { className: "done", type: "button", text: WORDING.done });
  done.addEventListener("click", () => sheet.close());
  sheet.addEventListener("close", () => sheet.remove());
  sheet.append(
    el("div", { className: "bar" }, [
      el("span", { className: "bar-space" }),
      el("span", { className: "bar-title", text: WORDING.appName }),
      done,
    ]),
    el("div", { className: "about-body" }, [
      el("h2", { className: "about-heading", text: WORDING.about }),
      el("p", { className: "about-text", text: WORDING.aboutBody }),
      el("h2", { className: "about-heading", text: WORDING.scripture }),
      el("p", { className: "about-text", text: WORDING.scriptureBody }),
    ]),
  );
  document.body.append(sheet);
  sheet.showModal();
}

// --- Start -------------------------------------------------------------------

async function loadCategories() {
  const response = await fetch(CONTENT_FILE);
  if (!response.ok) {
    throw new Error(`${CONTENT_FILE}: ${response.status}`);
  }
  return parseContent(new Uint8Array(await response.arrayBuffer()));
}

async function start() {
  try {
    categories = await loadCategories();
  } catch {
    app.replaceChildren(...messageScreen(WORDING.loadError));
    return;
  }
  window.addEventListener("hashchange", showScreen);
  document.addEventListener("keydown", stepWithArrowKeys);
  showScreen();
}

start();
