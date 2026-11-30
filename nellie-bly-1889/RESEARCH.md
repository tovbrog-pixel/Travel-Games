# Seventy-Two Days: research notes and source trace

Author: Tov Binyamin Brog. These notes trace every historical figure in `src/01-data.js` and `src/02-events.js`. Anything marked **est.** is a design estimate that no source states.

## Bly's eastbound route (backbone timetable)

| Leg | Times used | Source |
| --- | --- | --- |
| Hoboken to Southampton, Augusta Victoria | Dep Nov 14, 9:40 a.m.; arr Nov 22, 2:30 a.m. | [Wikipedia: Around the World in Seventy-Two Days](https://en.wikipedia.org/wiki/Around_the_World_in_Seventy-Two_Days) itinerary |
| London to Boulogne, Amiens, Calais | Charing Cross 10:00 a.m.; Verne at Amiens; Calais mail train 1:30 a.m. Nov 23 | Wikipedia itinerary; [Bly's book, UPenn edition](https://digital.library.upenn.edu/women/bly/world/world.html) ch. III-V |
| Calais to Brindisi, Indian Mail | Arr Brindisi 1:30 a.m. Nov 25, two hours late | Wikipedia itinerary; Bly ch. V |
| Brindisi to Colombo, P&O Victoria | Dep 3:00 a.m. Nov 25; Port Said 3:30 p.m. Nov 27; Ismailia 11 a.m. and Suez 9 p.m. Nov 28; Aden 11 a.m. Dec 3; Colombo 11 a.m. Dec 8 | Wikipedia itinerary |
| Colombo to Hong Kong, P&O Oriental | Five-day wait at Colombo; Penang 7 a.m. Dec 16; Singapore 5 a.m. Dec 18; Hong Kong Dec 23 | Bly (UPenn); Wikipedia; Bly quoted by [GenealogyBank](https://blog.genealogybank.com/?p=28619) |
| Hong Kong to San Francisco, Oceanic | Dep Dec 28, 2:30 p.m.; Yokohama dep Jan 7, 10:55 a.m.; SF Jan 21, 8 a.m. | Wikipedia itinerary |
| Oakland to Chicago, Miss Nellie Bly Special | 2,577 miles in 69 hours | Wikipedia |
| Chicago to Jersey City | Arr Jan 25, 3:51 p.m.; 72 days 6 hours 11 minutes | Wikipedia; [Mental Floss](https://www.mentalfloss.com/history/nellie-blys-72-day-trip-around-world) |

**Conflict noted:** Wikipedia's table puts Chicago on Jan 23. The [Topeka State Journal of Jan 23, 1890](https://www.newspapers.com/newspage/64794274/) has the special at Hutchinson at 2:10 p.m. that day, so the game uses Chicago on the morning of Jan 24 (inference).
**Conflict noted:** Hong Kong arrival is Dec 23 (Bly via GenealogyBank) or Dec 25 (other sources). The game uses Dec 23.
**Inference:** Colombo departure about Dec 13, from the Kandy entry (Dec 8-13) and the Dec 16 Penang arrival.

## Bly's own details used in events (UPenn text of her 1890 book)

- Packing list: one hand-bag; caps and veils; slippers; toilet articles; ink-stand, pens, pencils, copy-paper; pins, needles, thread; dressing gown; tennis blazer; flask and cup; underwear, handkerchiefs, ruchings; cold cream; silk bodice. She left out an extra dress and refused a revolver.
- Money: £200 in English gold and Bank of England notes, gold in her pocket and notes in a chamois bag at her neck; some American money.
- Passport number 247; the London legation recorded her eyes as green.
- Captain Albers' card game, loser buys cigars; Homie the terrier with the butcher.
- Calais: mail train at 1:30 a.m.; tickets bought 24 hours ahead; one Pullman of 22 berths; fog and a blanket shortage.
- Brindisi: train two hours late; cable office operator asleep; she ran with a guard and caught the boat as it left.
- Victoria: over 300 passengers, poor service, rude captain; cabin dispute.
- Port Said: coaling by lantern, donkeys named for politicians, casino, sun hats and pugarees.
- Suez Canal: about five knots, and the ship stopped overnight. (The design sheet's "Suez by night" set piece assumed a night transit; Bly's text says her ship tied up. The game follows Bly. Night transit with searchlights was permitted from March 1887 per [EB 1911](https://kwx.liehendr.com/content/wikisource_en_all_maxi_2022-09/A/Page%3AEB1911_-_Volume_26.djvu/40), search result only.)
- Red Sea: men slept on deck, women below; a juggler's bangle trick exposed.
- Aden: tooth-sticks a dozen for a penny; boys diving for coins.
- Colombo: Grand Oriental Hotel; catamarans, jinrickshas, cobra charmer, Kandy; five-day delay. American money taken at a 60 percent discount; a five-rupee gown; one rupee for a basket of oysters.
- Penang: Mexican silver was the currency, American gold refused; sampan fare 30 cents against a legal 10.
- Singapore: bought a monkey.
- Hong Kong: told another woman left three days earlier; "I promised to do the trip in seventy-five days, and I will do it."
- Pacific: engineers' motto "For Nellie Bly, We'll win or die"; sailors blamed the monkey; bill of health left behind and then found; quarantine doctor examined her tongue.
- Special train: hand-car struck; bridge on jack-screws; rabbit's foot; over ten thousand at Topeka.
- Prices: first class New York to New York would cost $805 without the special; a $60 kimono.

## Rivals and other travelers (alternative routes)

- **Elizabeth Bisland**, [In Seven Stages (1891), UPenn](https://digital.library.upenn.edu/women/bisland/stages/stages.html): New York to San Francisco in 4 days 20 hours; departure held two days; Oceanic Nov 21; Yokohama Dec 8 for about 36 hours; Hong Kong Dec 15; chose the P&O Thames over the NDL Preussen, three days earlier; Singapore Dec 23; Penang Dec 25; Colombo Dec 31; Britannia Jan 1, 4 p.m.; Brindisi Jan 16; fast mail through Mont Cenis; a Cook's agent at Villeneuve said the Havre steamer would not wait (it did); missed the Dover boat at Calais.
- **Bisland**, [Wikipedia](https://en.wikipedia.org/wiki/Elizabeth_Bisland): told she missed the Ems at Southampton; Bothnia from Queenstown Jan 18; Manhattan Jan 30; 76½ days.
- **George Francis Train**, [Wikipedia](https://en.wikipedia.org/wiki/George_Francis_Train): 1890 trip from Tacoma, 67 days 12 hours 1 minute; 1892 trip 60 days. Route not given. A chartered vessel at Calais rests on one search result ([New England Historical Society](https://newenglandhistoricalsociety.com/george-francis-train-one-of-few-sane-men-mad-mad-world/)), not used as fact.
- **Charles J. Gillis**, [Around the World in Seven Months (1890), Gutenberg](https://gutenberg.org/files/43495/43495-h/43495-h.htm): Rock Island route; bridge fire near Ogden held him two days; India by rail (Calcutta, Benares, Agra, Delhi, Bombay); Jaffa, Ramleh, Jerusalem.

## Timings and fares for the alternatives (search results unless noted)

- Augusta Victoria record 6d 22h ([GG Archives](https://www.ggarchives.com/OT/ShipsVoyages/OceanPassengerTravel/1891/04-SpeedOf1890Steamships.html)).
- La Bourgogne Havre to New York 7d 15h ([Wikipedia](https://en.wikipedia.org/wiki/SS_La_Bourgogne)).
- Oceanic Yokohama to SF record 13d 14h 5m, Nov 1889 ([seamusdubhghaill.com](https://seamusdubhghaill.com/tag/occidental-oriental-steamship-company/)).
- CPR steamers Vancouver-Yokohama-Hong Kong from 1887 ([CP Ships, Wikipedia](https://en.wikipedia.com/wiki/CP_Ships)); Abyssinia Yokohama to Vancouver 13d 14h ([TrainWeb](https://www.trainweb.us/oldtimetrains/CPR/ships/first.htm)).
- CPR Pacific Express 136 hours over 2,907 miles ([okthepk.ca](https://okthepk.ca/dataCprSiding/news/2021/2021070207.htm)).
- Bombay-Calcutta through rail from 7 March 1870 ([Grace's Guide](https://www.gracesguide.co.uk/Great_Indian_Peninsula_Railway)); Verne's itinerary gives 3 days ([Verne text](https://www.ibiblio.org/ebooks/Verne/Eighty_Days.pdf)); 46 hours first class in 1903 ([IRFCA](https://irfca.org/docs/history/impressions-india-travel.html)). Game range 50-72 h (est.).
- P&O London-Gibraltar-Malta-Brindisi-Port Said sailings, 1889 ([SA Maritime Museum](https://passengers.history.sa.gov.au/node/972852)).
- British India Singapore-Penang $15 cabin; Singapore-Calcutta $67 ([HK Directory and Chronicle 1889](https://hkintexts.histsyn.com/series/histsyn-directories-chronicles-engine/items/Directory_and_Chronicle_1889?p=1225)).
- Austrian Lloyd from Hong Kong for Singapore, Penang, Colombo, Bombay, Aden, Suez ([HK newspaper advertisement](https://hkintexts.histsyn.com/page/2828018)).
- Sierra closed seven days, January 1890; special detoured via Barstow and Arizona ([Tahoetopia](https://tahoetopia.com/node/41111)).

## Money and cables (approximate)

- Fares: calibrated so Bly's route sums to about £163, against her $805 first-class total (est. per leg). P&O first class London to India £55, to China/Japan £73 10s ([TheShipsList](https://www.theshipslist.com/ships/lines/pando.shtml), period unstated).
- Exchange: $4.87 to the pound (gold parity); rupee 15 to the pound; Mexican dollar and yen 6.5 to the pound (est., approximate 1889 values).
- Cable rates per word to New York (proxies): England 1s ([Scientific American Supplement](https://chestofbooks.com/crafts/scientific-american/sup6/The-Telegraphic-Communication-Between-Great-Britain-Europe-America-The-East.html)); from England in 1899: Egypt 1s 7d, India 3s 8d, Hong Kong 5s 5d ([Hansard 1899](https://api.parliament.uk/historic-hansard/commons/1899/apr/10/telegraphic-cable-communication)). The game adds the Atlantic shilling to each Eastern rate. 1889 rates were likely higher (inference).

## Design estimates (no source)

Sailing dates for the Cunard, French Line, Austrian Lloyd, CPR and Preussen alternatives; all legs marked "est." in `src/01-data.js`; the readers' median guess of 75d 10h; event probabilities; market prices except the kimono and oysters; the monkey's price.

## Scenery (general knowledge, no source fetched)

These dates and places shape the 3D scenery only. They come from general knowledge and were not checked against a fetched source in this project.

- Port Said lighthouse on the breakwater, 1869. Pedder Street clock tower, Hong Kong, 1862. Colombo clock tower lighthouse, 1857. Eiffel Tower, completed 1889. Brooklyn Bridge, 1883. Rajabai Tower, Bombay, 1878. No railway reached Jerusalem until 1892.
- Jaffa lighthouse, 1865, and the offshore reef that kept steamers in the roads, with passengers landed by boat.
- Fort Cornwallis and its flagstaff on the Penang waterfront; Penang Hill behind George Town.
- The volcanic crater rim behind Steamer Point at Aden; Jebel Ataqa above Suez; Victoria Peak above Hong Kong; Mount Fuji visible across the bay from Yokohama; the North Shore mountains at Vancouver.
- Steamers of the period carried a white masthead light and red (port) and green (starboard) side lights.
- Design choices (no source): the regional light grading, the bazaar goods by region, the fruit sellers, the yoke and head-basket porters, and the office interiors.

### Passes 31-50 (scenery, design choices)

These passes added no game data. Period details used in the scenery, all from general knowledge with no source fetched:

- The Chinese queue, Japanese shimada hair with combs, and the bustle and chignon of 1889 Western dress.
- Horse-drawn trams in New York and London streets; wooden water tanks on New York roofs.
- Signal flags dressed from the foremast, ship's bells on the forecastle, riveted iron hull plating.
- Iron-and-glass platform canopies at major stations.
- The Brooklyn Bridge's four main cables; the arches under the Eiffel Tower's first platform; the Dome of the Rock raised on the Temple Mount platform, with tiled walls.
- Surahi water jars, bedding rolls and tiffin carriers on Indian trains; punkahs already noted.
- Bougainvillea, banana and bamboo in the hot ports; house crows and kites over India, Ceylon and the Straits.

Design choices (no source): regional sky types, shop-window goods, office staffing, saloon furnishings, and the placement of washing lines and stalls.

### Passes 51-70 (scenery, design choices)

No game data changed. Period details, all general knowledge with no source fetched:

- Red cast-iron pillar boxes in British streets; fire hydrants and hitching posts in American streets; advertising columns in Paris and other French towns.
- Fanlights over street doors; geranium window boxes; cornices with brackets.
- Carriage lamps on hansom cabs and broughams; paper lanterns on rickshaws.
- Funnel hoops and steam whistles on steamers; lifeboats under canvas covers in davits.
- A ship's wake spreads at about 19.5 degrees either side of its track (the Kelvin wake angle).
- Pullman sleeping cars made up at night with curtained berths.
- Camel caravans along the Suez Canal banks; canal signal stations with masts.
- Winter snow in New York, Chicago and Montreal.

Design choices (no source): how often New York and Chicago get snow on a winter visit (half of six-hour windows), the timing of the made-up berths (9 p.m. to 6 a.m.), lit-window interiors, shop light spill, sun shafts, and the night-sky effects.

## Ship hulls (separate profiles, fetched sources)

Each ship class has its own hull in `PROFILES` (src/05-world3d.js). Port lengths are about 0.8 of the real length so every ship fits the quay; the deck scene keeps one walkable length for all ships.

| Profile | Ships | Built from | Source |
| --- | --- | --- | --- |
| augusta | Augusta Victoria (HAPAG, 1889) | 140.5 x 16.9 m, straight stem, 3 funnels, 3 masts | [gottschfamily.net](https://gottschfamily.net/steamer.html); [GG Archives](https://www.ggarchives.com/OceanTravel/ImmigrantShips/AugusteVictoria.html) |
| jubilee | Victoria (1887), Britannia (1887), P&O Jubilee class | 465 ft x 52 ft; steel screw four-mast barque; Britannia photographed with three yards on fore and main | [SA Maritime Museum](https://passengers.history.sa.gov.au/node/921673); [Wikipedia, SS Britannia (1887)](https://www.wikipedia.org/wiki/SS_Britannia_(1887)); [RMG negative](https://www.rmg.co.uk/collections/objects/rmgc-object-941311) |
| oriental | Oriental (P&O, 1889) | 410.5 x 48 ft, three-mast steamer | [SA Maritime Museum](https://passengers.history.sa.gov.au/node/933193) |
| oceanic | Oceanic (White Star, chartered to O&O) | 420 x 41 ft, one short funnel, four masts carrying sail; buff funnel with black top | [Wikipedia, SS Oceanic (1870)](https://en.wikipedia.org/wiki/SS_Oceanic_(1870)); [theyard.info](https://www.theyard.info/ships/ships.asp?entryid=73); [Wikipedia, White Star Line](https://Www.wikipedia.org/wiki/White_Star_Line) |
| abyssinia | Abyssinia and the Canadian Pacific Pacific steamers | 363 x 42 ft, one funnel, three masts, barque-rigged (Parthia trio) | [Ocean Liners Magazine](https://oceanlinersmagazine.com/2020/12/18/abyssinia-rescue/); [Wikipedia, SS Parthia](https://EN.wikipedia.com/wiki/SS_Parthia_(1870)) |
| bothnia | Bothnia (Cunard, 1874) | 422 x 42 ft, barque-rigged on three masts | [Wikipedia, SS Bothnia](https://Www.wikipedia.org/wiki/SS_Bothnia) |
| ems | Ems (NDL, 1884) | 430 x 47 ft, four masts, two funnels; sister Eider had yards on the foremast | [GG Archives](https://www.ggarchives.com/OT/Ships/Ems.html); [GG Archives, Eider](https://www.ggarchives.com/OceanTravel/ImmigrantShips/Eider.html) |
| preussen | Preussen (NDL steamer, 1886) | 388.4 x 45 ft, steel screw steam brig | [SA Maritime Museum](https://passengers.history.sa.gov.au/node/934271) |
| bourgogne | La Bourgogne and the French Line steamer | 495 x 52 ft, four masts, two small funnels | [GG Archives](https://www.ggarchives.com/OceanTravel/ImmigrantShips/LaBourgogne.html); [shippingtandy.com](https://shippingtandy.com/?p=19100) |

Estimates and inferences (no source fetched): funnel counts for the Jubilee class (2), Oriental (1), Bothnia (1) and Preussen (1); the yard counts on Augusta Victoria, Oriental, Oceanic and Ems beyond what the sources state; clipper bows on the Jubilee class, Oceanic, Abyssinia and Bothnia (Oceanic's "knife-like prow" is the only sourced bow); the Cunard express steamer drawn as Etruria with two funnels and three masts (general knowledge); and the Thames, P&O mail, Bombay and China steamers, British India and Austrian Lloyd steamers, and coasters, all drawn as generic types.

### Passes 71-100 (scenery, design choices)

No game data changed. General knowledge, no source fetched: coaling by basket from lighters at Port Said, Aden, Colombo and Singapore; boys diving for coins thrown from ships at Aden and Port Said; deck quoits and shuffleboard on liners; dolphins and flying fish in warm seas; tea chests and casks on the quays; telegraph wires along streets; lamplighters at dusk; London police helmets; Sikh police in Hong Kong and the Straits; newsboys in Western cities; minarets, church spires, the dagoba, Chinese temple halls, pagodas and torii as skyline types; station name boards and enamel signs. The chart's night shading uses a standard approximation of the sun's declination and hour angle.

Design choices (no source): the painted advertisement wording, the shop signboard texts, the wall map's simplified coastlines, the exact placement and number of crowds, police, newsboys and vehicles, and all light, haze, fog and rainbow effects.
## Cairo, Giza and Alexandria (passes 101-102)

Main source: Karl Baedeker, *Egypt, Part First: Lower Egypt*, 2nd ed. (Leipsic, 1885), read at the [Internet Archive](https://archive.org/stream/egypthand00karl/egypthand00karl_djvu.txt). Some figures in that scan are garbled by OCR; those are marked below.

| Item in the game | Figure used | Source |
| --- | --- | --- |
| Port Said to Cairo | No railway: the Port Said-Ismailia line was endorsed in 1891 and opened in the early 1890s. Small canal steamers ran every evening, about 5 p.m. to midnight, 24½ fr. | [Port Said Railway, Wikipedia](https://en.wikipedia.org/wiki/Port_Said_Railway); [Cambridge core article](https://www.cambridge.org/core/product/9093426DFAE186278FCB63FFFB7A620E/core-reader); Baedeker R. 7 |
| Ismailia to Cairo | 4½ h; 73 pias. 20 first class | Baedeker R. 5 |
| Cairo to Suez | One through train daily, 11.30 a.m.; Zagazig 1.30 p.m., half-hour halt; Suez 6.30 p.m.; first-class fare garbled, read as 111 pias. 30 from the 2nd-class 74 pias. 20 (inference) | Baedeker R. 5 |
| Suez to Cairo | 9.15 a.m., Ismailia 11.33, Zagazig 1.46 p.m., Cairo 4.15 p.m. (another passage gives 8.15 a.m.; the game uses 9.15) | Baedeker R. 5 |
| Old desert line | Direct Cairo-Suez railway abandoned (water shortage, drifting sand); trains run round by Zagazig and Ismailia; Zagazig-Suez via Nefisheh completed 1868 | Baedeker R. 5; [Grace's Guide](https://www.gracesguide.co.uk/Egyptian_State_Railways) |
| Alexandria to Cairo | 128 miles; express 6 p.m., about 4½ h, 117 pias. first class; ordinary trains 8 a.m., 10 a.m., 2.45 p.m., 10.30 p.m., 5½-6 h, 97 pias. | Baedeker R. 2 |
| Brindisi to Alexandria | Mail steamers leave Brindisi every Monday, 4 a.m.; first class £12. Year of the directory not stated. | [Hong Kong Directory, Mediterranean Lines](https://hkintexts.histsyn.com/page/991185) |
| Cairo to Giza | Carriage 20-25 fr. for the day; Kasr en-Nil iron bridge, a second bridge, the lebbek-shaded road; whole excursion about 5 h with at least 2 h at the Pyramids | Baedeker R. 4 |
| Mena House | Khedive's lodge of 1869; opened as an hotel in 1886; Pyramids road built for the Empress Eugenie's visit in 1869, with trees along it | [Wikipedia](https://www.wikipedia.com/wiki/Mena_House); [egy.com](https://egy.com/giza/97-04-03.php); [famoushotels.org](https://famoushotels.org/hotels/106) |
| Final ascent of the road | 26 ft wide, walls 6½ ft high, reaching the plateau 130 yds from the NW corner of the Great Pyramid | Baedeker R. 4 |
| Bedouin guides | Crowd the carriages; pay nobody until the end; extra gratuity garbled | Baedeker R. 4 |
| Ascent of the Great Pyramid | Two Bedouins at the hands, a third pushing; blocks mostly over 3 ft high; 10-15 min, nearly double in heat; dealers in sham antiquities at the top | Baedeker R. 4 |
| Great Pyramid | Side now 750 ft, height now 451 ft (originally about 482 ft), sides at 51° 50'; entrance about 48 ft up the north face; Great Hall 28 ft high and about 155 ft long; granite King's Chamber with an empty, mutilated sarcophagus | Baedeker R. 4 |
| Sphinx | Face about 13 ft 8 in across; sand usually hid all but the head, neck and part of the back; dug out by Maspero in 1886; granite tablet of Thutmose IV between the paws | Baedeker R. 4; [Papers Past, 1886](https://paperspast.natlib.govt.nz/newspapers/NZH18860522.2.45.8); [Griffith Institute photograph, probably 1886](https://portal.sds.ox.ac.uk/articles/figure/Gr_Inst_296A/22551166); [Egypt Through the Stereoscope](https://www.wisdomlib.org/egypt/book/egypt-through-the-stereoscope/d/doc6531.html) |
| Granite Temple | Found by Mariette in 1853; granite and alabaster; hall about 79 ft by 23 ft with six monolithic granite pillars; Chephren statues from its well now at Bulak | Baedeker R. 4 |
| Cairo hotels | New Hotel and Shepheard's, both in the Ezbekiyeh, 12-16s. a day | Baedeker R. 3 |
| Donkeys | 1 fr. an hour; 2½ fr. a forenoon; say "Antikat" for the museum; shouts of "riglak" and "shemalak" | Baedeker R. 3 |
| Khan el-Khalili prices | Light keffiyeh 12-14 fr.; copper ink-bottle (dawayeh) 4-10 fr. (Suk en-Nahhasin); fez 2-15 fr. (Muski); attar of roses sold by weight, price est. | Baedeker R. 3 |
| Citadel | Begun 1166 by Salaheddin with stone said to come from the small pyramids; Alabaster Mosque partly completed 1857 under Sa'id; clock tower from Louis Philippe; view to the Pyramids from the parapet | Baedeker R. 3 |
| Sultan Hasan | Begun 1356, finished in three years; south minaret about 280 ft; gateway about 66 ft; straw shoes, 1 piastre | Baedeker R. 3 |
| Mosque visits | Permission through the consulate; the kawwas expects about 5 fr.; Fridays unsuitable | Baedeker R. 3 |
| Bulak Museum | Free; closed Fridays; winter hours 8-12 and 1-4 | Baedeker R. 3 |
| Fare conversion | About 97.5 tariff piastres to the pound, from a Napoleon at 154 current piastres (current piastres are half tariff piastres) | Baedeker R. 3 (inference) |

**Design estimates (no source):** the evening hour of the Port Said steamer toward Ismailia (Baedeker gives the opposite direction); the Cairo departure hours toward Alexandria; the Brindisi-Alexandria passage time; the fares for joining the P&O at Port Said or Suez, and the rule that a through ticket lapses when you leave the ship; the weekly P&O joining times, set to match the *Victoria*; the bakshish amounts at Giza; the scarab and attar prices; the chance of fainting inside the pyramid.

**Gameplay consequence (inference from the timetables):** Bly's *Victoria* reached Port Said at 3.30 p.m. on Nov 27 and left Suez about 9 p.m. on Nov 28. A player who leaves the ship for Cairo reaches Cairo on the afternoon of Nov 28 and can reach Suez no earlier than 6.30 p.m. on Nov 29, so the Cairo trip costs about a week while the next P&O mail comes through.

**Fix in the same pass:** a player who returned to Port Said from Jaffa had no eastbound sailing on the board. The weekly P&O joining legs at Port Said and Suez now cover that case too.

### Scenery (general knowledge, no source fetched)

- Plateau layout from modern coordinates: Khafre about 330 m west and 345 m south of Khufu, Menkaure about 570 m west and 740 m south, the Sphinx about 330 m east and 430 m south; the three small pyramids east of Khufu; rows of mastaba tombs west and east; the causeway from Khafre toward the Sphinx.
- Khafre: base about 215 m, height about 136 m, slope about 53°, with its casing still on the top part. Menkaure: base about 103 m, height about 61 m, with granite casing on its lowest courses.
- Sphinx: about 73 m long and 20 m high; weathered horizontal beds on the body; the nose broken away; the nemes headcloth, ears, the tail curled on the right haunch; paws cased in later masonry; Sphinx sitting in a quarried hollow.
- The forced passage below and west of the entrance of the Great Pyramid; the gable of great slabs over the entrance.
- Photographers at the Pyramids (J. P. Sebah photographed the 1886 clearance, per the Griffith Institute record above); black kites over the plateau; the Nile valley fields, palm groves and mud villages at the desert edge.
- Cairo: mashrabiya bays on the houses; the Citadel on its spur of the Mokattam; the Alabaster Mosque's lead domes and two slender Ottoman minarets. Alexandria: Pompey's Pillar on its hill; the fort on the Pharos point.

Design choices (no source): walking on the plateau runs 2.4 times faster to keep the distances playable; Mena House sits about 650 m north-west of the Great Pyramid; Cairo on the Giza horizon is drawn larger than its true size so it reads from the summit.

## Life aboard: noon card, ports of call, place events

Source text: Nellie Bly, *Around the World in Seventy-Two Days* (1890), UPenn Digital Library edition, https://digital.library.upenn.edu/women/bly/world/world.html (fetched).

| Feature | What the game uses | Source |
| --- | --- | --- |
| Noon card | Bly checked the ship's posted run every day on the Pacific | Bly, ch. XVI |
| Event `deckchair` | No deck stewards; passengers fought for chairs under the awnings | Bly, ch. VI |
| Event `seconddinner` | Brindisi passengers dined second, after the London passengers; a seating row | Bly, ch. VI |
| Event `searchlight` | Electric light at the bow, swung bank to bank at night in the canal | Bly, ch. VII |
| Stop `ismailia` | The ship anchored at Ismailia for passengers; the Khedive's palace in a green forest | Bly, ch. VII |
| Event `concert` | Cricket on deck; concerts on the second-class deck | Bly, ch. VII-X |
| Event `malaccafog` | Damp, foggy weather in the Straits of Malacca | Bly, ch. X |
| Event `floodedcabin` | Flooded cabin in the monsoon; a passenger broke his nose | Bly, ch. XI |
| Events `newyear`, `monkeybite` | New Year's Eve games, punch, champagne and oysters; the monkey bit the stewardess | Bly, ch. XIV |
| Event `walter` | The steward Walter's bottle trick, hidden egg and mustard mishap | Bly, ch. XVI |
| Stop `merced`; events `dodgecity`, `kansascity`, `joliet`; stop `logansport` | Band and the newsboy's tray at Merced; resolutions from the mayor of Dodge City; the stop outside Kansas City limits to save half an hour; the Chicago Press Club at Joliet and breakfast at Kinsley's; dinner watched through the windows at Logansport | Bly, ch. XVII |

General knowledge, no source fetched: Gibraltar and Malta as P&O calls on the London-Brindisi mail route and the homeward run; Ogden as the Central Pacific/Union Pacific junction; Winnipeg as a Canadian Pacific division point; the Great Siege galleries at Gibraltar (1782-83); St John's church of the Knights and the Upper Barrakka in Valletta; the shapes of the Rock and the Valletta bastions in 3D (the Valletta dome is a generic church dome, an inference).

Design estimates (no source): every stop's position along the leg and its hours in port; the miles on the noon card (great-circle distance times a route factor of 1.08 at sea and 1.3 by rail, spread over the game's running time for the leg); event positions on the special by rail distance; the fog delay; the boat fare, odds and 40-hour delay for a missed ship; the time costs of shore sights; the passenger-story titles; the strength and readership effects of every choice. The ship lies at the quay in Gibraltar and Malta for play; in 1889 most calls there were made at anchor, with launches and boats ashore (inference).
