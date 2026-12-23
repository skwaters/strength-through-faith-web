// Each screen has an address, kept after the # so the site needs no server of its own:
//
//   #/          the home screen
//   #/2         the second category's topics
//   #/2/5       the fifth topic of the second category, at its first passage
//   #/2/5/3     the same topic at its third passage
//   #/2/0/3     the second category's own passages, for a category that has no topics
//
// Everything counts from 1, as the counter on screen does. An address that names nothing real
// opens the home screen: it is typed by people and pasted from anywhere, so it is not trusted.

import { ownPassagesOf, topicsOf } from "./content.js";

export const HOME = Object.freeze({ screen: "home" });

/** Longer than any real address; anything past this is not worth reading. */
const MAX_LENGTH = 32;
const NUMBER = /^(0|[1-9][0-9]{0,5})$/;

/** The screen an address names. `hash` is location.hash, with or without its #. */
export function parseRoute(hash, categories) {
  const numbers = numbersIn(hash);
  if (numbers === null || numbers.length === 0 || numbers.length > 3) {
    return HOME;
  }
  const [category, topic, passage = 1] = numbers;
  if (category < 1 || category > categories.length) {
    return HOME;
  }
  if (topic === undefined) {
    return withoutTopic(category, categories[category - 1]);
  }
  const route = { screen: "reader", category, topic, passage };
  return isPassage(route, categories) ? route : HOME;
}

/** The address of a screen: the opposite of parseRoute. */
export function formatRoute(route) {
  if (route.screen === "topics") {
    return `#/${route.category}`;
  }
  if (route.screen === "reader") {
    return `#/${route.category}/${route.topic}/${route.passage}`;
  }
  return "#/";
}

/** What the reader shows for a route: a title and the passages to step through. */
export function readingFor(route, categories) {
  const category = categories[route.category - 1];
  if (route.topic === 0) {
    return { title: category.category, passages: ownPassagesOf(category) };
  }
  const topic = topicsOf(category)[route.topic - 1];
  return { title: topic.name, passages: topic.verses };
}

/** The route one passage on (`by` 1) or back (`by` -1), or the same route at either end. */
export function stepped(route, by, categories) {
  const next = { ...route, passage: route.passage + by };
  return isPassage(next, categories) ? next : route;
}

/** A category opens on its topics, or straight on its own passages when it has no topics. */
function withoutTopic(category, content) {
  return topicsOf(content).length > 0
    ? { screen: "topics", category }
    : { screen: "reader", category, topic: 0, passage: 1 };
}

function isPassage(route, categories) {
  const category = categories[route.category - 1];
  const topics = topicsOf(category);
  if (route.topic > topics.length) {
    return false;
  }
  const passages = route.topic === 0 ? ownPassagesOf(category) : topics[route.topic - 1].verses;
  return route.passage >= 1 && route.passage <= passages.length;
}

/** The numbers between the slashes, or null if the address is not made of numbers alone. */
function numbersIn(hash) {
  if (typeof hash !== "string" || hash.length > MAX_LENGTH) {
    return null;
  }
  const parts = hash.replace(/^#/, "").split("/").filter((part) => part !== "");
  return parts.every((part) => NUMBER.test(part)) ? parts.map(Number) : null;
}
