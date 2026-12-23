// Every word the web version shows, in one place. They are the words of the Android and iPhone
// apps: web/tests/wording.test.mjs compares each with android/app/src/main/res/values/strings.xml.

export const WORDING = Object.freeze({
  appName: "Strength Through Faith",
  about: "About",
  aboutBody: "Bible verses for encouragement and reflection.",
  scripture: "Scripture",
  scriptureBody:
    "Scripture quotations are from the Berean Standard Bible, which is in the public domain.",
  done: "Done",
  // The apps say "Please reinstall the app", which means nothing in a browser.
  loadError: "The verses could not be loaded. Please reload the page.",
  back: "Back",
  previous: "Previous",
  next: "Next",
});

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
