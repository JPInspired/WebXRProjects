// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.

export const QUIZ_POOL = {
  lesson: 'enzyme-lab',
  title: 'Enzymes: Starter Quiz',
  questions: [
    {
      type: 'mc',
      q: 'What is an enzyme?',
      options: [
        'A biological catalyst: it speeds up reactions in living things',
        'A type of fat',
        'A kind of cell',
        'A sugar'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'The enzyme catalase breaks hydrogen peroxide down into…',
      options: [
        'carbon dioxide and water',
        'water and oxygen',
        'hydrogen and oxygen',
        'salt and water'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'What will you see when liver is put into hydrogen peroxide?',
      options: [
        'Nothing',
        'A colour change',
        'Lots of bubbles of gas',
        'It freezes'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'What is the active site?',
      options: [
        'The part of the enzyme where the substrate fits',
        'The nucleus of a cell',
        'The hottest part of the flask',
        'Where the enzyme is made'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'What happens to most of our enzymes above about 60 °C?',
      options: [
        'They work faster and faster',
        'They die',
        'They are denatured: they change shape and stop working',
        'Nothing'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Why do our cells need catalase?',
      options: [
        'To make glucose',
        'Hydrogen peroxide is made in cells and is poisonous, so it must be broken down quickly',
        'To digest food in the stomach',
        'To carry oxygen in the blood'
      ],
      answer: 1
    }
  ]
};

// Advanced adds these to the core pool.
export const QUIZ_POOL_ADVANCED = { ...QUIZ_POOL, title: 'Enzymes: Starter Quiz (Advanced)', questions: [...QUIZ_POOL.questions, ...[
  {
    type: 'mc',
    q: 'Which is the balanced equation for the breakdown of hydrogen peroxide?',
    options: [
      'H₂O₂ → H₂O + O₂',
      '2 H₂O₂ → 2 H₂O + O₂',
      'H₂O₂ → H₂ + O₂',
      '2 H₂O₂ → H₂O + 2 O₂'
    ],
    answer: 1
  },
  {
    type: 'mc',
    q: 'What is the rate of a reaction?',
    options: [
      'How much product is made in total',
      'How much product is made (or reactant used up) per unit of time',
      'The temperature it happens at',
      'How long it lasts'
    ],
    answer: 1
  }
]] };
