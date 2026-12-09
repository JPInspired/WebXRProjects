// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.

export const QUIZ_POOL = {
  lesson: 'heart-lab',
  title: 'Heart Lab: Check Your Knowledge',
  questions: [
    {
      type: 'mc',
      q: 'How many chambers does the human heart have?',
      options: [
        'Two',
        'Three',
        'Four',
        'Six'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Which chamber has the thickest, strongest wall?',
      options: [
        'Right atrium',
        'Left ventricle',
        'Right ventricle',
        'Left atrium'
      ],
      answer: 1
    },
    {
      type: 'tf',
      q: 'The right side of the heart pumps blood to the whole body.',
      answer: false
    },
    {
      type: 'mc',
      q: 'What is the job of the heart valves?',
      options: [
        'To stop blood flowing backwards',
        'To store oxygen',
        'To make blood flow faster',
        'To clean the blood'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which blood vessel carries oxygenated blood from the left ventricle to the body?',
      options: [
        'Pulmonary artery',
        'Vena cava',
        'Aorta',
        'Pulmonary vein'
      ],
      answer: 2
    },
    {
      type: 'tf',
      q: 'The septum keeps oxygenated and deoxygenated blood apart.',
      answer: true
    },
    {
      type: 'mc',
      q: 'What happens to your heart when you start to run?',
      options: [
        'It stays exactly the same',
        'It slows down',
        'It stops briefly',
        'It beats faster and more strongly'
      ],
      answer: 3
    },
    {
      type: 'mc',
      q: 'What do the coronary arteries do?',
      options: [
        'Carry blood to the lungs',
        'Feed the heart muscle itself',
        'Carry blood to the brain',
        'Separate the two sides of the heart'
      ],
      answer: 1
    }
  ]
};
