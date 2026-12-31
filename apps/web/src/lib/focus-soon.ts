/** Focuses the first of these that is there, once React has drawn a change and a closing dialog has let go. */
export function focusSoon(...ids: [string, ...string[]]) {
  setTimeout(() => {
    for (const id of ids) {
      const element = document.getElementById(id);
      if (element) return element.focus();
    }
  }, 50);
}
