// Reads the verses file and refuses one that breaks the rules. The file is treated as untrusted
// input: bounded in size, checked field by field, and never trusted to name a file to load.
// The rules are the ones the apps apply: see ContentRules.java and ContentLoader.swift.

/** Upper bound on the verses file, the same as the apps'. */
export const MAX_BYTES = 5 * 1024 * 1024;

/** The picture shown for a category that names none the site has. */
export const DEFAULT_PICTURE = "default_image";

const CATEGORY_FIELDS = ["category", "imageRes", "verses", "subcategories"];
const SUBCATEGORY_FIELDS = ["name", "verses"];
const PASSAGE_FIELDS = ["source", "text"];

/** Thrown for a verses file the site will not show. `problem` names the rule it broke. */
export class ContentError extends Error {
  constructor(problem, detail) {
    super(`${problem}: ${detail}`);
    this.problem = problem;
  }
}

/** Turns the bytes of a verses file into its list of categories, or throws a ContentError. */
export function parseContent(bytes) {
  if (bytes.byteLength > MAX_BYTES) {
    throw new ContentError("TOO_LARGE", `${bytes.byteLength} bytes`);
  }
  const categories = list(decode(bytes), "the document");
  if (categories.length === 0) {
    throw new ContentError("NO_CATEGORIES", "the list is empty");
  }
  categories.forEach(checkCategory);
  return categories;
}

/** A category's topics, or an empty list when its passages are its own. */
export function topicsOf(category) {
  return category.subcategories ?? [];
}

/** The passages that belong to a category itself and not to one of its topics. */
export function ownPassagesOf(category) {
  return category.verses ?? [];
}

/**
 * The file name, without extension, of a category's picture: its imageRes, or else its name,
 * lower-cased with spaces and hyphens turned into underscores and apostrophes dropped. A name
 * that is anything but lower-case letters, digits and underscores gets the default picture, so
 * the verses file can never point the page at a path of its choosing.
 */
export function pictureName(category) {
  const name = (category.imageRes ?? category.category)
    .toLowerCase()
    .replaceAll(" ", "_")
    .replaceAll("'", "")
    .replaceAll("-", "_");
  return /^[a-z0-9_]+$/.test(name) ? name : DEFAULT_PICTURE;
}

function decode(bytes) {
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (error) {
    throw new ContentError("MALFORMED", String(error.message));
  }
}

function checkCategory(value) {
  const category = record(value, CATEGORY_FIELDS, "a category");
  const name = text(category, "category");
  if (category.imageRes !== undefined) {
    text(category, "imageRes");
  }
  if (isBlank(name)) {
    throw new ContentError("BLANK_CATEGORY_NAME", "a category has no name");
  }
  const passages = optionalList(category, "verses");
  const topics = optionalList(category, "subcategories");
  if (passages.length === 0 && topics.length === 0) {
    throw new ContentError("EMPTY_CATEGORY", name);
  }
  checkPassages(passages, name);
  topics.forEach((topic) => checkTopic(topic, name));
}

function checkTopic(value, category) {
  const topic = record(value, SUBCATEGORY_FIELDS, "a topic");
  const name = text(topic, "name");
  const passages = list(topic.verses, "verses");
  if (isBlank(name)) {
    throw new ContentError("BLANK_SUBCATEGORY_NAME", `in ${category}`);
  }
  if (passages.length === 0) {
    throw new ContentError("EMPTY_SUBCATEGORY", `${category} > ${name}`);
  }
  checkPassages(passages, `${category} > ${name}`);
}

function checkPassages(passages, location) {
  for (const value of passages) {
    const passage = record(value, PASSAGE_FIELDS, "a passage");
    if (isBlank(text(passage, "source")) || isBlank(text(passage, "text"))) {
      throw new ContentError("BLANK_PASSAGE", `in ${location}`);
    }
  }
}

/** An object with no field outside `allowed`. */
function record(value, allowed, what) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new ContentError("MALFORMED", `${what} is not an object`);
  }
  const unknown = Object.keys(value).filter((field) => !allowed.includes(field));
  if (unknown.length > 0) {
    throw new ContentError("MALFORMED", `${what} has the unknown field ${unknown[0]}`);
  }
  return value;
}

function list(value, what) {
  if (!Array.isArray(value)) {
    throw new ContentError("MALFORMED", `${what} is not a list`);
  }
  return value;
}

function optionalList(object, field) {
  return object[field] === undefined ? [] : list(object[field], field);
}

function text(object, field) {
  if (typeof object[field] !== "string") {
    throw new ContentError("MALFORMED", `${field} is not text`);
  }
  return object[field];
}

function isBlank(value) {
  return value.trim() === "";
}
