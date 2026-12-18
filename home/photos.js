// The pictures in the main page banner. They change on their own, one after another, fading from one to the next,
// and two arrows step to the picture before or after (the timer then starts again, so a picture is never cut short).
// A visitor who prefers reduced motion sees the same changes without the fade (the stylesheet removes it).
const frame = document.querySelector('.photo');
const pictures = frame ? [...frame.querySelectorAll('img')] : [];
const HOLD = 7; // seconds on each picture

if (pictures.length > 1) {
  let current = 0;
  let timer;

  function show(index) {
    pictures[current].classList.remove('on');
    current = (index + pictures.length) % pictures.length;
    pictures[current].classList.add('on');
  }

  function start() {
    clearInterval(timer);
    timer = setInterval(() => show(current + 1), HOLD * 1000);
  }

  document.getElementById('photo-prev').addEventListener('click', () => { show(current - 1); start(); });
  document.getElementById('photo-next').addEventListener('click', () => { show(current + 1); start(); });
  start();
}
