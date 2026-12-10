// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.
// Keep the options of a question about the same length, so the length never gives the answer away.

export const QUIZ_POOL = {
  lesson: 'enzyme-lab',
  title: 'Enzymes: Starter Quiz',
  questions: [
    {
      type: 'mc',
      q: 'What is an enzyme?',
      options: [
        'A biological catalyst that speeds up reactions',
        'A type of fat that stores energy in cells',
        'A tiny cell found inside the liver tissue',
        'A sugar that gives cells their energy'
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
        'Nothing at all',
        'A colour change',
        'Bubbles of gas',
        'It freezes solid'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'What is the active site?',
      options: [
        'Where the substrate fits on the enzyme',
        'Where the enzyme is made in cells',
        'The hottest spot inside the flask',
        'The part of the cell with its DNA'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'What happens to most of our enzymes above about 60 °C?',
      options: [
        'They denature and stop working',
        'They work faster and faster',
        'They turn into a new enzyme',
        'Nothing, they carry on as normal'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Why do our cells need catalase?',
      options: [
        'To break down poisonous peroxide',
        'To digest food in the stomach',
        'To carry oxygen around the blood',
        'To store sugar in the muscles'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'What is the substrate in the Enzyme Lab experiment?',
      options: [
        'Hydrogen peroxide',
        'Liver tissue',
        'Carbon dioxide',
        'Distilled water'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which gas is produced when liver is put into hydrogen peroxide?',
      options: [
        'Carbon dioxide',
        'Hydrogen',
        'Oxygen',
        'Nitrogen'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'What is catalase?',
      options: [
        'An enzyme that splits peroxide',
        'A sugar found inside liver cells',
        'The gas given off by the liver',
        'A protein that stores oxygen'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Why is the gas collected over water?',
      options: [
        'You can read the gas volume from the water',
        'Water cools the gas down so it is safe',
        'The water stops the liver from drying out',
        'Oxygen only forms if water is present'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'An enzyme works faster and faster the hotter it gets, with no limit.',
      answer: false
    },
    {
      type: 'mc',
      q: 'What does denatured mean?',
      options: [
        'It changes shape and stops working',
        'It grows bigger and works faster',
        'It turns into a different sugar',
        'It joins up with another enzyme'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'A denatured enzyme goes back to normal when it cools down.',
      answer: false
    },
    {
      type: 'mc',
      q: 'Roughly how does the rate change for every 10 °C rise in temperature (before the enzyme denatures)?',
      options: [
        'It halves',
        'It doubles',
        'It rises ten times',
        'It does not change'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'Why is the reaction slow in the ice-cold flask?',
      options: [
        'Molecules move slowly and meet less',
        'The enzyme has been denatured by cold',
        'The liver has died in the cold',
        'There is too much water in the flask'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'To make it a fair test, what should you change between runs?',
      options: [
        'Only the temperature',
        'The temperature and the amount of liver',
        'Everything',
        'Nothing'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Why put the stopper on straight away?',
      options: [
        'Some gas would escape before timing',
        'It keeps the liver fresh for longer',
        'It stops water from spilling over',
        'It cools the flask down quickly'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'Enzymes are used up in the reactions they speed up.',
      answer: false
    },
    {
      type: 'mc',
      q: 'Why is liver used in this experiment?',
      options: [
        'It is packed with catalase',
        'It is the cheapest meat',
        'It contains no enzymes',
        'It is already warm enough'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'Each enzyme works on one particular substance.',
      answer: true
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
      'Amount of product made per unit time',
      'Total amount of product ever made',
      'The temperature the reaction happens at',
      'How long the reaction keeps going'
    ],
    answer: 0
  }
]] };
