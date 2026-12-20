// Static editorial photographs. The four numbers after the license select the visible
// square in the source image (left, top, side, reference width). The files
// retain the surrounding scene. All photographer and license links travel
// with the image, including in the standalone guide. The optional URL is
// for publishers outside Wikimedia Commons.
const collection: [string, string | number, string, string, string, number, number, number, number, string?][] = [
  ["Kateryna Sadurska","kh-126658","Kateryna Sadurska at the 2024 Apnea Games","Kharkiv Regional Military Administration","CC BY 4.0",735,78,389,1280,"https://kharkivoda.gov.ua/news/126658"],
  ["Maria Bobela Klovar",194950167,"Maria Bobela - polish depth freediving champion.jpg","Janna El Borno","CC BY 4.0",59,23,89,200],
  ["Johanna Nordblad",45123219,"Johannanordblad.jpg","Fulmarke","CC BY-SA 4.0",35,0,125,200],
  ["Andrey Matveenko",197768593,"Матвеенко Андрей, Чемпионат Мира 2023, 134м.jpg","Kohei Ueno @kuenok","CC0",34,30,146,200],
  ["Enzo Maiorca",109813049,"Enzo Maiorca (Sorrento, 1974).jpg","ANSA","Public domain",11,0,112,200],
  ["Olga Markina",126779551,"Ольга Михайловна Маркина.jpg","Маркина Ольга","CC BY-SA 4.0",57,34,73,200],
  ["Abdelatif Alouach",129587332,"Abedelatif alouach.jpg","SE-falcon","CC BY-SA 4.0",26,18,141,200],
  ["Hanako Hirose",25328177,"Hanako02.jpg","Asry","CC BY-SA 3.0",8,0,169,200],
  ["Jay Ku",136219756,"Jay Ku at Dean's Blue Hole in Long Island, Bahamas. Vertical Blue 2023, FIM Bronze Medal.jpg","Mermaidxpeace","CC BY-SA 4.0",34,21,131,200],
  ["Marianna Gillespie",111487914,"Athlete portrait Marianna Gillespie.jpg","Brian Ferro","CC BY-SA 4.0",34,1,145,200],
  ["Michael Board",34530285,"Michael-board-102m-CWF.jpg","Sylvain7171","CC BY-SA 4.0",0,1,177,200],
  ["Birgül Erken",46484186,"Birgul erken1.JPG","Warmice01","CC BY-SA 4.0",14,0,169,200],
  ["Antonio Mogavero",76167560,"Antonio Mogavero.jpg","Wikiwrit1","CC BY-SA 4.0",58,0,115,200],
  ["Agata Zalecka",64676493,"Agata Załęcka Aktorka.jpg","Marina Rygalina","CC BY-SA 3.0",59,1,95,200],
  ["Rüstem Derin",116997378,"Rüstem Derin Serbest Dalış Milli Sporcu.jpg","Rüstem Derin","CC BY-SA 4.0",60,20,91,200],
  ["Misuzu Okamoto",36377537,"2014年9月25日 AIDAフリーダイビング世界選手権（イタリア）にて.jpg","野田　幾子様","CC BY-SA 3.0",241,383,117,500],
  ["Zsófia Törőcsik",196308363,"Zsófia Törőcsik at the 2025 World Games.jpg","Roger1211","CC BY-SA 4.0",14,35,110,180],
  ["Alexey Molchanov",57785463,"Молчанов А.О.jpg","Акивис","CC BY-SA 4.0",0,0,160,160],
  ["Alessia Zecchini",55072921,"AlessiaZecchini.JPG","Alessia Zecchini","Public domain",42,0,139,240],
  ["William Trubridge",12872412,"Paolo portrait.jpg","Paolo Valenti","CC BY 3.0",38,0,164,240],
  ["Natalia Molchanova",57785462,"Молчанова Наталья Вадимовна.jpg","Акивис","CC BY-SA 4.0",0,0,193,193],
  ["Mateusz Malina",121826254,"Mateusz Malina Portrait.jpg","Sinama-Webmaster","CC BY-SA 4.0",46,13,94,180],
  ["Alenka Artnik Burghardt",112771783,"Alenka Artnik 2021.jpg","E.Sychev","CC BY-SA 4.0",0,0,188,188],
  ["Guillaume Néry",49318614,"Guillaume Nery.jpg","TEDx Toulouse","CC BY 2.0",17,0,121,160],
  ["Julia Kozerska",172676092,"Julia Kozerska Ateny 2025.jpg","Lulikessnow","CC BY-SA 4.0",63,91,75,180],
  ["Herbert Nitsch",28991364,"Herbert Nitsch.jpg","Heirich","CC BY-SA 3.0",0,1,157,180],
  ["Nataliia Zharkova",66183942,"Nataliia Zharkova pool .jpg","Anna Markel","CC BY-SA 4.0",109,0,82,240],
  ["Guillaume Bourdila",132737364,"World Championships Indoor.jpg","Loulypop02","CC BY-SA 4.0",0,0,151,151],
  ["Magdalena Solich-Talanda",172674309,"The World Games 2025.jpg","Lulikessnow","CC BY-SA 4.0",106,35,54,180],
  ["Loïc Leferme",64554214,"Val0002.jpg","Leferme Valérie","CC BY-SA 4.0",0,0,160,160],
  ["Şahika Ercümen",53974294,"Şahika Ercümen (2).jpg","Sakhalinio","CC BY-SA 4.0",44,0,146,230],
  ["Jacques Mayol",107117264,"Record mondial de poids constant - 62 m en 1989.png","Razeurmamba","CC BY-SA 4.0",37,2,85,240],
  ["Sofia Gomez Uribe",73386462,"Sofía Gomez Uribe.png","Alcaldía de Medellín","CC BY 3.0",0,0,218,218],
  ["Goran Čolak",27451999,"Goran Čolak.JPG","Ran acd","CC BY-SA 3.0",62,0,95,240],
  ["Alice Modolo",151038094,"Alice-Modolo-31-07-2024.jpg","Wikimodera","CC0",0,49,112,180],
  ["Samo Jeranko",111304524,"Samo Jeranko, Alenka Artnik, Japec Jakopin.jpg","E.Sychev","CC BY-SA 4.0",24,0,77,240],
  ["Umberto Pelizzari",9032145,"Umberto Pelizzari and Tomasz Nitka.jpg","Joanna nitka","CC BY-SA 3.0",95,29,86,240],
  ["Arthur Guérin-Boëri",45183440,"Arthur Guérin-Boëri lors des Championnats du Monde d'apnée 2013 à Kazan (RU).jpg","Sith-Raal","CC BY-SA 4.0",46,0,168,240],
  ["Japec Jakopin",111304524,"Samo Jeranko, Alenka Artnik, Japec Jakopin.jpg","E.Sychev","CC BY-SA 4.0",142,10,78,240],
  ["Stéphane Mifsud",79060150,"Stéphane Mifsud - Piscine.jpg","Franck Seguin","CC BY-SA 4.0",73,25,54,240],
  ["Arnaud Jerald",88509016,"Arnaud Jerald coming back from the depths during a training in Marseille.jpg","Allygaga","CC BY-SA 4.0",43,127,62,135],
]

// External publications host their own pictures. No third-party media loads in the game.
export const illustratedStories = new Set([
  'Heike Schwerdtner', 'Stéphane Tourreau', 'Jennifer Wendland', 'Luca Casalini', 'Paolo Frigo', 'Chiara Obino',
])
const publications = [
  ["Petar Klovar","https://freedivingranking.com/athlete/Petar-Klovar"],
  ["Tanya Streeter","https://freedivingranking.com/athlete/tanya-streeter"],
  ["Mirela Kardašević","https://www.freedivingranking.com/athlete/mirela-kardasevic"],
  ["Branko Petrovic","https://www.freedivingranking.com/athlete/Branko-Petrovic"],
  ["William Winram","https://freedivingranking.com/athlete/william-winram"],
  ["Davide Carrera","https://www.freedivingranking.com/athlete/Davide-Carrera"],
  ["Mara Guida","https://freedivingranking.com/athlete/Mara-Guida"],
  ["Vera Burkard","https://freedivingranking.com/athlete/Vera-Burkard"],
  ["Peter Munk Truelsen","https://freedivingranking.com/athlete/Peter-Munk-Truelsen"],
  ["Enchante Gallardo","https://freedivingranking.com/athlete/Enchante-Gallardo"],
  ["Sanda Delija","https://freedivingranking.com/athlete/Sanda-Delija"],
  ["Martino Valsangiacomo","https://www.freedivingranking.com/athlete/Martino-Valsangiacomo"],
  ["Vera Giampietro","https://freedivingranking.com/athlete/Vera-Giampietro"],
  ["Nanja van den Broek","https://www.deeperblue.com/video-nanja-van-den-broek-world-record-dive/","DeeperBlue"],
  ["Malte Striegler","https://unterwasserwelt.de/apnoe-malte-striegler-ist-der-schnellste-vdst-mann-der-welt-2018/","UnterWasserWelt"],
  ["Lidiia Stadnik","https://ngs.ru/text/sport/2026/06/27/76499817/","NGS"],
  ["Denis Arshanov","https://www.redyarsk.ru/articles/detail.php?id=7827","RedYarsk"],
  ["Chiara Zaffaroni","https://ilsaronno.it/2019/05/19/apnea-secondo-posto-per-la-19enne-chiara-zaffaroni/","ilSaronno"],
  ["Valentina Cafolla","https://divemagazine.com/scuba-diving-news/valentina-cafolla-smashes-under-ice-freediving-record","DIVE Magazine"],
  ["Olavi Paananen","https://www.deeperblue.com/olavi-paananen-breaks-no-fins-under-ice-world-record/","DeeperBlue"],
  ["Ming Jin","https://freediveranking.com/athlete/Ming-%28William-Joy%29-Jin"],
  ["Aleksandr Khudyshkin","https://trusf.ru/persons/hudyshkin-aleksandr-denisovich/","Tomsk Underwater Sports Federation","Athlete profile"],
  ["Simona Auteri","https://www.freedivingzone.com/recent-blog-posts/girl-with-a-pearl-earring-photos-by-varya-azovsteva","Freediving Zone"],
]
export const photoProfiles = new Map(publications.map(([name, url, publisher, category]) => [
  name, {url, publisher: publisher || 'The Freedive Ranking', category: category || (publisher ? 'Photo story' : 'Athlete profile')},
]))

// The photo license applies to the image, independently of the simulator.
const rights = {
  'CC BY 2.0': 'licenses/by/2.0/',
  'CC BY 3.0': 'licenses/by/3.0/',
  'CC BY 4.0': 'licenses/by/4.0/',
  'CC BY-SA 3.0': 'licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'licenses/by-sa/4.0/',
  CC0: 'publicdomain/zero/1.0/',
}
export const portraits = new Map()
for (const [name, id, title, author, license, left, top, span, width, publisher] of collection) {
  const pct = (n) => ((n * 100) / span).toFixed(3) + '%'
  const source = publisher || 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(title.replaceAll(' ', '_'))
  portraits.set(name, {
    file: 'athlete-' + id + '.webp',
    author,
    title,
    source,
    license,
    terms: rights[license] ? 'https://creativecommons.org/' + rights[license] : source + '#Licensing',
    frame: 'width:' + pct(width) + ';left:' + pct(-left) + ';top:' + pct(-top),
  })
}
