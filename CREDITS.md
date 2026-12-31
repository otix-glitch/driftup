# Asset credits

## Car
"Car Concept" by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0
(https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept).
Changed: simplified, textures and logo parts removed, recoloured, wheels rebuilt; wings, splitters, exhausts and racing graphics added for this game. A realistic hand-made model, not a scan.

## Surfaces
- ambientCG (https://ambientcg.com), CC0, all listed there as made by photogrammetry: Asphalt031 (road), Ground037 (turf),
  Ground054 (beach), Ground080 (its ripples shape the water), Ground090 (desert), Snow006, Rock051, Rock022, Rock024,
  Concrete047A, Planks021, DiamondPlate009, CorrugatedSteel009. Some were recoloured. Their height maps drive the parallax.
- Poly Haven (https://polyhaven.com), CC0: clay_roof_tiles_02, and cracked_concrete, combined with Asphalt031 to make the worn road.

## Skies
Poly Haven photographs, CC0: kloofendal_48d_partly_cloudy_puresky, kloppenheim_06_puresky, table_mountain_1_puresky.

## Models (Poly Haven, CC0)
- Credited as scanned: island_tree_01, island_tree_02 (Rob Tuytel, Rico Cilliers)
- Credited as photography plus modelling: quiver_tree_01, quiver_tree_02, fir_sapling_medium, namaqualand_boulder_02,
  namaqualand_boulder_03, namaqualand_cliff_02
- Method not stated: boulder_01, namaqualand_boulder_04, rock_moss_set_01, concrete_road_barrier_02, Barrel_01, barrel_03, wooden_crate_02, small_lpg_tank (nitro
  bottle, recoloured), old_tyre, modular_fort_01, modular_urban_apartments_facade, modular_factory_facade, dutch_ship_medium
Leaf positions and thickness for the light shining through trees were measured from the same models.
All were simplified; trees, ships and building fronts were rendered to images.

## Hills
Measured elevation from Terrain Tiles on AWS (https://registry.opendata.aws/terrain-tiles/): the coast at Monaco, Monument
Valley and the Dolomites, scaled down and flattened near the road. Sources include USGS 3DEP and SRTM, and EU-DEM, produced
using Copernicus data and information funded by the European Union.

## Not scanned
The water, the car, ramp and grandstand shapes (their surfaces are scanned), painted road markings and signs.

## Code
three.js r128 and GLTFLoader.js, MIT.
- Poly Haven (https://polyhaven.com), CC0, skies for the second set of tracks: belfast_sunset_puresky, qwantani_dusk_2_puresky, evening_road_01_puresky.
- Poly Haven (https://polyhaven.com), CC0, the golden hour sky, colour graded: wasteland_clouds_puresky.
- Vehicle bodies (vehicles.js): modelled for this game after photographs on Wikimedia Commons, used only for reference. Maker names are trademarks of their owners; no affiliation. Car Concept is now used for the wheels only.
- Vehicle surfaces: ambientCG (https://ambientcg.com), CC0: Leather037, Fabric086 (photographed), Fabric004 (carbon weave, procedural). Poly Haven, CC0: rubberized_track, metal_plate, dirty_concrete.
- Driver figure: MakeHuman base mesh, targets and rig (https://github.com/makehumancommunity/makehuman), CC0; posed, simplified and dressed for this game.
- Maker emblems in the garage and on the cars are our own simplified drawings of trademarks that belong to their owners.

## Sound
- Music: MintoDog (OpenGameArt), CC0: Racing Game Menu, Racing Game Result, Racing Game Finish & Jingle, Cool Highway, Sky Blue Street, Hot Roadway, Darkness Road, Blossom Mountain, Neon Sign Circuit (normal and climax versions). Loudness evened out.
- Oculus Audio Pack by Meta (https://github.com/facebookincubator/Meta-open-sound), CC BY 4.0: car engine slow and high loops, metal hit 04, sci-fi confirm, level up 01. Trimmed, levelled and looped.
- Drift and skid sounds: made for this game. Kenney (kenney.nl), CC0: interface, impact and sci-fi sounds. Wyzowl SFX Kit, CC0: whooshes and coins.
- OpenGameArt, CC0: qubodup (crash), Tim Rockk (announcer), GGBotNet (car door), and the authors of "rocket engine", "car engine start 01", "50 CC0 sci-fi SFX" and "75 CC0 breaking, falling, hit SFX".

## Cars, logos and loading pictures
- 87 more vehicles are built by factory.js from our own measurements and drawings. They are not scans or makers' models. Their badges are plain monograms.
- The OTIX Games and Drift Up lettering (Barlow Condensed, OFL) and the loading pictures were made for this game; the pictures are taken inside it.

## Music (changed: shortened and looped)
- "Lagos Hustle", "One Night In Africa", "Bright Tenement Skyline", "Coral Flyby", "Long Way To Kunming", "Hardcore Orchestral Dubstep" by John Bartmann, CC0.
- "Birds" and "Shimmer" by HoliznaCC0, CC0.
- "Kasi Rapiano" (ft. Mshizil SA), "Madido" (with Mizzer ZA, ft. Dlaka Dlaka), "Henny" (ft. Dj Gizo) and "Delela" (with Mizzer ZA & Kutlwano, ft. Lady Lee) by Tiga Maine, CC BY 4.0. Marked explicit by the artist; off unless a player turns them on.
- All from the Free Music Archive (https://freemusicarchive.org).

## Sound effects (Freesound, all CC0)
585215, 339703, 724078, 71740, 413312, 104026, 592388, 237375, 440773, 244238, 770201, 770202, 770203, 171255, 736852, 427803, 512389, 770200, 878619, 258195, 212601, 186950, 187767, 521377, 189327, 397434: see https://freesound.org/s/NUMBER/

## Badges and places
- Badge shapes: simple-icons (CC0). The marks belong to the car makers.
- Landmarks are our own models wearing the scanned surfaces above and the photographs below.

## Landmark photographs (Wikimedia Commons)
Cropped, straightened, recoloured or cut out, and used as textures. Each ph-*.webp and fig-*.json file keeps the licence of its photograph.
- ph-bigben: "Clock Tower - Palace of Westminster, London - May 2007" by Diliff, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Clock_Tower_-_Palace_of_Westminster,_London_-_May_2007.jpg
- ph-empire: "Empire State Building (aerial view)" by Sam Valadi, CC BY 2.0, https://commons.wikimedia.org/wiki/File:Empire_State_Building_(aerial_view).jpg
- ph-colo: "Colosseo 2020" by FeaturedPics, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Colosseo_2020.jpg
- ph-pyr: "Kheops-Pyramid" by Nina at the Norwegian bokmål language Wikipedia, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Kheops-Pyramid.jpg
- ph-brook: "Brooklyn Bridge Manhattan" by Suiseiseki, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Brooklyn_Bridge_Manhattan.jpg
- ph-arcpier, arctop: "Arc de Triomphe, Paris 21 October 2010" by Jiuguang Wang, CC BY-SA 2.0, https://commons.wikimedia.org/wiki/File:Arc_de_Triomphe,_Paris_21_October_2010.jpg
- ph-tbridge: "Tower Bridge London Feb 2006" by Diliff, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Tower_Bridge_London_Feb_2006.jpg
- ph-liberty: "Statue of Liberty 7" by Elcobbola, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Statue_of_Liberty_7.jpg
- ph-christ: "Christ the Redeemer - Cristo Redentor" by Arne Müseler / www.arne-mueseler.com, CC BY-SA 3.0 DE, https://commons.wikimedia.org/wiki/File:Christ_the_Redeemer_-_Cristo_Redentor.jpg

## Real car models (Sketchfab)
Slimmed down and fitted to the game's wheels; body colour changed in game.
- Toyota Camry 2020, by ItsDiyor, CC Attribution: https://sketchfab.com/3d-models/236a5a6e2fa6420fbdf641f4800cd544
- 2020 Renault Clio, by tonielpro520, CC Attribution: https://sketchfab.com/3d-models/4c528fefa4154004bbc6305faf71836c
- 2020 Hyundai Grand i10 NIOS, by tonielpro520, CC Attribution: https://sketchfab.com/3d-models/1635e9b0f7254e1d8688f4316498bfad
- 2023 Volkswagen Polo GTI, by tonielpro520, CC Attribution: https://sketchfab.com/3d-models/42af1df85fea476e8f74ee2930fcfa29
- 2023 Toyota GR Corolla, by srineshchethiya, CC Attribution: https://sketchfab.com/3d-models/204283fa663d4ccea7f3bdfd1ba6680e
