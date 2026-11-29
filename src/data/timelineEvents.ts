import { AgeTier } from '../types';

export type TimelineDeckId = 'world' | 'us' | 'science' | 'space' | 'mixed';

export interface TimelineEvent {
  id: string;
  title: string;
  year: number; // negative = BCE
  yearLabel: string;
  deck: Exclude<TimelineDeckId, 'mixed'>;
  emoji: string;
  summary: string;
  minTier: AgeTier;
}

export const TIMELINE_DECKS: { id: TimelineDeckId; label: string; emoji: string }[] = [
  { id: 'mixed', label: 'Mixed History', emoji: '⏳' },
  { id: 'world', label: 'World History', emoji: '🌍' },
  { id: 'us', label: 'US History', emoji: '🦅' },
  { id: 'science', label: 'Science & Inventions', emoji: '🔬' },
  { id: 'space', label: 'Space Exploration', emoji: '🚀' },
];

export const TIMELINE_EVENTS: TimelineEvent[] = [
  // World History
  { id: 'w-pyramids', title: 'Great Pyramid of Giza Built', year: -2560, yearLabel: '2560 BCE', deck: 'world', emoji: '🔺', summary: 'Built as a tomb for Pharaoh Khufu, it stood as the tallest human structure for over 3,800 years.', minTier: 'kids8' },
  { id: 'w-olympics', title: 'First Ancient Olympic Games', year: -776, yearLabel: '776 BCE', deck: 'world', emoji: '🏛️', summary: 'Athletes from Greek city-states competed in Olympia in honor of Zeus.', minTier: 'kids8' },
  { id: 'w-greatwall', title: 'Qin Dynasty Connects the Great Wall', year: -221, yearLabel: '221 BCE', deck: 'world', emoji: '🧱', summary: 'Emperor Qin Shi Huang unified China and linked earlier northern defense walls.', minTier: 'kids8' },
  { id: 'w-rome-fall', title: 'Fall of the Western Roman Empire', year: 476, yearLabel: '476 CE', deck: 'world', emoji: '🛡️', summary: 'Emperor Romulus Augustulus was deposed, marking the start of the European Middle Ages.', minTier: 'kids8' },
  { id: 'w-magna', title: 'Magna Carta Signed in England', year: 1215, yearLabel: '1215', deck: 'world', emoji: '📜', summary: 'King John agreed to limit royal power—a cornerstone of modern constitutional law.', minTier: 'teens13' },
  { id: 'w-gutenberg', title: 'Gutenberg Printing Press', year: 1440, yearLabel: '1440', deck: 'world', emoji: '📖', summary: 'Movable metal type made books affordable and sparked a global explosion of literacy.', minTier: 'kids8' },
  { id: 'w-columbus', title: 'Columbus Reaches the Americas', year: 1492, yearLabel: '1492', deck: 'world', emoji: '⛵', summary: 'Christopher Columbus landed in the Caribbean, initiating permanent contact across the Atlantic.', minTier: 'kids8' },
  { id: 'w-magellan', title: 'First Circumnavigation of Earth', year: 1522, yearLabel: '1522', deck: 'world', emoji: '🧭', summary: 'Ferdinand Magellan’s expedition, completed by Juan Sebastián Elcano, sailed all the way around the globe.', minTier: 'teens13' },
  { id: 'w-shakespeare', title: 'Shakespeare Writes Hamlet', year: 1600, yearLabel: '1600', deck: 'world', emoji: '🎭', summary: 'William Shakespeare’s tragedy debuted at the Globe Theatre in London.', minTier: 'teens13' },
  { id: 'w-frenchrev', title: 'Storming of the Bastille', year: 1789, yearLabel: '1789', deck: 'world', emoji: '🥖', summary: 'The flashpoint of the French Revolution, reshaping European politics forever.', minTier: 'teens13' },
  { id: 'w-waterloo', title: 'Battle of Waterloo', year: 1815, yearLabel: '1815', deck: 'world', emoji: '⚔️', summary: 'Napoleon Bonaparte was decisively defeated, ending the Napoleonic Wars.', minTier: 'adults' },
  { id: 'w-eiffel', title: 'Eiffel Tower Opens in Paris', year: 1889, yearLabel: '1889', deck: 'world', emoji: '🗼', summary: 'Constructed for the 1889 World’s Fair to celebrate the centennial of the French Revolution.', minTier: 'kids8' },
  { id: 'w-ww1', title: 'World War I Begins', year: 1914, yearLabel: '1914', deck: 'world', emoji: '🌍', summary: 'A global conflict triggered in Europe that redrew borders across continents.', minTier: 'kids8' },
  { id: 'w-ww2', title: 'World War II Ends', year: 1945, yearLabel: '1945', deck: 'world', emoji: '🕊️', summary: 'Ended in 1945, followed by the founding of the United Nations.', minTier: 'kids8' },
  { id: 'w-everest', title: 'First Summit of Mount Everest', year: 1953, yearLabel: '1953', deck: 'world', emoji: '🏔️', summary: 'Sir Edmund Hillary and Tenzing Norgay became the first confirmed climbers to reach the top.', minTier: 'kids8' },
  { id: 'w-berlin', title: 'Fall of the Berlin Wall', year: 1989, yearLabel: '1989', deck: 'world', emoji: '🧱', summary: 'East and West Berlin reunited after 28 years, symbolizing the end of the Cold War.', minTier: 'kids8' },
  { id: 'w-mandela', title: 'Nelson Mandela Elected President', year: 1994, yearLabel: '1994', deck: 'world', emoji: '🇿🇦', summary: 'South Africa’s first fully democratic election ended decades of apartheid.', minTier: 'teens13' },
  { id: 'w-euro', title: 'Euro Currency Launches in Cash', year: 2002, yearLabel: '2002', deck: 'world', emoji: '💶', summary: 'Twelve European Union nations began using euro coins and banknotes in everyday life.', minTier: 'adults' },

  // US History
  { id: 'u-jamestown', title: 'Jamestown Colony Founded', year: 1607, yearLabel: '1607', deck: 'us', emoji: '🏡', summary: 'The first permanent English settlement in North America, located in Virginia.', minTier: 'kids8' },
  { id: 'u-mayflower', title: 'Pilgrims Land at Plymouth Rock', year: 1620, yearLabel: '1620', deck: 'us', emoji: '🚢', summary: 'Settlers aboard the Mayflower drafted the Mayflower Compact in Massachusetts.', minTier: 'kids8' },
  { id: 'u-declaration', title: 'Declaration of Independence Signed', year: 1776, yearLabel: '1776', deck: 'us', emoji: '🪶', summary: 'The 13 American colonies declared independence from Great Britain on July 4.', minTier: 'kids8' },
  { id: 'u-constitution', title: 'US Constitution Ratified', year: 1788, yearLabel: '1788', deck: 'us', emoji: '⚖️', summary: 'Established the framework of the United States federal government.', minTier: 'teens13' },
  { id: 'u-louisiana', title: 'Louisiana Purchase', year: 1803, yearLabel: '1803', deck: 'us', emoji: '🗺️', summary: 'President Thomas Jefferson doubled the size of the US by purchasing territory from France.', minTier: 'kids8' },
  { id: 'u-goldrush', title: 'California Gold Rush Begins', year: 1849, yearLabel: '1849', deck: 'us', emoji: '⛏️', summary: 'Over 300,000 prospectors ("Forty-Niners") rushed west in search of gold.', minTier: 'kids8' },
  { id: 'u-civilwar', title: 'Emancipation Proclamation Issued', year: 1863, yearLabel: '1863', deck: 'us', emoji: '🗽', summary: 'President Abraham Lincoln declared enslaved people in Confederate states free.', minTier: 'kids8' },
  { id: 'u-railroad', title: 'Transcontinental Railroad Completed', year: 1869, yearLabel: '1869', deck: 'us', emoji: '🚂', summary: 'The Golden Spike at Promontory Summit linked the US coasts by rail.', minTier: 'teens13' },
  { id: 'u-statue', title: 'Statue of Liberty Dedicated', year: 1886, yearLabel: '1886', deck: 'us', emoji: '🗽', summary: 'A gift from France erected in New York Harbor as a symbol of freedom.', minTier: 'kids8' },
  { id: 'u-suffrage', title: '19th Amendment Grants Women’s Vote', year: 1920, yearLabel: '1920', deck: 'us', emoji: '🗳️', summary: 'Guaranteed American women the constitutional right to vote nationwide.', minTier: 'kids8' },
  { id: 'u-depression', title: 'Wall Street Crash of 1929', year: 1929, yearLabel: '1929', deck: 'us', emoji: '📉', summary: 'Triggered the Great Depression, the deepest economic downturn of the 20th century.', minTier: 'teens13' },
  { id: 'u-golden-gate', title: 'Golden Gate Bridge Opens', year: 1937, yearLabel: '1937', deck: 'us', emoji: '🌉', summary: 'Spanning San Francisco Bay, it was then the longest suspension bridge in the world.', minTier: 'teens13' },
  { id: 'u-civilrights', title: 'Civil Rights Act Signed', year: 1964, yearLabel: '1964', deck: 'us', emoji: '✊', summary: 'Outlawed discrimination based on race, color, religion, sex, or national origin.', minTier: 'kids8' },
  { id: 'u-alaska-hi', title: 'Alaska & Hawaii Become US States', year: 1959, yearLabel: '1959', deck: 'us', emoji: '🇺🇸', summary: 'Alaska (49th) and Hawaii (50th) completed the 50-state union.', minTier: 'adults' },

  // Science & Inventions
  { id: 's-telescope', title: 'Galileo Turns Telescope to the Sky', year: 1609, yearLabel: '1609', deck: 'science', emoji: '🔭', summary: 'Galileo discovered Jupiter’s moons and craters on Earth’s Moon.', minTier: 'kids8' },
  { id: 's-newton', title: 'Newton Publishes Laws of Motion', year: 1687, yearLabel: '1687', deck: 'science', emoji: '🍎', summary: 'Isaac Newton’s Principia explained universal gravitation and classical mechanics.', minTier: 'teens13' },
  { id: 's-vaccine', title: 'First Smallpox Vaccine Developed', year: 1796, yearLabel: '1796', deck: 'science', emoji: '💉', summary: 'Edward Jenner pioneered vaccination, eventually leading to smallpox’s total eradication.', minTier: 'teens13' },
  { id: 's-darwin', title: 'Darwin Publishes On the Origin of Species', year: 1859, yearLabel: '1859', deck: 'science', emoji: '🦎', summary: 'Charles Darwin introduced the theory of evolution by natural selection.', minTier: 'teens13' },
  { id: 's-periodic', title: 'Mendeleev’s Periodic Table', year: 1869, yearLabel: '1869', deck: 'science', emoji: '🧪', summary: 'Dmitri Mendeleev organized chemical elements by atomic weight and predicted missing ones.', minTier: 'teens13' },
  { id: 's-telephone', title: 'First Telephone Call Made', year: 1876, yearLabel: '1876', deck: 'science', emoji: '☎️', summary: 'Alexander Graham Bell transmitted the first clear speech over wire.', minTier: 'kids8' },
  { id: 's-lightbulb', title: 'Edison’s Practical Light Bulb', year: 1879, yearLabel: '1879', deck: 'science', emoji: '💡', summary: 'Thomas Edison’s lab created a long-lasting incandescent filament bulb.', minTier: 'kids8' },
  { id: 's-xray', title: 'X-Rays Discovered', year: 1895, yearLabel: '1895', deck: 'science', emoji: '🩻', summary: 'Wilhelm Röntgen discovered invisible rays that could image bones inside the body.', minTier: 'adults' },
  { id: 's-wright', title: 'Wright Brothers’ First Powered Flight', year: 1903, yearLabel: '1903', deck: 'science', emoji: '✈️', summary: 'Orville and Wilbur Wright flew 120 feet over Kitty Hawk, North Carolina.', minTier: 'kids8' },
  { id: 's-relativity', title: 'Einstein’s General Relativity', year: 1915, yearLabel: '1915', deck: 'science', emoji: '🌌', summary: 'Albert Einstein showed gravity is the curving of spacetime by mass and energy.', minTier: 'teens13' },
  { id: 's-penicillin', title: 'Penicillin Discovered', year: 1928, yearLabel: '1928', deck: 'science', emoji: '🧫', summary: 'Alexander Fleming noticed mold killing bacteria, launching the antibiotic era.', minTier: 'kids8' },
  { id: 's-transistor', title: 'Transistor Invented at Bell Labs', year: 1947, yearLabel: '1947', deck: 'science', emoji: '🔌', summary: 'The tiny electronic switch that made all modern computers and phones possible.', minTier: 'adults' },
  { id: 's-dna', title: 'DNA Double Helix Structure Discovered', year: 1953, yearLabel: '1953', deck: 'science', emoji: '🧬', summary: 'Built on Rosalind Franklin’s X-ray images, Watson and Crick modeled DNA’s twisted ladder.', minTier: 'kids8' },
  { id: 's-www', title: 'World Wide Web Invented', year: 1989, yearLabel: '1989', deck: 'science', emoji: '🌐', summary: 'Tim Berners-Lee proposed HTML and HTTP at CERN, connecting documents globally.', minTier: 'kids8' },
  { id: 's-genome', title: 'Human Genome Project Completed', year: 2003, yearLabel: '2003', deck: 'science', emoji: '🔬', summary: 'Scientists mapped roughly 3 billion base pairs of human DNA.', minTier: 'teens13' },
  { id: 's-iphone', title: 'First iPhone Released', year: 2007, yearLabel: '2007', deck: 'science', emoji: '📱', summary: 'Popularized multi-touch smartphones and the mobile app era.', minTier: 'kids8' },
  { id: 's-higgs', title: 'Higgs Boson Discovered at CERN', year: 2012, yearLabel: '2012', deck: 'science', emoji: '⚛️', summary: 'Confirmed the particle field that gives fundamental particles their mass.', minTier: 'adults' },

  // Space Exploration
  { id: 'sp-sputnik', title: 'Sputnik 1 Launched', year: 1957, yearLabel: '1957', deck: 'space', emoji: '🛰️', summary: 'The first artificial Earth satellite kicked off the Space Age.', minTier: 'kids8' },
  { id: 'sp-gagarin', title: 'First Human in Space (Yuri Gagarin)', year: 1961, yearLabel: '1961', deck: 'space', emoji: '👨‍🚀', summary: 'Soviet cosmonaut Yuri Gagarin completed one orbit of Earth aboard Vostok 1.', minTier: 'kids8' },
  { id: 'sp-apollo11', title: 'Apollo 11 Moon Landing', year: 1969, yearLabel: '1969', deck: 'space', emoji: '🌕', summary: 'Neil Armstrong and Buzz Aldrin walked on the Moon while Michael Collins orbited above.', minTier: 'kids8' },
  { id: 'sp-viking', title: 'Viking 1 Lands on Mars', year: 1976, yearLabel: '1976', deck: 'space', emoji: '🔴', summary: 'Sent back the first clear close-up surface photographs from Mars.', minTier: 'teens13' },
  { id: 'sp-voyager', title: 'Voyager 1 & 2 Launched', year: 1977, yearLabel: '1977', deck: 'space', emoji: '🪐', summary: 'Toured the outer giant planets and became the first human craft to enter interstellar space.', minTier: 'kids8' },
  { id: 'sp-shuttle', title: 'First Space Shuttle Flight (Columbia)', year: 1981, yearLabel: '1981', deck: 'space', emoji: '🚀', summary: 'Launched the first reusable orbital spacecraft system.', minTier: 'teens13' },
  { id: 'sp-hubble', title: 'Hubble Space Telescope Launched', year: 1990, yearLabel: '1990', deck: 'space', emoji: '🔭', summary: 'Captured breathtaking deep-space images from orbit above Earth’s atmosphere.', minTier: 'kids8' },
  { id: 'sp-iss', title: 'International Space Station First Module', year: 1998, yearLabel: '1998', deck: 'space', emoji: '🛸', summary: 'Began orbital assembly of humanity’s continuously inhabited laboratory in space.', minTier: 'teens13' },
  { id: 'sp-curiosity', title: 'Curiosity Rover Lands on Mars', year: 2012, yearLabel: '2012', deck: 'space', emoji: '🤖', summary: 'Lowered by sky crane into Gale Crater to study Mars’s ancient habitability.', minTier: 'kids8' },
  { id: 'sp-newhorizons', title: 'New Horizons Flies Past Pluto', year: 2015, yearLabel: '2015', deck: 'space', emoji: '❄️', summary: 'Revealed Pluto’s icy heart-shaped plain, Sputnik Planitia.', minTier: 'teens13' },
  { id: 'sp-ingenuity', title: 'First Helicopter Flight on Mars', year: 2021, yearLabel: '2021', deck: 'space', emoji: '🚁', summary: 'NASA’s Ingenuity achieved powered, controlled flight on another planet.', minTier: 'kids8' },
  { id: 'sp-jwst', title: 'James Webb Space Telescope First Images', year: 2022, yearLabel: '2022', deck: 'space', emoji: '✨', summary: 'Peered deeper into the early infrared universe than any telescope before.', minTier: 'kids8' },
];

const TIER_RANK: Record<AgeTier, number> = { kids8: 1, teens13: 2, adults: 3 };

export function generateTimelineRound(
  deck: TimelineDeckId,
  tier: AgeTier,
  rng: () => number = Math.random,
): { shuffled: TimelineEvent[]; chronological: TimelineEvent[] } {
  const count = tier === 'kids8' ? 4 : tier === 'teens13' ? 5 : 6;
  const minGap = tier === 'kids8' ? 25 : tier === 'teens13' ? 8 : 2;

  const pool = TIMELINE_EVENTS.filter(
    (e) => (deck === 'mixed' || e.deck === deck) && TIER_RANK[e.minTier] <= TIER_RANK[tier],
  );
  const effectivePool = pool.length >= count ? pool : TIMELINE_EVENTS;

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  let picked: TimelineEvent[] = [];
  for (let attempt = 0; attempt < 60; attempt++) {
    const candidate = shuffle(effectivePool).slice(0, count);
    const sorted = [...candidate].sort((a, b) => a.year - b.year);
    const hasUniqueYears = sorted.every((e, idx) => idx === 0 || e.year !== sorted[idx - 1].year);
    const meetsGap = sorted.every((e, idx) => idx === 0 || e.year - sorted[idx - 1].year >= minGap);
    if (hasUniqueYears && (meetsGap || attempt > 35)) {
      picked = candidate;
      break;
    }
  }
  if (picked.length === 0) {
    picked = shuffle(effectivePool).slice(0, count);
  }

  const chronological = [...picked].sort((a, b) => a.year - b.year);
  let shuffled = shuffle(chronological);
  // Make sure it's not already solved by coincidence
  if (shuffled.every((e, i) => e.id === chronological[i].id) && shuffled.length >= 2) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }

  return { shuffled, chronological };
}

export function scoreTimelineOrder(userOrder: TimelineEvent[]): {
  correctPositions: number;
  total: number;
  isPerfect: boolean;
  chronological: TimelineEvent[];
} {
  const chronological = [...userOrder].sort((a, b) => a.year - b.year);
  let correctPositions = 0;
  for (let i = 0; i < userOrder.length; i++) {
    if (userOrder[i].id === chronological[i].id) correctPositions++;
  }
  return {
    correctPositions,
    total: userOrder.length,
    isPerfect: correctPositions === userOrder.length,
    chronological,
  };
}
