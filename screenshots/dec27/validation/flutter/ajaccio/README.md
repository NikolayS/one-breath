# Bifins observations from Ajaccio, September 2024

The [AIDA depth world championship results](https://www.sportalsub.net/en/aida-ajaccio-2024/) link to a [copy of the event rankings](https://www.sportalsub.net/en/wp-content/uploads/2024/09/RESULTS-AIDA-AJACCIO-2024.pdf#page=18). Men's CWTB rankings appear on pages 18 and 19, women's on pages 21 and 22. All 22 selected competitors have an announced depth, credited depth and point score that agree. The ranking sheets do not show individual cards, elapsed times or intermediate depths.

The clocks and readings come from the public silent timeline previews of the [men's competition](https://www.youtube.com/watch?v=-oJVZusgLco), the [women's competition](https://www.youtube.com/watch?v=yjxO0_LueH0) and [Jacek Bak's standalone clip](https://www.youtube.com/watch?v=jn7RRBfFIFs). The standalone clip shows the same event graphics and counts once. Previews are 320 × 180 pixels, nominally ten seconds apart in the long broadcasts and two seconds apart for Bak. No media is included here.

## Scope

The files contain 11 women and 11 men at 48 to 105 m. None of these names appears in the original bifins field, the first validation set or the separate Roatán set. The game has no matching Ajaccio site, so the files leave that choice open. Any simulated proxy site needs to be identified separately.

- [ajaccio.json](ajaccio.json) gives each athlete, credited depth in metres, elapsed turn window, estimated total in seconds and pairs of elapsed seconds and displayed metres. The outcome marks a completed depth in the results.
- [ajaccio-dives.csv](ajaccio-dives.csv) includes the finish bracket, ranking page, nominal video coordinate of elapsed zero and a link to the start of each turn window.
- [ajaccio-points.csv](ajaccio-points.csv) gives 239 readings with source links. Each diver contributes one to three early descent readings at 30 m or shallower, 48 such observations in total. The first visible values are 11–20 m. Other marks cover the middle of the descent and the return.

## Reading the observations

The lower-left numeric depth above the name is the current displayed depth. The adjacent clock progresses in elapsed seconds. The small depth beside the clock sometimes reports the announced or achieved distance. To locate a reading, add elapsed seconds to the dive's nominal video offset. Use the per-point links directly and check a frame to either side when seeking.

A dive's clock offset was read over multiple frames and compared with repeated digit patterns in the same graphics. Depth transcriptions were checked against repeated examples of the same digits, including direct comparisons of pixel brightness in the tiny graphics. The end of each dive has an estimated stopped or final clock reading and a separate window between an underwater and a surface preview. The turn window runs from visible descent to reversal or ascent. Where a sample catches a turn in progress, the window can include an adjacent frame on each side.

These secondary measurements have several limitations.

- Digits are only a few pixels tall. Seconds and metres are approximate. Similar digits can differ by one or more units. Small offsets are especially uncertain for Klovar, Pasanen and Regis. Treat the windows as visual estimates and check sensitivity to differences of a second or two.
- Camera cuts, tracking delay, the unknown point being tracked and reaction time in starting or stopping a clock can add systematic error. A [100 m dive by Jihoon Jang](https://www.youtube.com/watch?v=-oJVZusgLco&t=6540s) briefly displays about 102 m. The turn interval follows the direction change, independently of a numerical maximum.
- Starts and the first few metres cannot be timed precisely from these sources. Some feeds have a missing or frozen timer. The [clock on Maria Bobela Klovar's dive](https://www.youtube.com/watch?v=yjxO0_LueH0&t=6750s) remains at zero across the displayed descent. This case and other unclear or incomplete dives are excluded.
- This is a selection of readable performances. Dives share a broadcast and measurement method. Repeated marks within a dive share timing error. Aggregate comparisons per athlete, with separate summaries for each event. Equipment and local water conditions are unknown.
