// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.

export const QUIZ_POOL = {
  lesson: 'pc-builder',
  title: 'Build a PC: Check Your Knowledge',
  questions: [
    {
      type: 'mc',
      q: 'Which part is the brain of the computer?',
      options: [
        'Graphics card',
        'CPU',
        'RAM',
        'Power supply'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'What happens to everything in RAM when the computer is switched off?',
      options: [
        'It is kept for a week',
        'It is copied to the CPU',
        'It is lost',
        'It moves to the graphics card'
      ],
      answer: 2
    },
    {
      type: 'tf',
      q: 'A CPU made for an AM5 socket will fit a motherboard with an LGA1700 socket.',
      answer: false
    },
    {
      type: 'mc',
      q: 'Which part turns mains electricity from the wall into the low voltages the other parts need?',
      options: [
        'Power supply',
        'Motherboard',
        'CPU cooler',
        'Case'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which part works out the colour of millions of pixels and sends the picture to the monitor?',
      options: [
        'RAM',
        'Storage',
        'Graphics card',
        'Motherboard'
      ],
      answer: 2
    },
    {
      type: 'tf',
      q: 'DDR4 memory will fit into a DDR5 memory slot.',
      answer: false
    },
    {
      type: 'mc',
      q: 'What happens if a CPU runs without a cooler?',
      options: [
        'Nothing: coolers only make it quieter',
        'It runs twice as fast',
        'It forgets its programs',
        'It overheats within seconds and shuts down'
      ],
      answer: 3
    },
    {
      type: 'mc',
      q: 'Where does a fast NVMe drive plug in?',
      options: [
        'A drive bay with a cable',
        'An M.2 slot on the motherboard',
        'The long graphics card slot',
        'The CPU socket'
      ],
      answer: 1
    }
  ]
};
