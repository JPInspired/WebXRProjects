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
    },
    {
      type: 'mc',
      q: 'Which organ makes bile and cleans the blood?',
      options: [
        'The liver',
        'The spleen',
        'The kidney',
        'The pancreas'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'What does the gallbladder do?',
      options: [
        'Stores bile to digest fats',
        'Makes insulin for the body',
        'Filters blood to make urine',
        'Absorbs water from food'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'Which organ makes insulin?',
      options: [
        'The stomach',
        'The liver',
        'The pancreas',
        'The gallbladder'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'What do the lungs do?',
      options: [
        'Take in oxygen, give out CO2',
        'Pump blood around the body',
        'Break down food with acid',
        'Filter waste from the blood'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'What does the trachea carry?',
      options: [
        'Air to and from the lungs',
        'Food on its way to the stomach',
        'Blood to and from the kidneys',
        'Urine on its way out'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'What does the oesophagus carry?',
      options: [
        'Food from mouth to stomach',
        'Air in and out of the lungs',
        'Bile into the small intestine',
        'Urine out of the body'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'The spleen helps to fight infection.',
      answer: true
    },
    {
      type: 'tf',
      q: 'The small intestine is shorter than the large intestine.',
      answer: false
    },
    {
      type: 'mc',
      q: 'Which two organs work together to take air into the body?',
      options: [
        'Lungs and diaphragm',
        'Liver and kidneys',
        'Heart and stomach',
        'Brain and bladder'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'The kidneys store urine until it leaves the body.',
      answer: false
    }
  ]
};
