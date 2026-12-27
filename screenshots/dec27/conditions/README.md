# Conditions and community links

On December 27 at 06:27 UTC, the [source test](https://github.com/NikolayS/one-breath/blob/c47924f/qa/condition-sources.ts) fetched the [35 pages in this sample](checked.txt) and checked all five data feeds. The model responses included 45 weather and 34 marine readings. The three local sources for water temperature, wind and waves returned one valid reading each. These were public page and parser checks using the game's locations, freshness windows and expected browser access.

The [Scripps PierViz page](https://coollab.ucsd.edu/pierviz/) included the underwater camera and a link to the [piling diagram](https://coollab.ucsd.edu/pierdistances/). The player was not started. The feed may be down or frozen even when the page loads. Visibility in this game uses a site preset or an estimate entered by the player.

The Monterey Bay Aquarium reference returned HTTP 405 to the page checker. That does not establish a broken link in a regular browser. The Cove guide now uses the [Aquarium of the Pacific's sheephead profile](https://www.aquariumofpacific.org/onlinelearningcenter/species/california_sheephead), which responded with the male and female identification details used in the guide. The citations inside the source code can still point to additional references.

Repeat with `bun qa/condition-sources.ts` from the repository. It uses public pages and model coordinates. It does not need saved progress, a browser session or a location permission.
