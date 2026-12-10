// The pool of questions the teacher's quiz screen draws from (shared/quiz). Every quiz is a random draw of these,
// with the options in a random order, so it is different each time. Format: shared/quiz/format.js.
// Keep the options of a question about the same length, so the length never gives the answer away.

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
        'To store oxygen for later',
        'To make the blood flow faster',
        'To clean waste out of blood'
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
        'It beats faster and harder',
        'It stays exactly the same',
        'It slows down a little',
        'It stops for a few seconds'
      ],
      answer: 0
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
    },
    {
      type: 'mc',
      q: 'Which vessels bring oxygenated blood back from the lungs to the heart?',
      options: [
        'Aorta',
        'Pulmonary veins',
        'Coronary arteries',
        'Venae cavae'
      ],
      answer: 1
    },
    {
      type: 'mc',
      q: 'Which vessel takes deoxygenated blood from the right ventricle to the lungs?',
      options: [
        'Pulmonary artery',
        'Inferior vena cava',
        'Ascending aorta',
        'Pulmonary vein'
      ],
      answer: 0
    },
    {
      type: 'tf',
      q: 'Deoxygenated blood from the body enters the right atrium.',
      answer: true
    },
    {
      type: 'mc',
      q: 'Which valve sits between the left atrium and the left ventricle?',
      options: [
        'Tricuspid valve',
        'Aortic valve',
        'Mitral valve',
        'Pulmonary valve'
      ],
      answer: 2
    },
    {
      type: 'mc',
      q: 'Which chamber receives blood coming back from the body?',
      options: [
        'Left atrium',
        'Right atrium',
        'Left ventricle',
        'Right ventricle'
      ],
      answer: 1
    },
    {
      type: 'tf',
      q: 'The right ventricle has a thicker wall than the left ventricle.',
      answer: false
    },
    {
      type: 'mc',
      q: 'Where does blood go next after it leaves the right ventricle?',
      options: [
        'The lungs',
        'The brain',
        'The left atrium',
        'The liver'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'About how many times a minute does a resting heart beat?',
      options: [
        '10 to 20',
        '30 to 40',
        '60 to 80',
        '200 to 220'
      ],
      answer: 2
    },
    {
      type: 'tf',
      q: 'A heart attack happens when a clot completely blocks a coronary artery.',
      answer: true
    },
    {
      type: 'mc',
      q: 'What builds up inside the arteries in coronary heart disease?',
      options: [
        'Fatty deposits',
        'Tiny air bubbles',
        'Extra muscle fibres',
        'Clear salty water'
      ],
      answer: 0
    },
    {
      type: 'mc',
      q: 'What happens to a fit person\'s resting heart rate?',
      options: [
        'It is higher',
        'It is the same',
        'It stops',
        'It is lower'
      ],
      answer: 3
    },
    {
      type: 'mc',
      q: 'What makes the lub-dub sound of a heartbeat?',
      options: [
        'Muscle rubbing',
        'Valves closing',
        'The lungs filling',
        'Blood hitting the skin'
      ],
      answer: 1
    }
  ]
};
