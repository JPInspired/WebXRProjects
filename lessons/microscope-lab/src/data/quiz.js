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
