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
