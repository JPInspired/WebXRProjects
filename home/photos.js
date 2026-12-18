// The pictures in the main page banner. They change on their own, one after another, fading from one to the next.
// A visitor who prefers reduced motion sees the same changes without the fade (the stylesheet removes it).
const frame = document.querySelector('.photo');
const pictures = frame ? [...frame.querySelectorAll('img')] : [];
const HOLD = 7; // seconds on each picture

if (pictures.length > 1) {
  let current = 0;
  setInterval(() => {
    pictures[current].classList.remove('on');
    current = (current + 1) % pictures.length;
    pictures[current].classList.add('on');
  }, HOLD * 1000);
}
