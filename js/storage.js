// Saves the game in progress on this device only, so a reload or iOS closing the tab doesn't lose it.
// Nothing leaves the browser.

const KEY = 'meal-survivor:v1';

export function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Private browsing or storage full: the game still works, it just won't resume.
  }
}
