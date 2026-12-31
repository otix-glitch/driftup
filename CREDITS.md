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
- "Volkswagen Golf GTI 2021" by ItsDiyor, https://sketchfab.com/3d-models/82a55610817646539ce699a6aaa5dda0 (CC Attribution)
- "Jeep Wrangler Sport S 1941 (2025)" by geyges, https://sketchfab.com/3d-models/5c9ab31f88f54c06a57a54e1ff8ba90d (Free Standard)
- "Mclaren W1" by DRIVER-FIRE, https://sketchfab.com/3d-models/9b26fb01593e46eba8182e0a763722fa (CC Attribution)

Each model was simplified for the game; windows were made black and the paint follows the player's colour.

- "2003 Volvo S60 R" by tonielpro520, https://sketchfab.com/3d-models/79fc4c851bb64c18a5adc92e9330b626 (CC Attribution)
- "2006 Lotus Elise 111R" by ActsOfDoge, https://sketchfab.com/3d-models/2ff13dac9250435faa58e78251c585f7 (Free Standard)
- "2006 Volkswagen New Beetle" by tonielpro520, https://sketchfab.com/3d-models/a23fa370d29048ebb1e46a74441b34ee (CC Attribution)
- "2010 Lexus LFA" by DisneyCars, https://sketchfab.com/3d-models/05900382647c42d19ab925f23eabca62 (CC Attribution)
- "2012 Kia Picanto" by tonielpro520, https://sketchfab.com/3d-models/9786de51f22741f38e7bdc5a0e19bc25 (CC Attribution)
- "2016 Ford Focus RS" by adrianaflak09, https://sketchfab.com/3d-models/0216bf91e4184083b5af0f74ee9226d7 (CC Attribution)
- "2016 Mazda MX-5 Miata" by Galaxy Car Showroom, https://sketchfab.com/3d-models/922ff6fec90340ed8cf5aabe38dd1ad2 (CC Attribution)
- "2017 Ferrari LaFerrari Aperta" by Ddiaz Design, https://sketchfab.com/3d-models/4a129721f8174c27ba0083f892913a51 (CC Attribution)
- "2017 Ford GT" by DisneyCars, https://sketchfab.com/3d-models/300aedef620645c9b7213949041e807f (CC Attribution)
- "2017 Infiniti Q60 Custom" by DisneyCars, https://sketchfab.com/3d-models/13e48a0b2458409e978fd9b90fa08374 (CC Attribution)
- "2018 Audi RS 3 Sportback" by Galaxy Car Showroom, https://sketchfab.com/3d-models/77d3dcacacb7413e9685a27f77f651f8 (CC Attribution)
- "2018 Ford F-150 Raptor" by Galaxy Car Showroom, https://sketchfab.com/3d-models/096aa1ba46984eeeb196b75f4d213a0a (CC Attribution)
- "2018 Hyundai I30 N" by 007, https://sketchfab.com/3d-models/7fd413458d954ad4b23094bccf6bbd6e (CC Attribution)
- "2018 Kia Stinger" by ActsOfDoge, https://sketchfab.com/3d-models/bd8fe7b7fcd343d5be21aac8c06826a4 (Free Standard)
- "2020 Ferrari Roma" by Ddiaz Design, https://sketchfab.com/3d-models/cbc0c13c0fb54fc8bbfa79a9ff99e3aa (CC Attribution)
- "2020 Ford Shelby GT500" by Galaxy Car Showroom, https://sketchfab.com/3d-models/33045de53b084a8cb215d85c10beea56 (CC Attribution)
- "2020 Hyundai Grand i10 NIOS" by tonielpro520, https://sketchfab.com/3d-models/1635e9b0f7254e1d8688f4316498bfad (CC Attribution)
- "2020 Koenigsegg Jesko" by Ddiaz Design, https://sketchfab.com/3d-models/c657f51fb0db43e38fea172dfa385287 (CC Attribution)
- "2020 NASCAR Chevrolet Camaro Zl1 1LE" by Ddiaz Design, https://sketchfab.com/3d-models/e6093134e27a4c808976d74c6ce18344 (CC Attribution)
- "2020 Renault Clio" by tonielpro520, https://sketchfab.com/3d-models/4c528fefa4154004bbc6305faf71836c (CC Attribution)
- "2020 | Rimac Nevera" by kevin, https://sketchfab.com/3d-models/dce6df46393244f2a8408df7ec15dad6 (CC Attribution)
- "2020_dodge_challenger_srt_super_stock" by 007, https://sketchfab.com/3d-models/f8c1bdc6b1c14743b59b9c229efecbbb (CC Attribution)
- "2021 Land Rover Defender 110" by David_Holiday, https://sketchfab.com/3d-models/26f042fcf1594890a529bfb41f0fae0d (CC Attribution)
- "2022 | Mercedes-AMG Project ONE" by kevin, https://sketchfab.com/3d-models/f43c294909a84c7a9f3981111a5aa506 (CC Attribution)
- "2023 Bugatti Chiron Profilee" by DisneyCars, https://sketchfab.com/3d-models/6da5092ee455446cb050e4c6b4a3ac05 (CC Attribution)
- "2023 Lexus RC F Performance Package" by adrianaflak09, https://sketchfab.com/3d-models/1e3a80ea410343cc8bdb836b15bfcb6f (CC Attribution)
- "2023 McLaren Artura" by Ddiaz Design, https://sketchfab.com/3d-models/d393abd807f04d62b96b1bd82119b5d4 (CC Attribution)
- "2023 Nissan GT-R R35 Nismo" by Galaxy Car Showroom, https://sketchfab.com/3d-models/5d0613a865884231b538eecd1d262abe (CC Attribution)
- "2023 Nissan Z (RZ34)" by supercarmodels, https://sketchfab.com/3d-models/17668144004c4e7d96bcee3e418d1b66 (CC Attribution)
- "2023 Porsche 911 GT3 RS (992)" by supercarmodels, https://sketchfab.com/3d-models/bbb0f6181a52416bb776713cfd4987dd (CC Attribution)
- "2023 Suzuki Jimny Sierra" by tonielpro520, https://sketchfab.com/3d-models/8b7c4d136f6742e180faf654d874f14a (CC Attribution)
- "2023 Tesla Model S Plaid" by twr422, https://sketchfab.com/3d-models/2f23bc6da9d84630997ae3927469b5ca (CC Attribution)
- "2023 Toyota GR Corolla" by srineshchethiya, https://sketchfab.com/3d-models/204283fa663d4ccea7f3bdfd1ba6680e (CC Attribution)
- "2023 Volkswagen Polo GTI" by tonielpro520, https://sketchfab.com/3d-models/42af1df85fea476e8f74ee2930fcfa29 (CC Attribution)
- "2023 | Hennessey Venom F5 Revolution Roadster" by kevin, https://sketchfab.com/3d-models/a56829ea807b4124ae6be0596adeaeba (CC Attribution)
- "2024 Aston Martin DB12" by tonielpro520, https://sketchfab.com/3d-models/f603d93210c04f2b8a8308afaa9da87d (CC Attribution)
- "2024 Dodge Charger Daytona EV" by amirbuilds2000, https://sketchfab.com/3d-models/e08e4abdcba446e5b9f27283f4834100 (Free Standard)
- "2024 Ford Mustang GT3" by kevin, https://sketchfab.com/3d-models/d2b7823f48f147e99e857ee825d089cc (CC Attribution)
- "2025 Lamborghini Urus SE" by Ddiaz Design, https://sketchfab.com/3d-models/cc113385b7e34481af5e50a2fb8b6b2e (CC Attribution)
- "Alfa Romeo 4C" by GT Cars, https://sketchfab.com/3d-models/93da1386a94744c5bd8a676a09f9d4e9 (CC Attribution)
- "Alfa Romeo Giulia Quadrifoglio" by ijiklvn, https://sketchfab.com/3d-models/7a5e219a35ed49e99b91fb1a085d8528 (CC Attribution)
- "Aston Martin Valkyrie" by chiwei, https://sketchfab.com/3d-models/1ffd7998ae1f4b8ba5a74d8a74b598e2 (CC Attribution)
- "Aston Martin Vantage Roadster | www.vecarz.com" by vecarz, https://sketchfab.com/3d-models/dbdd5aadc1d64df289f65fc0f6da3c07 (CC Attribution)
- "Audi R8" by wallon, https://sketchfab.com/3d-models/e17e438f076f4427a58d93aa779edaed (CC Attribution)
- "Audi RS e-tron GT" by GT Cars: Hyperspeed, https://sketchfab.com/3d-models/c0b994232c654f1d8366a296e85fb7ba (CC Attribution)
- "Bentley Continental GT V8" by Mona x Supercars, https://sketchfab.com/3d-models/2bb8aff1bbc54e9c9e59557f0484162d (CC Attribution)
- "BMW i8 XS 2015 | www.vecarz.com" by vecarz, https://sketchfab.com/3d-models/b7108d20560c43e2b0a2d1473b311cfb (CC Attribution)
- "BMW M2" by Manuel Contento, https://sketchfab.com/3d-models/394feedd0a0742c595917c7b0f6edcad (CC Attribution)
- "BMW M4 CS G82 2021 (Sapphire Black Metallic)" by eldaaar, https://sketchfab.com/3d-models/a05107b16891426c98d0ab4b271acf03 (CC Attribution)
- "BMW M8 F92 Coupé Competition" by kevin, https://sketchfab.com/3d-models/25d5b4f6d13e4217afa09bbf89f8d993 (CC Attribution)
- "Bugatti Tourbillon 2026 | www.vecarz.com" by vecarz, https://sketchfab.com/3d-models/c18b3cc96c6342d5a22315289f901706 (CC Attribution)
- "Cadillac CT5-V Blackwing" by RPMRender, https://sketchfab.com/3d-models/39a10acff4e4463f90a08be3a80a78b0 (Free Standard)
- "Chevrolet Corvette (C7)" by Martin Trafas, https://sketchfab.com/3d-models/2b509d1bce104224b147c81757f6f43a (CC Attribution)
- "Custom Maserati MC20 (35 Followers Special!)" by Jumping Jax, https://sketchfab.com/3d-models/5fbd6778b93446a2920f08e551c8f4b6 (CC Attribution)
- "Dacia Duster Low Poly" by Danut_Stanciu, https://sketchfab.com/3d-models/ea275644cd634593b6a97eacf0ede405 (CC Attribution)
- "Dodge Viper SRT [Free]" by Black Snow, https://sketchfab.com/3d-models/b4234b7970fa464faaecaf637acb0912 (CC Attribution)
- "Fiat Abarth 500" by Luquita, https://sketchfab.com/3d-models/b59a403dfa1d40318c1126e658f87c19 (CC Attribution)
- "Ford Fiesta WRC" by kevin, https://sketchfab.com/3d-models/8b3f0c6876c74c0480ca04e698582db3 (CC Attribution)
- "Free Lamborghini Revuelto" by ALIEEEN, https://sketchfab.com/3d-models/cf52245eb68f48daa909c7ad2a8deaa3 (CC Attribution)
- "Genesis G70" by Lucas.Karlsmoen, https://sketchfab.com/3d-models/ded2c8428fb9499ebd2bfc69c5592b02 (CC Attribution)
- "GR Supra 2020" by CARS2024, https://sketchfab.com/3d-models/a9c3e225932f41bb85d1e424b993de0e (CC Attribution)
- "GR86 low quality" by Dev365TH, https://sketchfab.com/3d-models/902a82c950064bc987f3536068df6949 (CC Attribution)
- "Honda Civic Type R (FL5)" by GT Cars: Hyperspeed, https://sketchfab.com/3d-models/2f54931a83744e048cacc3886d6cf5da (CC Attribution)
- "Jaguar F-Type" by GT Cars: Hyperspeed, https://sketchfab.com/3d-models/b338091497c64d31bef9bd7de49ade81 (CC Attribution)
- "Lamborghini Aventador" by BlackCube, https://sketchfab.com/3d-models/2263b49846d840618046538012720c59 (CC Attribution)
- "Lamborghini Huracan Twin Turbo [LOST]" by Black Snow, https://sketchfab.com/3d-models/1d3809ea5a6749d9864ec4c32511d716 (CC Attribution)
- "Lotus Emira 2022 | www.vecarz.com" by vecarz, https://sketchfab.com/3d-models/833504e99cc44c3c9bb8a7f8dcd5e718 (CC Attribution)
- "Maserati-ghibli-hybrid" by kirilltarasov293, https://sketchfab.com/3d-models/ef6c3f832995433a83f3938ba19a6d34 (CC Attribution)
- "Mazda RX-7" by wallon, https://sketchfab.com/3d-models/45cb02e634ed477a9a04bb19813443f2 (CC Attribution)
- "McLaren Senna Free" by Black Snow, https://sketchfab.com/3d-models/ea3e43a6eb004853a87fe9c58422eb96 (CC Attribution)
- "Mercedes-AMG C 63 Coupe S (W205)" by GT Cars: Hyperspeed, https://sketchfab.com/3d-models/c8f54d07a4ca451ebc4a15f27a4230c3 (CC Attribution)
- "Mercedes-Benz AMG-GT 2015" by Márcio Meireles, https://sketchfab.com/3d-models/4d9e0a8cf9a844149bf6630da83eb97b (CC Attribution)
- "Mersedes-Benz G63 AMG" by Black Snow, https://sketchfab.com/3d-models/e5e2a1d2238048a1a494b3df983c16bb (CC Attribution)
- "Mini Cooper S Facelift" by Mona x Supercars, https://sketchfab.com/3d-models/2baca439d2494e02b99596014b49ebd3 (CC Attribution)
- "Mitsubushi Lancer EVO IX Widebody" by blakebella, https://sketchfab.com/3d-models/557eb82f542743e3bf0d55dcea564547 (CC Attribution)
- "Pagani Huayra [Free]" by Black Snow, https://sketchfab.com/3d-models/c2d61a9f53a54a229547bb76e4b71e25 (CC Attribution)
- "Parzival's DeLorean DMC-12" by JandroS, https://sketchfab.com/3d-models/6bcaee578c8e4dbbbaf5fdb746e5ff8c (CC Attribution)
- "Peugeot 504 break" by Mohamed Fsili, https://sketchfab.com/3d-models/71831821ad8a4884b78b5996e6039fc5 (CC Attribution)
- "Peugeot 208 II restylée (2024)" by Teegrane, https://sketchfab.com/3d-models/0aa71d2962f34cef8ad045d39a288e3a (CC Attribution-ShareAlike)
- "Porsche 718 Cayman GT4 2020 | www.vecarz.com" by vecarz, https://sketchfab.com/3d-models/0b210ff1ee3e4f75acf3fd31e6b1b298 (CC Attribution)
- "Porsche 918 Spyder 2015 | www.vecarz.com" by vecarz, https://sketchfab.com/3d-models/9fb9a088d0704a06ba69a8a6de100f10 (CC Attribution)
- "Porsche Taycan Cross Turismo" by GT Cars: Hyperspeed, https://sketchfab.com/3d-models/cd97c516c0eb411789e7bb2bcd28622b (CC Attribution)
- "SSC Tuatara Striker" by kevin, https://sketchfab.com/3d-models/fdeb679d382444d4bcb4547752ec88ad (CC Attribution)
- "Subaru Impreza WRX STi 2004 Custom" by Mac CGI, https://sketchfab.com/3d-models/08296bc950364621b6174a3078bb19e0 (CC Attribution)
- "2020 Suzuki Swift Sport (ZC33S)" by DisneyCars, https://sketchfab.com/3d-models/00a05ca44b4345acbc0540e1e9517db9 (CC Attribution)
- "Tesla Model 3 2020" by ItsDiyor, https://sketchfab.com/3d-models/596bbf266fce430181e6d0e2b1903364 (CC Attribution)
- "Toyota Camry 2020" by ItsDiyor, https://sketchfab.com/3d-models/236a5a6e2fa6420fbdf641f4800cd544 (CC Attribution)
- "VEHICLE - SUBARU BRZ ROCKET BUNNY" by thcyrax, https://sketchfab.com/3d-models/1563ba1fc4594e4298ac79cb376bbbbb (Free Standard)
- Wheel used on the other cars: "BBS RS16 Tuner Car Wheel" by Martin Trafas, https://sketchfab.com/3d-models/4e50d45e5ff04d00927a50c150e088c1 (CC Attribution)
