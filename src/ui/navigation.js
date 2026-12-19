// navigation.js - pure back-stack logic for UI screens (no DOM): testable in Node.
// meta = { id: { modal: true } }. A modal screen leaves the screen below it visible (pause over HUD, confirm over settings);
// a non-modal screen hides everything below it. Every operation returns what changed: { opened[], closed[], top, changed }.
export function createNav(meta = {}) {
  let stack = [];
  const isModal = id => !!(meta[id] && meta[id].modal);
  const topOf = () => (stack.length ? stack[stack.length - 1] : null);
  function visible() {
    const out = [];
    for (let i = stack.length - 1; i >= 0; i--) { out.push(stack[i]); if (!isModal(stack[i])) break; }
    return out.reverse();
  }
  function apply(fn) {
    const before = visible(), topBefore = topOf();
    fn();
    const after = visible(), top = topOf();
    const opened = after.filter(i => !before.includes(i)), closed = before.filter(i => !after.includes(i));
    return { opened, closed, top, changed: opened.length > 0 || closed.length > 0 || top !== topBefore };
  }
  return {
    push: id => apply(() => { if (topOf() === id) return; stack = stack.filter(x => x !== id); stack.push(id); }),   // never duplicates an id
    replace: id => apply(() => { stack.pop(); stack = stack.filter(x => x !== id); stack.push(id); }),
    back: () => (stack.length < 2 ? { opened: [], closed: [], top: topOf(), changed: false } : apply(() => { stack.pop(); })),   // the root never pops
    home: id => apply(() => { stack = [id]; }),
    remove: id => apply(() => { stack = stack.filter(x => x !== id); }),
    clear: () => apply(() => { stack = []; }),
    visible,
    get stack() { return [...stack]; },
    get top() { return topOf(); },
    get canBack() { return stack.length > 1; }
  };
}

