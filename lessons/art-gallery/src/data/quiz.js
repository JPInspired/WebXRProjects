// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.
// Keep the options of a question about the same length, so the length never gives the answer away.

export const QUIZ_POOL = {
  lesson: 'art-gallery',
  title: 'Art Gallery: Check Your Knowledge',
  questions: [
    {
      type: 'mc',
      q: 'Which painting is the smallest of the twelve?',
      options: [
        'Girl with a Pearl Earring',
        'A Sunday on La Grande Jatte',
        'The Fighting Temeraire',
        'The Third of May 1808'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Seurat built A Sunday on La Grande Jatte from tiny dots of pure colour. What is this method called?',
      options: [
        'Impasto',
        'Sfumato',
        'Pointillism',
        'Chiaroscuro'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Why is The Night Watch so dark?',
      options: [
        'It shows a scene at night',
        'Old dark varnish built up',
        'He used a very dark paint',
        'It was lit by candlelight'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'The Great Wave is a woodblock print. What did that make possible?',
      options: [
        'Many cheap copies to sell',
        'Hanging it outdoors safely',
        'A painting that never fades',
        'Only one copy ever made'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'What does The Fighting Temeraire show changing?',
      options: [
        'Summer turning to winter',
        'Sail giving way to steam',
        'War giving way to peace',
        'A village becoming a city'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'In The Third of May 1808, why can we not see the soldiers’ faces?',
      options: [
        'Goya ran out of paint',
        'They are wearing masks',
        'Goya hid them on purpose',
        'The painting was damaged'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Which painting was made in the same year that photography was invented?',
      options: [
        'The Fighting Temeraire',
        'The Third of May 1808',
        'The Birth of Venus',
        'The Starry Night'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Klimt used real gold in The Kiss. Where else was gold leaf used, long before?',
      options: [
        'In Japanese woodblock prints',
        'In medieval religious art',
        'In Impressionist landscapes',
        'Nowhere, Klimt was first'
      ],
      answer: 1
    }
  ]
};
