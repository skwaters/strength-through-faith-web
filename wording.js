// Every word the web version shows, in one place. They are the words of the Android and iPhone
// apps: web/tests/wording.test.mjs compares each with android/app/src/main/res/values/strings.xml.

export const WORDING = Object.freeze({
  appName: "Strength Through Faith",
  // The apps say "Please reinstall the app", which means nothing in a browser.
  loadError: "The verses could not be loaded. Please reload the page.",
  back: "Back",
  previous: "Previous",
  next: "Next",
  share: "Share",
  translation: "Berean Standard Bible",
});

/** A passage as plain text for another app: its words, a blank line, then where they are from. */
export function sharedPassage(passage) {
  return `${passage.text}\n\n${passage.source} (${WORDING.translation})`;
}

export function topicCount(count) {
  return count === 1 ? `${count} topic` : `${count} topics`;
}

/** Read aloud after a topic's name; on screen only the number shows. */
export function passageCount(count) {
  return count === 1 ? `${count} passage` : `${count} passages`;
}

export function counter(position, total) {
  return `${position} / ${total}`;
}
