// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.
// Keep the options of a question about the same length, so the length never gives the answer away.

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
        'Hard drive'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which part works out the colour of millions of pixels and sends the picture to the monitor?',
      options: [
        'Sound card',
        'Power supply',
        'Graphics card',
        'Network card'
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
        'It overheats and shuts down',
        'It runs twice as fast',
        'Nothing, it just runs quieter',
        'It forgets all its programs'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Where does a fast NVMe drive plug in?',
      options: [
        'A drive bay with a cable',
        'An M.2 slot on the board',
        'The long graphics slot',
        'A RAM slot on the board'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'What does RAM give the CPU?',
      options: [
        'A permanent place to keep files',
        'A fast, temporary workspace',
        'Cool air',
        'Low-voltage power'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'Which part do all the other parts plug into?',
      options: [
        'Case',
        'Power supply',
        'CPU cooler',
        'Motherboard'
      ],
      answer: 3
    },
    {
      type: 'tf',
      q: 'A CPU with no built-in graphics needs a graphics card, or the screen stays black.',
      answer: true
    },
    {
      type: 'mc',
      q: 'What goes in a thin layer between the CPU and its cooler?',
      options: [
        'Thermal paste',
        'Strong glue',
        'Plain water',
        'Soft foam'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which type of storage is the fastest?',
      options: [
        'Hard drive (spinning disk)',
        'SATA SSD',
        'NVMe SSD',
        'They are all the same speed'
      ],
      answer: 2
    },
    {
      type: 'tf',
      q: 'An NVMe drive has no moving parts.',
      answer: true
    },
    {
      type: 'mc',
      q: 'What does the power supply change mains electricity into?',
      options: [
        'Low, steady DC voltages',
        'High, pulsing AC voltages',
        'Radio signals and Wi-Fi',
        'Static electricity charge'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'Laptop memory (SO-DIMM) fits into a desktop memory slot.',
      answer: false
    },
    {
      type: 'mc',
      q: 'A PC needs 450 W at full load, but its power supply gives only 350 W. What happens?',
      options: [
        'It switches off',
        'It runs faster',
        'It runs more quietly',
        'Nothing at all'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which part holds the BIOS, the start-up program?',
      options: [
        'Graphics card',
        'Power supply',
        'Motherboard',
        'CPU cooler'
      ],
      answer: 2
    },
    {
      type: 'tf',
      q: 'Every graphics card fits in every case.',
      answer: false
    },
    {
      type: 'mc',
      q: 'In the kitchen comparison, which kitchen item is the RAM?',
      options: [
        'The pantry',
        'The extractor fan',
        'The gas supply',
        'The chef\'s worktop'
      ],
      answer: 3
    }
  ]
};
