# Seventy-Two Days: Nellie Bly, 1889

A game by Tov Binyamin Brog. Race around the world in 1889 on the sailing boards, fares and delays of the period.

## Play

Open `dist/seventy-two-days.html` in Chrome. It loads three.js and fonts from public CDNs, so it needs a network connection.

- **Sailing board:** every departure from your port, with fare, travel-time range, risks and source.
- **Ports:** walkable in 3D. WASD or arrows to walk, mouse to look (click to lock, Esc to free), Shift to hurry, E at a red marker.
- **At sea and on the line:** walk the deck or sit in the compartment; Space or "Steam ahead" skips to the next event or arrival.
- **Telegraph office and booking hall:** walk in from the street; E at the counter to file a cable or see the sailings, E at the door to go back out.
- **M** switches between the chart and the 3D view. The game saves itself in the browser.
- **Noon card:** on any leg of a day or more, the clock stops at local noon with the day's run and a choice of how to spend the day (write, rest, mix with passengers; deck games at sea; dictation on the special). Tick the box to make it a routine; the travel bar shows it, and a click cancels it.
- **Ports of call:** the P&O mail steamer calls at Gibraltar and Malta. Go ashore and walk the town, but the ship sails at the posted hour; miss her and you pay for a boat or lose two days. Short halts (Ismailia, Ogden, Winnipeg, Merced, Logansport) play as a single choice.
- **G** switches graphics between High and Low (Low halves the crowds and the shadow detail).
- **Egypt:** leave the ship at Port Said, or take the Alexandria steamer from Brindisi, to reach Cairo by train. A carriage takes you to Giza, where you can climb the Great Pyramid, go inside, and walk the rim of the Sphinx's hollow. The P&O can be rejoined at Port Said or Suez.

## Modes

| Mode | Direction | Goal |
| --- | --- | --- |
| Mail Route | East | Bly's route, alternatives priced, reliable information |
| Globe Circler | East | Set your own pledge; rumors and agents can be wrong |
| Bisland Westbound | West | Elizabeth Bisland's campaign; beat Bly's 72 days |
| Grand Tour | East | No deadline; side trips including Jaffa and Jerusalem, Cairo and the Pyramids |

## Build

Source lives in `src/` (data, events, state, chart, 3D world, game flow). `python3 build.py` concatenates it into `template.html` and writes `dist/seventy-two-days.html`.

## Sources

See [RESEARCH.md](RESEARCH.md) for the source trace behind every timetable, fare and event, and for what is a design estimate.
