// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.
// Keep the options of a question about the same length, so the length never gives the answer away.

export const QUIZ_POOL = {
  lesson: 'organs-lab',
  title: 'Identifying Organs: Check Your Knowledge',
  questions: [
    {
      type: 'mc',
      q: 'What is the main function of the small intestine?',
      options: [
        'Pump blood around the body',
        'Absorb nutrients from food',
        'Store urine for later',
        'Produce red blood cells'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'What is the role of the large intestine?',
      options: [
        'Absorb oxygen into the blood',
        'Break down most proteins',
        'Absorb water, form faeces',
        'Pump waste out of the body'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'How many kidneys does a healthy human usually have?',
      options: [
        'One',
        'Two',
        'Three',
        'Four'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'Which organ filters waste from the blood to make urine?',
      options: [
        'Liver',
        'Bladder',
        'Kidney',
        'Lung'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'What is the main job of the brain?',
      options: [
        'Pump blood around the body',
        'Control thought and movement',
        'Store waste from the blood',
        'Make hormones for the body'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'Which part of the body is directly controlled by the diaphragm?',
      options: [
        'Digestion',
        'Circulation',
        'Breathing',
        'Vision'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'What does the heart do?',
      options: [
        'Break down the food we eat',
        'Make the digestive juices',
        'Pump blood around the body',
        'Control muscle movement'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Where is urine stored before it leaves the body?',
      options: [
        'Kidney',
        'Urethra',
        'Bladder',
        'Liver'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'What happens to food in the stomach?',
      options: [
        'It passes straight into blood',
        'It is stored away as fat',
        'It is churned up with acid',
        'It is turned into urine'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Which organ separates the chest from the abdomen and helps with breathing?',
      options: [
        'Bladder',
        'Diaphragm',
        'Heart',
        'Spine'
      ],
      answer: 1
    }
  ]
};
