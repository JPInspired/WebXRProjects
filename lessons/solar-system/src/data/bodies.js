// The Solar System, from the Sun out to its far edge: thirteen stations. Each has its facts for the info panel, its moons, and
// (for the eight planets) three clues for Who Am I. Distances are in AU (1 AU = the Earth's distance from the Sun, 149.6 million km).
// Counts of moons change every year as more are found, so they are worded as "more than" or "known so far".
//
// kind: 'star' | 'planet' | 'belt' | 'kuiper' | 'comet' | 'cloud'
//   r      the width compared with Earth (for planets), used by the Real Sizes row
//   au     where it sits on the Real Distances row (belts and clouds: the middle of the band)
// moons: { id, name, tex (see model/Textures.js), a (orbit, in the planet's display radius), s (size, in the planet's display radius), text }

export const STATIONS = [
  {
    id: 'sun', name: 'Sun', title: 'The Sun', kind: 'star', au: 0, r: 109,
    tag: 'Our star, a ball of hot gas that gives the whole system its light and heat',
    stats: [
      ['Width', '1.39 million km'],
      ['Compared with Earth', '109 times wider'],
      ['Surface', 'about 5,500 °C'],
      ['Core', 'about 15 million °C'],
      ['Age', '4.6 billion years'],
      ['Light to Earth', 'about 8 minutes'],
    ],
    facts: [
      'More than 99.8 percent of all the mass in the Solar System is in the Sun. Everything else is a small leftover.',
      'About 1.3 million Earths would fit inside it.',
      'It shines because its core turns hydrogen into helium, which releases huge amounts of energy.',
      'It is not solid: it spins faster at its equator (about 25 days) than at its poles (about 35 days).',
    ],
    moons: [],
  },
  {
    id: 'mercury', name: 'Mercury', title: 'Mercury', kind: 'planet', au: 0.39, r: 0.38,
    tag: 'The smallest planet, and the closest to the Sun',
    stats: [
      ['Width', '4,879 km'],
      ['Compared with Earth', '0.38 times'],
      ['From the Sun', '0.39 AU (58 million km)'],
      ['One day', '176 Earth days'],
      ['One year', '88 Earth days'],
      ['Temperature', '−180 °C to 430 °C'],
      ['Moons', 'none'],
    ],
    facts: [
      'It is the fastest planet: it races around the Sun in only 88 Earth days.',
      'Sunrise to sunrise takes 176 days, so one day on Mercury is twice as long as its year.',
      'It has almost no air to hold in the heat, so the day side is scorching and the night side is freezing.',
      'Its huge iron core takes up most of the planet. Its cratered surface looks very like our Moon.',
    ],
    moons: [],
    clues: ['I am the smallest planet in the Solar System.', 'I am the closest planet to the Sun, and I have no moons.', 'My year lasts only 88 Earth days, but one day on me lasts 176.'],
  },
  {
    id: 'venus', name: 'Venus', title: 'Venus', kind: 'planet', au: 0.72, r: 0.95,
    tag: 'The hottest planet, wrapped in thick clouds',
    stats: [
      ['Width', '12,104 km'],
      ['Compared with Earth', '0.95 times'],
      ['From the Sun', '0.72 AU (108 million km)'],
      ['One day', '243 Earth days'],
      ['One year', '225 Earth days'],
      ['Surface', 'about 465 °C'],
      ['Moons', 'none'],
    ],
    facts: [
      'It is hotter than Mercury, even though it is further from the Sun, because its thick carbon dioxide air traps the heat.',
      'The air pressure at the surface is about 92 times ours: like being 900 metres under the sea.',
      'It spins backwards compared with most planets, so the Sun rises in the west.',
      'One day on Venus (243 Earth days) is longer than its year (225 Earth days).',
      'After the Moon, it is the brightest object in our night sky.',
    ],
    moons: [],
    clues: ['I am the brightest planet in the night sky.', 'My thick clouds trap heat, so I am the hottest planet of all.', 'I spin backwards, and one day on me is longer than my year.'],
  },
  {
    id: 'earth', name: 'Earth', title: 'Earth and the Moon', kind: 'planet', au: 1, r: 1,
    tag: 'Our home, the only planet known to have life',
    stats: [
      ['Width', '12,742 km'],
      ['From the Sun', '1 AU (150 million km)'],
      ['One day', '24 hours'],
      ['One year', '365 days'],
      ['Temperature', 'about 15 °C on average'],
      ['Moons', '1'],
    ],
    facts: [
      'About 71 percent of its surface is covered by water, which is why it looks blue from space.',
      'Its air is about 78 percent nitrogen and 21 percent oxygen.',
      'It is tilted by 23.4 degrees, which gives us the seasons.',
      'It is the only planet not named after a god: the word simply means ground.',
    ],
    moons: [
      { id: 'moon', name: 'The Moon', tex: 'moon', a: 2.6, s: 0.27, text: 'About a quarter of Earth’s width, 384,400 km away. It turns once as it goes around once (27 days), so we always see the same face.' },
    ],
    clues: ['I am the only planet known to have life.', 'About three quarters of my surface is covered by water.', 'I am the third planet from the Sun, and I have one large moon.'],
  },
  {
    id: 'mars', name: 'Mars', title: 'Mars', kind: 'planet', au: 1.52, r: 0.53,
    tag: 'The red planet, cold and dusty, with the biggest volcano known',
    stats: [
      ['Width', '6,779 km'],
      ['Compared with Earth', '0.53 times'],
      ['From the Sun', '1.52 AU (228 million km)'],
      ['One day', '24 hours 37 minutes'],
      ['One year', '687 Earth days'],
      ['Temperature', 'about −63 °C on average'],
      ['Moons', '2'],
    ],
    facts: [
      'Its red colour comes from iron in the dust, which has rusted.',
      'Olympus Mons is about 22 km high, nearly three times the height of Mount Everest.',
      'Valles Marineris, a canyon about 4,000 km long, would stretch across most of Europe.',
      'Robot rovers and orbiters are studying it today, looking for signs that water once flowed there.',
    ],
    moons: [
      { id: 'phobos', name: 'Phobos', tex: 'rock', a: 2.2, s: 0.09, potato: true, text: 'About 22 km across, shaped like a potato. It circles Mars three times a day.' },
      { id: 'deimos', name: 'Deimos', tex: 'rock', a: 3.4, s: 0.06, potato: true, text: 'About 12 km across, even smaller than Phobos, and further out.' },
    ],
    clues: ['I am known as the red planet.', 'I am home to Olympus Mons, the biggest volcano known.', 'I am the fourth planet from the Sun, and I have two small moons.'],
  },
  {
    id: 'belt', name: 'Asteroid Belt', title: 'The Asteroid Belt', kind: 'belt', au: 2.7,
    tag: 'Millions of rocky leftovers between Mars and Jupiter',
    stats: [
      ['Where', 'between Mars and Jupiter'],
      ['From the Sun', '2.2 to 3.2 AU'],
      ['Made of', 'rock and metal'],
      ['Biggest member', 'Ceres, 940 km wide'],
      ['Together', 'about 4 percent of the Moon’s mass'],
    ],
    facts: [
      'These rocks are leftovers that never joined into a planet, because Jupiter’s strong gravity kept stirring them up.',
      'More than a million of them are over 1 km wide, yet they are so spread out that spacecraft pass through without trouble.',
      'Ceres, the biggest, is a dwarf planet. It holds about a third of the whole belt’s mass.',
      'Vesta, the second biggest at about 525 km, has been visited by a spacecraft, as has Ceres.',
    ],
    moons: [],
    dwarfs: [
      { id: 'ceres', name: 'Ceres', tex: 'ceres', text: 'A dwarf planet 940 km wide, big enough to be round. It may hold a layer of salty water under its crust. The colours here are an artist’s impression.' },
    ],
  },
  {
    id: 'jupiter', name: 'Jupiter', title: 'Jupiter', kind: 'planet', au: 5.2, r: 11.2,
    tag: 'The giant: bigger than all the other planets put together',
    stats: [
      ['Width', 'about 140,000 km'],
      ['Compared with Earth', '11 times wider'],
      ['From the Sun', '5.2 AU (779 million km)'],
      ['One day', '9 hours 56 minutes'],
      ['One year', '12 Earth years'],
      ['Cloud tops', 'about −110 °C'],
      ['Moons', 'more than 90 known'],
    ],
    facts: [
      'It is a gas giant, made mostly of hydrogen and helium, with no solid surface to stand on.',
      'About 1,300 Earths would fit inside it.',
      'It has the shortest day of any planet: it spins once in under 10 hours.',
      'The Great Red Spot is a storm wider than Earth that has been seen for at least 150 years.',
      'Galileo found its four biggest moons in 1610, which helped to show that not everything circles the Earth.',
    ],
    moons: [
      { id: 'io', name: 'Io', tex: 'io', a: 1.9, s: 0.115, text: 'The most volcanic moon known, with hundreds of active volcanoes. Jupiter’s pull squeezes it and heats it.' },
      { id: 'europa', name: 'Europa', tex: 'europa', a: 2.4, s: 0.1, text: 'A smooth shell of ice covers an ocean that holds about twice as much water as all Earth’s oceans.' },
      { id: 'ganymede', name: 'Ganymede', tex: 'ganymede', a: 3.0, s: 0.17, text: 'The biggest moon in the Solar System, wider than Mercury.' },
      { id: 'callisto', name: 'Callisto', tex: 'callisto', a: 3.7, s: 0.155, text: 'Its surface is the most heavily cratered known, and one of the oldest, at about four billion years.' },
    ],
    clues: ['I am the biggest planet, bigger than all the others together.', 'A storm bigger than Earth has raged on me for at least 150 years.', 'I spin faster than any other planet, and Galileo found my four biggest moons.'],
  },
  {
    id: 'saturn', name: 'Saturn', title: 'Saturn', kind: 'planet', au: 9.58, r: 9.45,
    tag: 'The ringed planet, light enough to float on water',
    stats: [
      ['Width', '116,460 km'],
      ['Compared with Earth', '9.4 times wider'],
      ['From the Sun', '9.6 AU (1.43 billion km)'],
      ['One day', 'about 10.5 hours'],
      ['One year', '29 Earth years'],
      ['Cloud tops', 'about −140 °C'],
      ['Moons', 'well over 100 known'],
    ],
    facts: [
      'Its rings are made of billions of pieces of ice, from dust grains to blocks as big as houses.',
      'They stretch for about 280,000 km, yet in most places they are only about 10 metres thick.',
      'It is the least dense planet. In a bathtub big enough, it would float.',
      'The count of its moons keeps growing as telescopes find smaller ones.',
    ],
    moons: [
      { id: 'titan', name: 'Titan', tex: 'titan', a: 3.3, s: 0.15, text: 'The only moon with a thick atmosphere. Its surface has rivers and lakes of liquid methane and ethane.' },
      { id: 'enceladus', name: 'Enceladus', tex: 'ice', a: 2.8, s: 0.06, text: 'A small, shiny moon whose icy geysers shoot water into space from an ocean below.' },
    ],
    clues: ['I have the most famous rings of any planet.', 'I am so light for my size that I would float on water.', 'I am the sixth planet from the Sun, and my moon Titan has an orange sky.'],
  },
  {
    id: 'uranus', name: 'Uranus', title: 'Uranus', kind: 'planet', au: 19.2, r: 4.01,
    tag: 'The ice giant that rolls around the Sun on its side',
    stats: [
      ['Width', '50,724 km'],
      ['Compared with Earth', '4 times wider'],
      ['From the Sun', '19.2 AU (2.87 billion km)'],
      ['One day', '17 hours'],
      ['One year', '84 Earth years'],
      ['Temperature', 'about −195 °C'],
      ['Moons', 'more than 25 known'],
    ],
    facts: [
      'It is tilted by 98 degrees, so it spins on its side. Each pole has 42 years of sunshine, then 42 years of darkness.',
      'William Herschel found it in 1781: the first planet discovered with a telescope.',
      'Methane gas in its air absorbs red light, which gives it a pale blue-green colour.',
      'Its moons are named after characters in the plays of Shakespeare and Pope.',
    ],
    moons: [
      { id: 'miranda', name: 'Miranda', tex: 'ice', a: 2.1, s: 0.07, text: 'A small moon with giant cliffs, one of them about 20 km high.' },
      { id: 'titania', name: 'Titania', tex: 'rock', a: 3.2, s: 0.11, text: 'The biggest moon of Uranus, about 1,580 km wide, with canyons and craters.' },
    ],
    clues: ['I was the first planet found with a telescope, in 1781.', 'I spin on my side, tilted by 98 degrees.', 'I am a pale blue-green ice giant, the seventh planet from the Sun.'],
  },
  {
    id: 'neptune', name: 'Neptune', title: 'Neptune', kind: 'planet', au: 30.1, r: 3.88,
    tag: 'The most distant planet, dark, cold and very windy',
    stats: [
      ['Width', '49,244 km'],
      ['Compared with Earth', '3.9 times wider'],
      ['From the Sun', '30.1 AU (4.5 billion km)'],
      ['One day', '16 hours'],
      ['One year', '165 Earth years'],
      ['Temperature', 'about −200 °C'],
      ['Moons', 'about 16 known'],
    ],
    facts: [
      'It has the fastest winds of any planet, faster than 2,000 km/h.',
      'It was found in 1846 by mathematics: astronomers worked out where an unseen planet must be, then looked there.',
      'It completed its first full orbit since being discovered in 2011.',
      'Its deep blue comes from methane in its air, and from another ingredient not yet fully understood.',
    ],
    moons: [
      { id: 'triton', name: 'Triton', tex: 'triton', a: 2.7, s: 0.14, text: 'It orbits backwards, so it was probably captured from the Kuiper Belt. Geysers of nitrogen erupt on its icy surface.' },
    ],
    clues: ['I am the most distant planet from the Sun.', 'I have the fastest winds of any planet, faster than 2,000 km/h.', 'I was found by mathematics before anyone saw me, and my moon Triton orbits backwards.'],
  },
  {
    id: 'kuiper', name: 'Kuiper Belt', title: 'The Kuiper Belt and Dwarf Planets', kind: 'kuiper', au: 42,
    tag: 'A vast belt of icy dwarf planets beyond Neptune, home to Pluto',
    stats: [
      ['Where', 'beyond Neptune'],
      ['From the Sun', 'about 30 to 50 AU'],
      ['Made of', 'ice and rock'],
      ['Light from the Sun', 'about 4 to 7 hours'],
      ['Best known', 'Pluto, Eris, Haumea, Makemake'],
    ],
    facts: [
      'It is like the asteroid belt, but far bigger and made of ice. Many short comets begin their journeys here.',
      'Pluto was the first member found, in 1930. It was called a planet until 2006, when it was grouped with the dwarf planets.',
      'The New Horizons spacecraft flew past Pluto in 2015 and found mountains of ice and a heart-shaped plain.',
      'Eris is almost the same size as Pluto. Its discovery in 2005 helped to start the debate about what counts as a planet.',
      'The colours of Eris, Haumea and Makemake here are an artist’s impression: no spacecraft has seen them closely.',
    ],
    moons: [],
    dwarfs: [
      { id: 'pluto', name: 'Pluto', tex: 'pluto', text: 'About 2,377 km wide, with five known moons. One orbit of the Sun takes 248 years. Its largest moon, Charon, is half its width.', moon: { id: 'charon', name: 'Charon', tex: 'charon', s: 0.5, a: 1.9 } },
      { id: 'eris', name: 'Eris', tex: 'eris', text: 'About 2,326 km wide and on average 68 AU from the Sun. One orbit takes 559 years.' },
      { id: 'haumea', name: 'Haumea', tex: 'haumea', text: 'It spins once in about four hours, which stretches it into an egg shape. It has a ring and two moons.' },
      { id: 'makemake', name: 'Makemake', tex: 'makemake', text: 'About 1,430 km wide and very cold. It was named after the creator god of the Rapa Nui people of Easter Island.' },
    ],
  },
  {
    id: 'comets', name: 'Comets', title: 'Comets', kind: 'comet', au: 60,
    tag: 'Dirty snowballs that grow glowing tails when they swing past the Sun',
    stats: [
      ['Made of', 'ice, dust and rock'],
      ['Nucleus', 'a few km to tens of km'],
      ['Tail', 'up to millions of km long'],
      ['Short comets', 'from the Kuiper Belt'],
      ['Long comets', 'from the Oort Cloud'],
      ['Halley’s Comet', 'returns about every 76 years'],
    ],
    facts: [
      'Far from the Sun a comet is a frozen lump. Near the Sun its ice turns to gas and dust, forming a glowing cloud (the coma) and tails.',
      'A comet has two tails: a curved yellow-white one made of dust, and a straight blue one made of glowing gas.',
      'Both tails always point away from the Sun, pushed by sunlight and the solar wind, even when the comet is leaving.',
      'Halley’s Comet was last seen in 1986 and will return in 2061. It is about 15 km long.',
      'In 2014 the Rosetta spacecraft orbited a comet, and its lander touched down on the surface.',
    ],
    moons: [],
  },
  {
    id: 'oort', name: 'Oort Cloud', title: 'The Oort Cloud', kind: 'cloud', au: 50000,
    tag: 'A giant shell of icy objects at the very edge of the Sun’s pull',
    stats: [
      ['Where', 'a huge shell around everything'],
      ['From the Sun', 'about 2,000 to 100,000 AU'],
      ['Made of', 'icy bodies, perhaps a trillion'],
      ['Light to cross', 'more than a year'],
      ['Seen directly', 'never: it is too far and dark'],
    ],
    facts: [
      'Nobody has seen it. Astronomers think it exists because long comets seem to fall in from every direction.',
      'Its outer edge may be nearly two light years away, about halfway to the nearest star.',
      'The Sun’s gravity barely holds these objects. A passing star can nudge one inwards to become a comet.',
      'Voyager 1, the most distant human-made object, is more than 160 AU away. It would need about 300 years to reach the cloud and 30,000 years to cross it.',
    ],
    moons: [],
  },
];

export const BY_ID = Object.fromEntries(STATIONS.map((s) => [s.id, s]));
export const PLANETS = STATIONS.filter((s) => s.kind === 'planet');

/** The steps of the Light Beam on the Real Distances row. */
export const LIGHT = [['mercury', '3 minutes'], ['venus', '6 minutes'], ['earth', '8 minutes'], ['mars', '12 minutes'], ['jupiter', '43 minutes'], ['saturn', '1 hour 20 minutes'], ['uranus', '2 hours 40 minutes'], ['neptune', '4 hours 10 minutes']];

/** A little memory aid for the order of the planets. */
export const MNEMONIC = 'My Very Educated Mother Just Served Us Noodles';
