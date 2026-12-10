// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.
// Keep the options of a question about the same length, so the length never gives the answer away.

export const QUIZ_POOL = {
  lesson: 'microscope-lab',
  title: 'Microscope Lab: Check Your Knowledge',
  questions: [
    {
      type: 'mc',
      q: 'Which part of the microscope do you look through?',
      options: [
        'The objective lens',
        'The eyepiece lens',
        'The stage plate',
        'The light source'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'Which objective lens should you start with?',
      options: [
        'The highest power (×40)',
        'Whichever is nearest',
        'The lowest power (×4)',
        'The middle power (×10)'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Why do we add a stain to many samples?',
      options: [
        'To kill the cells quickly',
        'To make parts of cells show up',
        'To make the slide stick',
        'To keep the sample warm'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'What is the coverslip for?',
      options: [
        'It holds the sample flat and thin',
        'It magnifies the sample a little',
        'It colours parts of the cells',
        'It clips the slide to the stage'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which knob should you use at high power (×40)?',
      options: [
        'The coarse focus knob',
        'The fine focus knob',
        'Both, turned very quickly',
        'Neither knob at all'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'The eyepiece is ×10 and the objective is ×40. What is the total magnification?',
      options: [
        '×50',
        '×4',
        '×400',
        '×4000'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Which of these do plant cells have but animal cells do not?',
      options: [
        'A nucleus',
        'Cytoplasm',
        'A cell membrane',
        'A cell wall'
      ],
      answer: 3
    },
    {
      type: 'mc',
      q: 'Which part holds the slide still on the stage?',
      options: [
        'The stage clips',
        'The coarse knob',
        'The eyepiece lens',
        'The microscope arm'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'How should you carry a microscope?',
      options: [
        'By the eyepiece lens',
        'By the stage plate',
        'By the arm and the base',
        'By the light source'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'What does the revolving nosepiece let you do?',
      options: [
        'Swap the objective lens',
        'Move the slide sideways',
        'Switch the light on',
        'Raise the whole stage'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'The eyepiece is ×10 and the objective is ×10. What is the total magnification?',
      options: [
        '×20',
        '×10',
        '×1000',
        '×100'
      ],
      answer: 3
    },
    {
      type: 'mc',
      q: 'Which stain makes the nucleus of an onion cell easier to see?',
      options: [
        'Iodine',
        'Salt water',
        'Food dye',
        'Washing-up liquid'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which stain is used to show the nucleus of cheek cells?',
      options: [
        'Methylene blue',
        'Orange squash',
        'Lemon juice',
        'Salt solution'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Why do air bubbles under a coverslip cause a problem?',
      options: [
        'They hide the cells below',
        'They make the cells grow faster',
        'They turn the stain red',
        'They warm the slide up'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'You should always start looking at a slide with the ×40 lens.',
      answer: false
    },
    {
      type: 'tf',
      q: 'Pondweed cells have chloroplasts, so they look green without a stain.',
      answer: true
    },
    {
      type: 'tf',
      q: 'Cheek cells have a cell wall, like onion cells.',
      answer: false
    },
    {
      type: 'mc',
      q: 'Which part of a plant cell contains chlorophyll for photosynthesis?',
      options: [
        'The nucleus',
        'The vacuole',
        'The cell membrane',
        'The chloroplast'
      ],
      answer: 3
    },
    {
      type: 'mc',
      q: 'What does the nucleus of a cell do?',
      options: [
        'Holds the DNA, controls the cell',
        'Stores sap to keep the cell firm',
        'Makes the green pigment for light',
        'Gives the cell a stiff outer layer'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'Moving to a higher power lets you see more detail, but a smaller area.',
      answer: true
    }
  ]
};

// Advanced adds these to the core pool.
export const QUIZ_POOL_ADVANCED = { ...QUIZ_POOL, title: 'Microscope Lab: Check Your Knowledge (Advanced)', questions: [...QUIZ_POOL.questions, ...[
  {
    type: 'mc',
    q: 'Why do red blood cells have no nucleus?',
    options: [
      'To fit in more haemoglobin',
      'Because they are dead cells',
      'It dissolves in the stain',
      'So they can divide faster'
    ],
    answer: 0
  },
  {
    type: 'mc',
    q: 'What do the cilia of a paramecium do?',
    options: [
      'Beat to swim and sweep in food',
      'Make food by photosynthesis',
      'Store water for dry times',
      'Detect light and warmth'
    ],
    answer: 0
  }
]] };
