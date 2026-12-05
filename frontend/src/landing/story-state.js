// Shared, mutable scroll and pointer state. The page writes it on scroll (rAF-throttled); the 3D scene
// reads it every frame. Scrolling never re-renders React.
export const story = { progress: 0, pointerX: 0, pointerY: 0 }

// Hero + five chapters: one camera stop each (see scene.jsx).
export const STORY_STOPS = 6
