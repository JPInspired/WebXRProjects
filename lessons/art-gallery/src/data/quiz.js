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
    },
    {
      type: 'mc',
      q: 'Who painted The Starry Night?',
      options: [
        'Claude Monet',
        'Vincent van Gogh',
        'Edvard Munch',
        'Georges Seurat'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'Who painted the Mona Lisa?',
      options: [
        'Leonardo da Vinci',
        'Sandro Botticelli',
        'Johannes Vermeer',
        'Francisco Goya'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which painting shows a goddess arriving on the shore on a shell?',
      options: [
        'The Birth of Venus',
        'The Starry Night',
        'Girl with a Pearl Earring',
        'The Fighting Temeraire'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Monet painted his garden pond about 250 times. What kind of painting is Water Lilies?',
      options: [
        'Impressionist',
        'Surrealist',
        'Renaissance',
        'Neoclassical'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'The Scream: what is the figure really doing?',
      options: [
        'Covering its ears',
        'Calling for help',
        'Running away',
        'Singing loudly'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'Girl with a Pearl Earring is a portrait of a real, named person.',
      answer: false
    },
    {
      type: 'mc',
      q: 'Which artist made The Great Wave off Kanagawa?',
      options: [
        'Hokusai',
        'Seurat',
        'Turner',
        'Klimt'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Where did Van Gogh paint The Starry Night?',
      options: [
        'In a hospital in the south',
        'On a ship in a storm',
        'In a gallery in Paris',
        'In a Dutch windmill'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'The Third of May 1808 shows soldiers who fought for glory and honour.',
      answer: false
    },
    {
      type: 'mc',
      q: 'Which painting is by far the biggest of the twelve?',
      options: [
        'Mona Lisa',
        'The Night Watch',
        'The Great Wave off Kanagawa',
        'The Scream'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'Which painting shows Parisians relaxing on an island in the River Seine?',
      options: [
        'A Sunday on La Grande Jatte',
        'The Fighting Temeraire',
        'The Third of May 1808',
        'The Birth of Venus'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'Rembrandt painted The Night Watch in the 1600s.',
      answer: true
    }
  ]
};
