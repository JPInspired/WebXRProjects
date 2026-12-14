// The tutorial's steps, in order. Testers quote a step's name in their feedback ("Pilot Tutorial, Throw"), so names stay
// the same when steps move; change the wording here after each round.
//
//   text     a sentence or two: one string, or { controllers, hands, screen } where the way to do it differs
//   modes    the ways in which the step can be done (all three when left out); elsewhere it is passed over
//   role     'teacher': not shown to someone who joined a class; 'student': only shown to them
//   class    needs a class session        colleague   needs a second person or device in it

export const PARTS = [['basics', 'The Basics'], ['class', 'Running a Class'], ['hosting', 'Hosting Well']];

export const STEPS = [
  { id: 'look', part: 'basics', name: 'Look Around', text: {
    controllers: 'Three lights are around you: one to your left, one to your right and one behind you. Turn your head, or your whole body, to look at each until it turns green.',
    hands: 'Three lights are around you: one to your left, one to your right and one behind you. Turn your head, or your whole body, to look at each until it turns green.',
    screen: 'Three lights are around the bench. Drag with the mouse to turn the view until you have looked at each one and it turns green.' } },
  { id: 'press', part: 'basics', name: 'Point and Press', text: {
    controllers: 'Point the line from your controller at the button below and pull the trigger. Press it three times.',
    hands: 'Point your hand at the button below and pinch your thumb and first finger together. Press it three times.',
    screen: 'Click the button below three times.' } },
  { id: 'pickup', part: 'basics', name: 'Pick Up', text: {
    controllers: 'Point at a shape, or reach out and touch it, then hold the trigger. Carry it to the pad of the same colour and let go. Place all three.',
    hands: 'Reach out to a shape and close your hand around it, or pinch it. Carry it to the pad of the same colour and open your hand. Place all three.',
    screen: 'Drag each shape with the mouse on to the pad of the same colour. Place all three.' } },
  { id: 'throw', part: 'basics', name: 'Throw', text: {
    controllers: 'Pick up the ball, swing your arm towards the basket and let go of the trigger as you swing. Getting it in is a bonus.',
    hands: 'Pick up the ball, swing your arm towards the basket and open your hand as you swing. Getting it in is a bonus.',
    screen: 'Drag the ball with the mouse and let go while it is still moving. Getting it in the basket is a bonus.' } },
  { id: 'move', part: 'basics', name: 'Move the Lab', modes: ['controllers', 'hands'], text: {
    controllers: 'Squeeze the side button (grip) on empty space, move your hand and let go. The whole lab comes with you, so you can put it on a desk.',
    hands: 'Turn a palm towards your face and touch Move with your other hand. Then pinch on empty space, drag the lab and let go.' } },
  { id: 'recenter', part: 'basics', name: 'Bring It Back', text: {
    controllers: 'If the lab is in an inconvenient place, press Settings, along the bottom of the panel on your left, then Bring Lab to Me.',
    hands: 'If the lab is in an inconvenient place, press Settings, along the bottom of the panel on your left, then Bring Lab to Me.',
    screen: 'If the view is in an inconvenient place, press Settings, along the bottom of the panel on your left, then Reset View.' } },
  { id: 'settings', part: 'basics', name: 'Change a Setting', text: 'Press Settings and change one thing: Sound, Voice (reads the cards aloud) or Seated (places the lab for someone sitting down).' },
  { id: 'hide', part: 'basics', name: 'Hide the Menus', modes: ['controllers', 'hands'], text: {
    controllers: 'Press B on your right controller to hide every menu, then press B again to bring them back.',
    hands: 'Turn a palm towards your face and touch Menus to hide every panel. Do the same again to bring them back.' } },
  { id: 'help', part: 'basics', name: 'Find Help', text: 'Press Help, along the bottom of the panel on your left. Every lesson has it, or Activity where there are questions. Close it with × when you have read it.' },

  { id: 'start', part: 'class', name: 'Start a Class', role: 'teacher', text: 'A class session lets others join your lesson while you lead it. Start a practice one now. The lesson reloads: press Enter again afterwards, and you will be back here.' },
  { id: 'join', part: 'class', name: 'Invite a Colleague', role: 'teacher', class: true, colleague: true, text: 'Ask a colleague on the same Wi-Fi to open the lessons page, type your code and their name at the top and press Join the Class. Skip this if you are on your own.' },
  { id: 'menu', part: 'class', name: 'The Teacher Menu', role: 'teacher', class: true, text: 'Press Class, along the bottom of the panel on your left. Only you, the teacher, see this menu. Look at all four tabs: Lesson, Board, Students and Class.' },
  { id: 'pause', part: 'class', name: 'Pause the Class', role: 'teacher', class: true, text: 'In the Teacher menu, open the Class tab. Press Pause the Class: students’ views dim and their controls stop. Then press Resume the Class.' },
  { id: 'timer', part: 'class', name: 'Set a Timer', role: 'teacher', class: true, text: 'On the Class tab, start a 1 minute timer. Everyone sees it count down and hears a chime at the end.' },
  { id: 'bench', part: 'class', name: 'Show Your Bench', role: 'teacher', class: true, text: 'On the Board tab, choose My Bench. Every student now sees your bench, live, behind their own. Choose Nothing to put it away.' },
  { id: 'students', part: 'class', name: 'Look After Students', role: 'teacher', class: true, colleague: true, text: 'On the Students tab you can see who has joined, Show one student’s work to everyone, Remove someone, and Close the Class so that nobody new can join. Show a colleague’s work, or close the class.' },
  { id: 'student', part: 'class', name: 'As a Student', role: 'student', class: true, text: 'You have joined a class, so this is what your students feel. Ask your teacher to pause the class and then to start a timer. Exchange roles afterwards and lead a class yourself.' },

  { id: 'hosting', part: 'hosting', name: 'Laptop or Headset', text: 'You can lead a class from either. Choose before you start: only the device that started the class can lead it.' },
  { id: 'habits', part: 'hosting', name: 'Good Habits', text: 'Before students arrive, check these once. They prevent most problems in a lesson.' },
  { id: 'finish', part: 'hosting', name: 'Finished', text: 'That is everything you need to teach a lesson. You can go back to any step from the panel on the left, or leave with Leave Lesson.' },
];

// The two comparison cards (the same points, at greater length, are on the Help page).
export const HOSTING = [
  ['From a Laptop', ['See the whole class list and type easily.', 'Planning a quiz? Host from a laptop: the quiz screen needs it.', 'Put your view on a projector for the room.', 'Students see one hand, where your mouse is.']],
  ['From a Headset', ['Walk around the room while you teach.', 'Students see your hands or controllers moving over your bench.', 'You can show things by picking them up.', 'Your view is only yours: you cannot project it from the lesson.']],
];

export const HABITS = [
  'Put the teacher’s device and every headset on the same Wi-Fi.',
  'Open the lesson first. Students can join only while yours is open.',
  'Keep your lesson in front: do not let the laptop or headset go to sleep.',
  'Share the six-character code. Students never sign in.',
  'Once everyone is in, use Close the Class.',
  'Charge the headsets and try the lesson once yourself beforehand.',
];
