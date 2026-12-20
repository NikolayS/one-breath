// Static editorial photographs. The final four numbers select the visible
// square in the source image (left, top, side, reference width). The files
// retain the surrounding scene. All photographer and license links travel
// with the image, including in the standalone guide.
const collection = [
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

// The photo license applies to the image, independently of the simulator.
const rights = {
  'CC BY 2.0': 'licenses/by/2.0/',
  'CC BY 3.0': 'licenses/by/3.0/',
  'CC BY-SA 3.0': 'licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'licenses/by-sa/4.0/',
  CC0: 'publicdomain/zero/1.0/',
}
export const portraits = new Map()
for (const [name, id, title, author, license, left, top, span, width] of collection) {
  const pct = (n) => ((n * 100) / span).toFixed(3) + '%'
  const source = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(title.replaceAll(' ', '_'))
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
