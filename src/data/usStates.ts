export type USRegion = 'Northeast' | 'Midwest' | 'South' | 'West';

export interface USStateInfo {
  fips: string;
  code: string;
  name: string;
  capital: string;
  region: USRegion;
  nickname: string;
  funFact: string;
}

export const US_REGIONS: USRegion[] = ['Northeast', 'Midwest', 'South', 'West'];

export const US_STATES: USStateInfo[] = [
  { fips: '01', code: 'AL', name: 'Alabama', capital: 'Montgomery', region: 'South', nickname: 'Yellowhammer State', funFact: 'Montgomery is known as the birthplace of the modern Civil Rights Movement.' },
  { fips: '02', code: 'AK', name: 'Alaska', capital: 'Juneau', region: 'West', nickname: 'The Last Frontier', funFact: 'Juneau is the only US state capital unreachable by road from the rest of the continent.' },
  { fips: '04', code: 'AZ', name: 'Arizona', capital: 'Phoenix', region: 'West', nickname: 'Grand Canyon State', funFact: 'Phoenix is the most populous state capital in the United States.' },
  { fips: '05', code: 'AR', name: 'Arkansas', capital: 'Little Rock', region: 'South', nickname: 'The Natural State', funFact: 'Little Rock was named after a small rock formation along the Arkansas River.' },
  { fips: '06', code: 'CA', name: 'California', capital: 'Sacramento', region: 'West', nickname: 'The Golden State', funFact: 'Sacramento boomed during the 1849 California Gold Rush.' },
  { fips: '08', code: 'CO', name: 'Colorado', capital: 'Denver', region: 'West', nickname: 'Centennial State', funFact: 'Denver is the "Mile High City" — the 15th step of its Capitol sits exactly 5,280 feet above sea level.' },
  { fips: '09', code: 'CT', name: 'Connecticut', capital: 'Hartford', region: 'Northeast', nickname: 'Constitution State', funFact: 'Hartford was home to Mark Twain and Harriet Beecher Stowe.' },
  { fips: '10', code: 'DE', name: 'Delaware', capital: 'Dover', region: 'Northeast', nickname: 'The First State', funFact: 'Delaware became the first state to ratify the US Constitution in 1787.' },
  { fips: '12', code: 'FL', name: 'Florida', capital: 'Tallahassee', region: 'South', nickname: 'Sunshine State', funFact: 'Tallahassee comes from a Muskogean word meaning "old town."' },
  { fips: '13', code: 'GA', name: 'Georgia', capital: 'Atlanta', region: 'South', nickname: 'Peach State', funFact: 'Atlanta grew as a major railroad hub and hosted the 1996 Summer Olympics.' },
  { fips: '15', code: 'HI', name: 'Hawaii', capital: 'Honolulu', region: 'West', nickname: 'Aloha State', funFact: 'Honolulu means "sheltered bay" in Hawaiian and is home to Iolani Palace.' },
  { fips: '16', code: 'ID', name: 'Idaho', capital: 'Boise', region: 'West', nickname: 'Gem State', funFact: 'Boise comes from the French "les bois" ("the trees") spotted by early explorers.' },
  { fips: '17', code: 'IL', name: 'Illinois', capital: 'Springfield', region: 'Midwest', nickname: 'Prairie State', funFact: 'Abraham Lincoln lived and practiced law in Springfield before becoming president.' },
  { fips: '18', code: 'IN', name: 'Indiana', capital: 'Indianapolis', region: 'Midwest', nickname: 'Hoosier State', funFact: 'Indianapolis means "Indiana City" and hosts the famous Indy 500 race.' },
  { fips: '19', code: 'IA', name: 'Iowa', capital: 'Des Moines', region: 'Midwest', nickname: 'Hawkeye State', funFact: 'Des Moines is pronounced "Duh Moyn" — silent "s" from its French origin.' },
  { fips: '20', code: 'KS', name: 'Kansas', capital: 'Topeka', region: 'Midwest', nickname: 'Sunflower State', funFact: 'Topeka means "a good place to dig potatoes" in the Kansa-Osage language.' },
  { fips: '21', code: 'KY', name: 'Kentucky', capital: 'Frankfort', region: 'South', nickname: 'Bluegrass State', funFact: 'Frankfort sits in a scenic bend of the Kentucky River, not Louisville or Lexington!' },
  { fips: '22', code: 'LA', name: 'Louisiana', capital: 'Baton Rouge', region: 'South', nickname: 'Pelican State', funFact: 'Baton Rouge is French for "Red Stick," named after a red cypress marker post.' },
  { fips: '23', code: 'ME', name: 'Maine', capital: 'Augusta', region: 'Northeast', nickname: 'Pine Tree State', funFact: 'Augusta is the easternmost state capital in the United States.' },
  { fips: '24', code: 'MD', name: 'Maryland', capital: 'Annapolis', region: 'Northeast', nickname: 'Old Line State', funFact: 'Annapolis is home to the U.S. Naval Academy and served briefly as the US capital in 1783.' },
  { fips: '25', code: 'MA', name: 'Massachusetts', capital: 'Boston', region: 'Northeast', nickname: 'Bay State', funFact: 'Boston is one of America’s oldest cities and site of the 1773 Boston Tea Party.' },
  { fips: '26', code: 'MI', name: 'Michigan', capital: 'Lansing', region: 'Midwest', nickname: 'Great Lakes State', funFact: 'Lansing replaced Detroit as capital in 1847 to be closer to the center of the state.' },
  { fips: '27', code: 'MN', name: 'Minnesota', capital: 'Saint Paul', region: 'Midwest', nickname: 'Land of 10,000 Lakes', funFact: 'Saint Paul and neighboring Minneapolis are famously known as the Twin Cities.' },
  { fips: '28', code: 'MS', name: 'Mississippi', capital: 'Jackson', region: 'South', nickname: 'Magnolia State', funFact: 'Jackson was named in honor of General (later President) Andrew Jackson.' },
  { fips: '29', code: 'MO', name: 'Missouri', capital: 'Jefferson City', region: 'Midwest', nickname: 'Show-Me State', funFact: 'Jefferson City was named for President Thomas Jefferson, who oversaw the Louisiana Purchase.' },
  { fips: '30', code: 'MT', name: 'Montana', capital: 'Helena', region: 'West', nickname: 'Treasure State', funFact: 'Helena began as a gold rush camp called "Last Chance Gulch" in 1864.' },
  { fips: '31', code: 'NE', name: 'Nebraska', capital: 'Lincoln', region: 'Midwest', nickname: 'Cornhusker State', funFact: 'Lincoln was renamed from Lancaster in 1867 to honor Abraham Lincoln.' },
  { fips: '32', code: 'NV', name: 'Nevada', capital: 'Carson City', region: 'West', nickname: 'Silver State', funFact: 'Carson City is named after frontier scout Kit Carson, right near Lake Tahoe.' },
  { fips: '33', code: 'NH', name: 'New Hampshire', capital: 'Concord', region: 'Northeast', nickname: 'Granite State', funFact: 'Concord’s state house is the oldest in the US where lawmakers still meet in original chambers.' },
  { fips: '34', code: 'NJ', name: 'New Jersey', capital: 'Trenton', region: 'Northeast', nickname: 'Garden State', funFact: 'George Washington crossed the icy Delaware River to win the 1776 Battle of Trenton.' },
  { fips: '35', code: 'NM', name: 'New Mexico', capital: 'Santa Fe', region: 'West', nickname: 'Land of Enchantment', funFact: 'Founded in 1610, Santa Fe is the oldest and highest-elevation US state capital (7,199 ft)!' },
  { fips: '36', code: 'NY', name: 'New York', capital: 'Albany', region: 'Northeast', nickname: 'Empire State', funFact: 'Albany sits on the Hudson River — New York City is bigger, but Albany has been capital since 1797.' },
  { fips: '37', code: 'NC', name: 'North Carolina', capital: 'Raleigh', region: 'South', nickname: 'Tar Heel State', funFact: 'Raleigh is named after Sir Walter Raleigh and known as the "City of Oaks."' },
  { fips: '38', code: 'ND', name: 'North Dakota', capital: 'Bismarck', region: 'Midwest', nickname: 'Peace Garden State', funFact: 'Bismarck was named after German Chancellor Otto von Bismarck to attract German settlers.' },
  { fips: '39', code: 'OH', name: 'Ohio', capital: 'Columbus', region: 'Midwest', nickname: 'Buckeye State', funFact: 'Columbus was planned from scratch in 1812 right in the geographic center of Ohio.' },
  { fips: '40', code: 'OK', name: 'Oklahoma', capital: 'Oklahoma City', region: 'South', nickname: 'Sooner State', funFact: 'Oklahoma City is one of only two state capitals whose name includes the state name (with Indianapolis).' },
  { fips: '41', code: 'OR', name: 'Oregon', capital: 'Salem', region: 'West', nickname: 'Beaver State', funFact: 'Salem comes from the Semitic word "Shalom," meaning peace.' },
  { fips: '42', code: 'PA', name: 'Pennsylvania', capital: 'Harrisburg', region: 'Northeast', nickname: 'Keystone State', funFact: 'Harrisburg sits on the Susquehanna River — Philadelphia was once US capital, not PA’s current one!' },
  { fips: '44', code: 'RI', name: 'Rhode Island', capital: 'Providence', region: 'Northeast', nickname: 'Ocean State', funFact: 'Providence was founded in 1636 by Roger Williams as a haven for religious freedom.' },
  { fips: '45', code: 'SC', name: 'South Carolina', capital: 'Columbia', region: 'South', nickname: 'Palmetto State', funFact: 'Columbia was one of the first planned cities in the United States, chosen in 1786.' },
  { fips: '46', code: 'SD', name: 'South Dakota', capital: 'Pierre', region: 'Midwest', nickname: 'Mount Rushmore State', funFact: 'Locals pronounce Pierre like "Peer" — named for fur trader Pierre Chouteau Jr.' },
  { fips: '47', code: 'TN', name: 'Tennessee', capital: 'Nashville', region: 'South', nickname: 'Volunteer State', funFact: 'Nashville is world-famous as "Music City" and home to the Grand Ole Opry.' },
  { fips: '48', code: 'TX', name: 'Texas', capital: 'Austin', region: 'South', nickname: 'Lone Star State', funFact: 'Austin is named after Stephen F. Austin and boasts the largest urban bat colony in North America.' },
  { fips: '49', code: 'UT', name: 'Utah', capital: 'Salt Lake City', region: 'West', nickname: 'Beehive State', funFact: 'Salt Lake City hosted the 2002 Winter Olympics beside the Wasatch Mountains.' },
  { fips: '50', code: 'VT', name: 'Vermont', capital: 'Montpelier', region: 'Northeast', nickname: 'Green Mountain State', funFact: 'Montpelier has the smallest population of any US state capital (~8,000 people).' },
  { fips: '51', code: 'VA', name: 'Virginia', capital: 'Richmond', region: 'South', nickname: 'Old Dominion', funFact: 'Richmond’s State Capitol building was designed by Thomas Jefferson.' },
  { fips: '53', code: 'WA', name: 'Washington', capital: 'Olympia', region: 'West', nickname: 'Evergreen State', funFact: 'Olympia sits at the southern tip of Puget Sound, looking toward the Olympic Mountains.' },
  { fips: '54', code: 'WV', name: 'West Virginia', capital: 'Charleston', region: 'South', nickname: 'Mountain State', funFact: 'Charleston (West Virginia) is not to be confused with Charleston, South Carolina!' },
  { fips: '55', code: 'WI', name: 'Wisconsin', capital: 'Madison', region: 'Midwest', nickname: 'Badger State', funFact: 'Madison sits on a narrow strip of land (an isthmus) between Lakes Mendota and Monona.' },
  { fips: '56', code: 'WY', name: 'Wyoming', capital: 'Cheyenne', region: 'West', nickname: 'Equality State', funFact: 'Wyoming was the first US territory/state to grant women the right to vote (1869).' },
];

export const US_STATE_BY_FIPS: Record<string, USStateInfo> = Object.fromEntries(
  US_STATES.map((s) => [s.fips, s]),
);

export const US_STATE_BY_CODE: Record<string, USStateInfo> = Object.fromEntries(
  US_STATES.map((s) => [s.code, s]),
);
