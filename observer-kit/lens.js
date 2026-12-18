// =====================================================================
// Town lens: "what is under the cursor, and what is going on there right now".
// Shared by prototype/ and cloudflare-town/. Read-only: it never touches the simulation.
//
//   TownLens.pick(World, wx, wy, zoom)  -> the object drawn at a world pixel, or null
//   TownLens.describe(o, ctx)           -> what it is and its live status, ready for a tooltip
//   TownLens.footprint(o)               -> its four ground corners in world pixels
//
// ctx is how an app exposes its live state (all functions optional except minute):
//   lang 'en' | 'zh', minute (0..1439 of the town day), time(minute) -> '8:30 PM'
//   title(o)   -> a proper name that replaces the generic one ("Downtown Café")
//   place(o)   -> the zone or area the object stands in
//   here(o)    -> [{ name, act }]         residents in or at a building
//   near(o)    -> [{ name, act, still }]  residents outdoors right beside an object
//   tenants(o) -> [{ name, home, asleep }] who lives in a home
//   last(o)    -> { name, time }          the latest visit, used when nobody is there
//   news()     -> the latest headline in town
//   weather    'sunny' | 'breeze' | 'overcast' | 'rain' | 'sakura'   (left out: no weather, every status as before)
//   timer(o)   -> the minute at which the lights of an empty home go off, or null while they are off
// =====================================================================
const TownLens = (() => {
// key = English | Chinese | category | behaviour [from to]. A leading * marks a building.
// Opening hours for cafes (8-20.5) and groceries (8-17.5) are the ones the routine brain itself uses.
const TABLE = `
b:cottage=*Cottage|小屋|home|home
b:cafe=*Café|咖啡馆|food|open 8 20.5
b:bakery=*Bakery|面包店|food|open 7 19
b:bookshop=*Bookshop|书店|shop|open 10 19
b:florist=*Flower shop|花店|shop|open 9 18
b:school=*School|学校|school|open 8 16
b:clinic=*Clinic|诊所|health|open 8 18
b:apartments=*Apartments|公寓楼|home|home
b:noodles=*Noodle bar|面馆|food|open 11 22
b:townhall=*Town hall|市政厅|civic|open 9 17
b:hospital=*Hospital|医院|health|always
b:police=*Police station|警察局|civic|always
b:firestation=*Fire station|消防站|civic|always
b:postoffice=*Post office|邮局|civic|open 8 17
b:library=*Library|图书馆|civic|open 9 20
b:trainstation=*Train station|火车站|transit|open 5 24
b:busdepot=*Bus depot|公交总站|transit|open 5 23
b:supermarket=*Supermarket|超市|shop|open 8 17.5
b:gym=*Gym|健身房|fun|open 6 22
b:cinema=*Cinema|电影院|fun|open 12 24
b:bookcafe=*Café-bookstore|书咖|food|open 9 21
b:petshop=*Pet shop|宠物店|shop|open 10 18
b:vet=*Vet clinic|宠物诊所|health|open 9 18
b:warehouse=*Warehouse|仓库|work|open 6 18
b:lighthouse=*Lighthouse|灯塔|civic|beacon
b:beachhut=*Beach hut|海滩小屋|fun|open 9 19
b:adobe=*Desert adobe house|沙漠土屋|home|home
b:cabin=*Mountain log cabin|山间木屋|home|home
b:farm=*Farmhouse with barn|农舍与谷仓|home|home
b:windmill=*Windmill|风车|work|wind
b:turbine=*Wind turbine|风力发电机|utility|wind
b:watertower=*Water tower|水塔|utility|service
b:substation=*Power substation|变电站|utility|service
n:tree-round=Round tree|阔叶树|nature|tree
n:tree-pine=Pine tree|松树|nature|tree
n:tree-blossom=Blossom tree|花树|nature|tree
n:tree-maple=Autumn maple|红枫|nature|tree
n:tree-snowpine=Snowy pine|雪松|nature|tree
n:palm=Palm tree|棕榈树|nature|tree
n:bush=Bush|灌木|nature|plant
n:hedge=Hedge|树篱|nature|plant
n:flowerbed=Flower bed|花坛|nature|flower
n:potted=Potted plant|盆栽|nature|flower
n:rock=Rocks|岩石|nature|plain
n:lilypads=Lily pads|睡莲|nature|flower
n:cactus=Cactus|仙人掌|nature|plant
n:bamboo=Bamboo|竹子|nature|plant
n:mushrooms=Mushrooms|蘑菇|nature|plant
n:reeds=Reeds|芦苇|nature|plant
p:streetlight=Streetlight|路灯|street|lamp
p:bench=Bench|长椅|street|seat
p:benchcat=Bench with cat|有猫的长椅|street|seat
p:recycling=Recycling bins|回收箱|street|use
p:postbox=Post box|邮筒|street|use
p:hydrant=Fire hydrant|消防栓|street|service
p:vending=Vending machine|自动售货机|street|use
p:atm=ATM|取款机|street|use
p:phonebooth=Phone booth|电话亭|street|use
p:ticket=Ticket machine|售票机|transit|use
p:busstop=Bus stop|公交站牌|transit|stop 6 23
p:bikerack=Bike rack|自行车架|street|use
p:bike=Parked bike|停放的自行车|vehicle|parked
p:scooter=Scooter|踏板车|vehicle|parked
p:cone=Traffic cone|路锥|street|plain
p:sandwich=Sandwich board|立式招牌|street|plain
p:signpost=Signpost|路牌|street|plain
p:cafetable=Café table|咖啡桌|food|seat
p:fruitstand=Fruit stand|水果摊|shop|stall 8 18
p:icecream=Ice cream cart|冰淇淋车|food|stall 11 19
p:foodtruck=Food truck|餐车|food|stall 11 21
p:noticeboard=Notice board|告示板|street|news
p:fountain=Fountain|喷泉|landmark|fountain
p:swing=Swing set|秋千|fun|play
p:slide=Slide|滑梯|fun|play
p:forsale=For sale sign|出售牌|lot|sale
p:petbowl=Pet bowl|宠物碗|street|use
p:doghouse=Doghouse|狗屋|street|use
p:birdhouse=Bird house|鸟屋|nature|den
p:beachumbrella=Beach umbrella|沙滩伞|fun|seat
p:deckchair=Deckchair|躺椅|fun|seat
p:lifeguard=Lifeguard tower|救生员瞭望台|civic|duty 9 18
p:boat=Boat|小船|vehicle|moored
p:buoy=Buoy|浮标|utility|service
p:crate=Crate|木箱|work|plain
p:barrel=Barrel|木桶|work|plain
p:haybale=Hay bale|干草捆|farm|plain
p:scarecrow=Scarecrow|稻草人|farm|plain
p:campfire=Campfire|篝火|fun|fire
p:tent=Tent|帐篷|fun|use
a:cat-orange=Orange cat|橘猫|animal|nightlife
a:cat-black=Black cat|黑猫|animal|nightlife
a:dog-shiba=Shiba dog|柴犬|animal|daylife
a:dog-white=White dog|白狗|animal|daylife
a:pigeons=Pigeons|鸽子|animal|daylife
a:seagull=Seagull|海鸥|animal|daylife
a:crab=Crab|螃蟹|animal|nightlife
a:ducklings=Ducklings|小鸭子|animal|daylife
a:butterflies=Butterflies|蝴蝶|animal|daylife
c:peak=Mountain peak|山峰|nature|plain
c:dune=Sand dune|沙丘|nature|plain
c:grave=Headstone|墓碑|landmark|plain
c:solar=Solar panels|太阳能板|utility|solar
c:tank=Storage tank|储罐|utility|service
c:stack=Factory chimney|工厂烟囱|work|works 7 18
c:kite=Kite|风筝|fun|kite
c:goal=Football goal|足球门|fun|play
c:container=Shipping containers|集装箱|work|plain
c:crane=Harbor crane|港口吊机|work|works 7 18
c:plane=Small plane|小飞机|vehicle|parked
c:windsock=Windsock|风向袋|utility|wind
c:tower=*Control tower|塔台|transit|duty 6 22
c:veh/car=Car|小汽车|vehicle|parked
c:veh/taxi=Taxi|出租车|vehicle|parked
c:veh/truck=Truck|卡车|vehicle|parked
c:veh/bus=Bus|公交车|vehicle|run 6 23
c:veh/amb=Ambulance|救护车|vehicle|standby
c:veh/police=Police car|警车|vehicle|standby
c:veh/fire=Fire engine|消防车|vehicle|standby
c:veh/loco=Locomotive|火车头|vehicle|run 5 24
c:veh/coach=Passenger train|客运列车|vehicle|run 5 24
c:veh/buffer=Buffer stop|车挡|transit|plain
z:peak=Snowy peak|雪峰|nature|plain
z:peak-small=Rocky crag|岩峰|nature|plain
z:pine-cluster=Pine cluster|松树丛|nature|tree
z:cable-lift=Cable lift|缆车|transit|run 8 18
z:ranger-tower=*Ranger tower|护林塔|civic|duty 7 19
z:waterfall=Waterfall|瀑布|nature|flow
z:snowman=Snowman|雪人|fun|plain
z:cave=Cave|山洞|nature|plain
z:dock=Lake dock|湖边码头|fun|use
z:rowboat=Rowboat|划艇|vehicle|moored
z:boathouse=*Boathouse|船屋|fun|open 8 19
z:fishing-spot=Fishing spot|钓鱼点|fun|use
z:gazebo=Gazebo|凉亭|landmark|seat
z:swan-boat=Swan pedal boat|天鹅脚踏船|vehicle|moored
z:heron=Heron in the reeds|芦苇中的苍鹭|animal|daylife
z:islet=Tiny island|小岛|nature|plain
z:stone-bridge=Stone bridge|石桥|street|use
z:footbridge=Wooden footbridge|木桥|street|use
z:watermill=*Watermill|水车磨坊|work|flow
z:rapids=River rapids|急流|nature|flow
z:stepping-stones=Stepping stones|踏脚石|nature|use
z:willow=Weeping willow|垂柳|nature|tree
z:canoe=Canoe|独木舟|vehicle|moored
z:fishing-boat=Fishing boat|渔船|vehicle|moored
z:seafood-shack=*Seafood shack|海鲜小馆|food|open 11 21
z:rock-pool=Rock pool|潮池|nature|plain
z:sandcastle=Sandcastle|沙堡|fun|plain
z:surf-rack=Surfboard rack|冲浪板架|fun|use
z:harbor-crane=Harbor crane|港口吊机|work|works 7 18
z:net-rack=Drying nets|晾晒的渔网|work|plain
z:pier=Long pier|长码头|landmark|use
z:tiki-bar=*Beach bar|海滩酒吧|food|open 12 23
z:mesa=Red mesa|红色台地|nature|plain
z:rock-arch=Rock arch|天然石拱|nature|plain
z:dunes=Sand dunes|沙丘群|nature|plain
z:oasis-pool=Oasis pool|绿洲水池|nature|plain
z:market-tent=Bazaar tent|集市帐篷|shop|stall 8 18
z:windpump=Wind pump|风力水泵|utility|wind
z:prickly-pear=Prickly pear|刺梨仙人掌|nature|plant
z:camel=Camel|骆驼|animal|daylife
z:desert-well=Desert well|沙漠水井|utility|use
z:thicket=Dense trees|密林|nature|tree
z:old-oak=Old oak|老橡树|nature|tree
z:treehouse=*Treehouse|树屋|fun|use
z:trail-sign=Trail sign|步道指示牌|street|plain
z:fallen-log=Mossy log|长苔的倒木|nature|seat
z:berry-bush=Berry bush|浆果丛|nature|plant
z:deer=Deer|小鹿|animal|daylife
z:camp-circle=Campfire circle|营火圈|fun|fire
z:silo=*Grain silo|粮仓|farm|service
z:tractor=Tractor|拖拉机|farm|run 7 17
z:corn=Corn rows|玉米地|farm|plant
z:pumpkins=Pumpkin patch|南瓜地|farm|plant
z:sunflowers=Sunflowers|向日葵|farm|flower
z:farm-fence=Farm fence|农场围栏|farm|plain
z:farm-stand=Farm stand|农产品摊|farm|stall 8 17
z:chicken-coop=Chicken coop|鸡舍|farm|den
z:cow=Cow|奶牛|animal|daylife
z:greenhouse=*Greenhouse|温室|farm|open 7 18
z:bandstand=Bandstand|露天音乐台|landmark|use
z:picnic-table=Picnic table|野餐桌|fun|seat
z:flower-arch=Rose arch|玫瑰拱门|nature|flower
z:pond-bridge=Garden bridge|花园小桥|street|use
z:statue=Town cat statue|小镇猫雕像|landmark|plain
z:sandbox=Sandbox|沙坑|fun|play
z:seesaw=Seesaw|跷跷板|fun|play
z:grand-fountain=Grand fountain|大喷泉|landmark|fountain
z:topiary=Topiary|造型绿植|nature|plant
z:market-hall=*Market hall|集市大厅|shop|open 8 19
z:cafe-terrace=Café terrace|咖啡露台|food|seat
z:street-arch=Shopping street arch|商业街拱门|landmark|plain
z:street-clock=Street clock|街钟|landmark|clock
z:mall-corner=*Mall corner|购物中心|shop|open 10 21
z:neon-sign=Neon sign|霓虹灯招牌|street|lamp
z:office-tower=*Office tower|办公楼|work|open 8 19
z:kiosk=*News kiosk|报刊亭|shop|open 6 18
z:arcade=*Arcade|电玩城|fun|open 11 23
z:row-houses=*Row houses|联排住宅|home|home
z:bungalow=*Bungalow|平房|home|home
z:villa=*Seaside villa|海滨别墅|home|home
z:garden=Kitchen garden|菜园|nature|plant
z:mailbox=Mailbox|信箱|street|use
z:corner-shop=*Corner shop|街角小店|shop|open 7 22
z:car=Parked car|停放的汽车|vehicle|parked
z:picket-fence=Picket fence|白色木栅栏|street|plain
z:clothesline=Clothesline|晾衣绳|street|laundry
z:sports-field=Football pitch|足球场|fun|play
z:basketball-court=Basketball court|篮球场|fun|play
z:school-bus=School bus|校车|vehicle|run 7 16
z:flagpole=Flagpole|旗杆|landmark|plain
z:school-gate=School gate|校门|school|gate 8 16
z:climbing-frame=Climbing frame|攀爬架|fun|play
z:bleachers=Bleachers|看台|fun|seat
z:observatory=*College observatory|学院天文台|school|stars
z:ambulance=Ambulance|救护车|vehicle|standby
z:ambulance-bay=Ambulance bay|救护车通道|health|always
z:helipad=Helipad|直升机坪|health|standby
z:helicopter=Rescue helicopter|救援直升机|vehicle|standby
z:pharmacy=*Pharmacy|药房|health|open 8 21
z:hospital-sign=Hospital sign|医院标识|health|lamp
z:recovery-garden=Healing garden|疗愈花园|health|flower
z:police-box=*Police box|岗亭|civic|always
z:fire-engine=Fire engine|消防车|vehicle|standby
z:clock-tower=*Clock tower|钟楼|landmark|clock
z:museum=*Museum|博物馆|civic|open 10 18
z:flag-plaza=Flag plaza|旗帜广场|landmark|plain
z:chapel=*Chapel|小教堂|civic|open 8 20
z:headstones=Old headstones|旧墓碑|landmark|plain
z:solar-array=Solar panels|太阳能板|utility|solar
z:locomotive=Locomotive|火车头|vehicle|run 5 24
z:train-car=Passenger car|客车车厢|vehicle|run 5 24
z:crossing-gate=Rail crossing gate|铁路道口栏杆|transit|service
z:pylon=Power pylon|高压电塔|utility|service
z:city-bus=City bus|城市公交|vehicle|run 6 23
z:control-tower=*Control tower|塔台|transit|duty 6 22
z:plane=Small plane|小飞机|vehicle|parked
z:clarifier=Water treatment tank|净水池|utility|service
z:windsock=Windsock|风向袋|utility|wind
z:workshop=*Workshop|工坊|work|open 8 18
z:factory=*Factory|工厂|work|works 7 18
z:recycling-yard=Recycling yard|回收场|utility|works 7 17
z:crate-stack=Crate stack|木箱堆|work|plain
z:forklift=Forklift|叉车|vehicle|run 8 17
z:storage-tank=Storage tank|储罐|utility|service
z:containers=Shipping containers|集装箱|work|plain
z:garbage-truck=Recycling truck|回收车|vehicle|run 6 14
z:fenced-lot=Fenced empty lot|围起来的空地|lot|plain
z:construction-site=Construction site|建筑工地|lot|works 8 17
z:crane=Tower crane|塔吊|lot|works 8 17
z:sold-sign=Sold sign|已售牌|lot|sold
z:survey-stakes=Survey stakes|测量桩|lot|plain
z:digger=Digger|挖掘机|lot|works 8 17
z:brick-pile=Building supplies|建筑材料|lot|plain
z:site-office=*Site office|工地办公室|lot|open 8 17
k:house=*House|住宅|home|home
k:house/old=*Old timber house|老式木屋|home|home
k:house/garden=*Garden house|花园住宅|home|home
k:house/sea=*Seaside house|海边住宅|home|home
k:house/hill=*Hillside house|山坡住宅|home|home
k:house/modern=*Modern house|现代住宅|home|home
k:block=*Apartment block|公寓楼|home|home
k:block/hotel=*Beach hotel|海滨酒店|fun|always
k:block/ward=*Hospital wing|住院楼|health|always
k:shop=*Shop|商店|shop|open 9 19
k:shop/matcha=*Matcha café|抹茶店|food|open 9 18
k:shop/dango=*Dango shop|团子店|food|open 9 18
k:shop/soba=*Soba restaurant|荞麦面馆|food|open 11 21
k:shop/sushi=*Sushi restaurant|寿司店|food|open 11 22
k:shop/senbei=*Rice cracker shop|仙贝店|food|open 9 18
k:shop/tea=*Tea shop|茶叶店|shop|open 9 18
k:shop/crafts=*Craft shop|手工艺品店|shop|open 10 18
k:shop/kimono=*Kimono shop|和服店|shop|open 10 18
k:shop/incense=*Incense shop|香铺|shop|open 9 17
k:shop/coffee=*Coffee shop|咖啡店|food|open 8 20.5
k:shop/gelato=*Gelato shop|意式冰淇淋店|food|open 11 20
k:shop/books=*Bookshop|书店|shop|open 10 19
k:shop/bakery=*Bakery|面包店|food|open 7 19
k:shop/flowers=*Flower shop|花店|shop|open 9 18
k:shop/surf=*Surf shop|冲浪用品店|shop|open 9 19
k:shop/curry=*Curry restaurant|咖喱店|food|open 11 21
k:shop/records=*Record shop|唱片店|shop|open 11 20
k:shop/toys=*Toy shop|玩具店|shop|open 10 19
k:shop/bento=*Bento shop|便当店|food|open 8 20
k:shop/poke=*Poke bar|夏威夷盖饭店|food|open 11 20
k:shop/burger=*Burger bar|汉堡店|food|open 11 22
k:hall=*Temple hall|佛殿|faith|open 8 17
k:hall/shrine=*Shrine hall|神社殿堂|faith|open 6 20.5
k:pagoda=*Pagoda|佛塔|faith|open 8 17
k:gate=Temple gate|山门|faith|gate 8 17
k:torii=Torii gate|鸟居|faith|plain
k:buddha=Great Buddha statue|大佛像|landmark|plain
k:stage=Dance stage|舞殿|faith|use
k:bell=Bell tower|钟楼|faith|plain
k:fox=Fox statue|狐狸石像|faith|plain
k:teahouse=*Tea house|茶室|food|open 9 17
k:kura=*Storehouse|土藏仓库|work|open 9 17
k:toro=Stone lantern|石灯笼|street|lamp
k:lamp=Street lamp|路灯|street|lamp
k:lamp/jp=Lantern post|灯笼柱|street|lamp
k:strings=String of lanterns|灯笼串|street|lamp
k:banner=Banner|旗帜|street|plain
k:fence=Fence|围栏|street|plain
k:fence/wall=Tiled wall|瓦顶墙|street|plain
k:fence/bamboo=Bamboo fence|竹篱笆|street|plain
k:fence/picket=Picket fence|白色木栅栏|street|plain
k:fence/rail=Railing|栏杆|street|plain
k:fence/red=Red railing|朱红栏杆|street|plain
k:fence/hedge=Hedge|树篱|nature|plant
k:tree=Tree|树|nature|tree
k:tree/niwaki=Garden pine|庭院松|nature|tree
k:tree/maple=Maple tree|枫树|nature|tree
k:tree/sakura=Cherry tree|樱花树|nature|tree
k:tree/pine=Pine tree|松树|nature|tree
k:tree/cedar=Cedar|雪松|nature|tree
k:tree/willow=Weeping willow|垂柳|nature|tree
k:tree/olive=Evergreen tree|常绿树|nature|tree
k:tree/oak=Oak tree|橡树|nature|tree
k:tree/ginkgo=Ginkgo tree|银杏树|nature|tree
k:tree/bamboo=Bamboo|竹子|nature|tree
k:tree/palm=Palm tree|棕榈树|nature|tree
k:great=Great old tree|参天古树|landmark|tree
k:great/ginkgo=Great ginkgo|大银杏|landmark|tree
k:great/sakura=Great cherry tree|大樱花树|landmark|tree
k:great/oak=Great oak|大橡树|landmark|tree
k:hydra=Hydrangeas|绣球花|nature|flower
k:lotus=Lotus|莲花|nature|flower
k:tea=Tea bushes|茶树丛|farm|plant
k:koi=Koi|锦鲤|animal|daylife
k:boulder=Rocks|岩石|nature|plain
k:searock=Sea rock|海礁|nature|plain
k:cityhall=*City hall|市政厅|civic|open 9 17
k:library=*Library|图书馆|civic|open 9 20
k:school=*School|学校|school|open 8 16
k:station=*Train station|火车站|transit|open 5 24
k:halt=*Enoden stop|江之电车站|transit|open 5 24
k:platform=Station platform|站台|transit|stop 5 24
k:tunnel=Rail tunnel|铁路隧道|transit|service
k:train=Train|火车|vehicle|run 5 24
k:train/jr=JR Yokosuka Line train|JR横须贺线列车|vehicle|run 5 24
k:train/enoden=Enoden train|江之电列车|vehicle|run 5 24
k:car=Car|小汽车|vehicle|parked
k:car/bus=City bus|城市公交|vehicle|run 6 23
k:market=*Covered market|室内市场|shop|open 8 18
k:boathouse=*Boathouse|船屋|fun|open 8 19
k:beachhouse=*Beach house|海之家|food|open 9 19
k:parasol=Beach parasol|沙滩阳伞|fun|seat
k:lighthouse=*Lighthouse|灯塔|civic|beacon
k:sail=Sailboat|帆船|vehicle|sail
k:sail/wind=Windsurfer|帆板|fun|sail
k:fisher=Fishing boat|渔船|vehicle|sail
k:deck=Bridge|桥|street|use
k:deck/walk=Footbridge|人行桥|street|use
k:deck/road=Road bridge|公路桥|street|use
k:deck/rail=Railway bridge|铁路桥|transit|service
k:deck/red=Red arched bridge|朱红拱桥|landmark|use
k:deck/wood=Wooden pier|木栈桥|landmark|use
k:deck/stone=Stone bridge|石桥|street|use
p:goal=Football goal|足球门|fun|play
`;
const JA_NAMES = {
  'a:butterflies': 'チョウ', 'a:cat-black': '黒猫', 'a:cat-orange': '茶トラ猫', 'a:crab': 'カニ', 'a:dog-shiba': '柴犬', 'a:dog-white': '白い犬', 'a:ducklings': 'カモのヒナ', 'a:pigeons': 'ハト', 'a:seagull': 'カモメ',
  'b:adobe': '砂漠の日干し家屋', 'b:apartments': 'アパート', 'b:bakery': 'パン屋', 'b:beachhut': 'ビーチハウス', 'b:bookcafe': 'ブックカフェ', 'b:bookshop': '書店',
  'b:busdepot': 'バスターミナル', 'b:cabin': '山の丸太小屋', 'b:cafe': 'カフェ', 'b:cinema': '映画館', 'b:clinic': '診療所', 'b:cottage': 'コテージ',
  'b:farm': '農家と納屋', 'b:firestation': '消防署', 'b:florist': '花屋', 'b:gym': 'スポーツジム', 'b:hospital': '病院', 'b:library': '図書館',
  'b:lighthouse': '灯台', 'b:noodles': '麺処', 'b:petshop': 'ペットショップ', 'b:police': '警察署', 'b:postoffice': '郵便局', 'b:school': '学校',
  'b:substation': '変電所', 'b:supermarket': 'スーパー', 'b:townhall': '町役場', 'b:trainstation': '駅', 'b:turbine': '風力発電機', 'b:vet': '動物病院',
  'b:warehouse': '倉庫', 'b:watertower': '給水塔', 'b:windmill': '風車',
  'c:container': '貨物コンテナ', 'c:crane': '港湾クレーン', 'c:dune': '砂丘', 'c:goal': 'サッカーゴール', 'c:grave': '墓石', 'c:kite': '凧',
  'c:peak': '山頂', 'c:plane': '小型飛行機', 'c:solar': 'ソーラーパネル', 'c:stack': '工場の煙突', 'c:tank': '貯蔵タンク', 'c:tower': '管制塔',
  'c:veh/amb': '救急車', 'c:veh/buffer': '車止め', 'c:veh/bus': 'バス', 'c:veh/car': '乗用車', 'c:veh/coach': '客車', 'c:veh/fire': '消防車',
  'c:veh/loco': '機関車', 'c:veh/police': 'パトカー', 'c:veh/taxi': 'タクシー', 'c:veh/truck': 'トラック', 'c:windsock': '吹き流し',
  'k:banner': 'のぼり旗', 'k:beachhouse': '海の家', 'k:bell': '鐘楼', 'k:block': 'マンション', 'k:block/hotel': 'シーサイドホテル', 'k:block/ward': '病棟',
  'k:boathouse': '艇庫', 'k:boulder': '岩', 'k:buddha': '鎌倉大仏', 'k:car': '車', 'k:car/bus': '路線バス', 'k:cityhall': '市役所',
  'k:deck': '橋', 'k:deck/rail': '鉄橋', 'k:deck/red': '朱塗りの太鼓橋', 'k:deck/road': '道路橋', 'k:deck/stone': '石橋', 'k:deck/walk': '歩道橋', 'k:deck/wood': '木造桟橋',
  'k:fence': '柵', 'k:fence/bamboo': '竹垣', 'k:fence/hedge': '生け垣', 'k:fence/picket': '白い木柵', 'k:fence/rail': '手すり', 'k:fence/red': '朱色の玉垣', 'k:fence/wall': '瓦屋根の塀',
  'k:fisher': '漁船', 'k:fox': '狐の石像', 'k:gate': '山門', 'k:great': 'ご神木', 'k:great/ginkgo': '大銀杏', 'k:great/oak': '大楠', 'k:great/sakura': '大桜',
  'k:hall': '本堂', 'k:hall/shrine': '神社本殿', 'k:halt': '江ノ電駅舎',
  'k:house': '住宅', 'k:house/garden': '庭付き住宅', 'k:house/hill': '山手の家', 'k:house/modern': 'モダン住宅', 'k:house/old': '古民家', 'k:house/sea': '海辺の家',
  'k:hydra': 'あじさい', 'k:koi': '鯉', 'k:kura': '蔵', 'k:lamp': '街灯', 'k:lamp/jp': '和風街灯', 'k:library': '図書館', 'k:lighthouse': '灯台', 'k:lotus': 'ハス',
  'k:market': '屋根付き市場', 'k:pagoda': '三重塔', 'k:parasol': 'ビーチパラソル', 'k:platform': '駅ホーム', 'k:sail': 'ヨット', 'k:sail/wind': 'ウインドサーフィン',
  'k:school': '学校', 'k:searock': '岩礁', 'k:shop': '商店', 'k:shop/bakery': 'ベーカリー', 'k:shop/bento': '弁当屋', 'k:shop/books': '書店', 'k:shop/burger': 'バーガー店',
  'k:shop/coffee': 'カフェ', 'k:shop/crafts': '工芸品店', 'k:shop/curry': 'カレー店', 'k:shop/dango': 'だんご屋', 'k:shop/flowers': '花屋', 'k:shop/gelato': 'ジェラート店',
  'k:shop/incense': 'お香専門店', 'k:shop/kimono': '着物店', 'k:shop/matcha': '抹茶カフェ', 'k:shop/poke': 'ポキ丼店', 'k:shop/records': 'レコード店',
  'k:shop/senbei': 'せんべい屋', 'k:shop/soba': 'そば処', 'k:shop/surf': 'サーフショップ', 'k:shop/sushi': '寿司処', 'k:shop/tea': 'お茶屋', 'k:shop/toys': 'おもちゃ屋',
  'k:stage': '舞殿', 'k:station': '駅舎', 'k:strings': '提灯飾り', 'k:tea': '茶畑', 'k:teahouse': '茶室', 'k:torii': '鳥居', 'k:toro': '石灯籠',
  'k:train': '列車', 'k:train/enoden': '江ノ電', 'k:train/jr': 'JR横須賀線',
  'k:tree': '木', 'k:tree/bamboo': '竹', 'k:tree/cedar': '杉', 'k:tree/ginkgo': 'イチョウ', 'k:tree/maple': 'モミジ', 'k:tree/niwaki': '庭松',
  'k:tree/oak': 'クスノキ', 'k:tree/olive': '常緑樹', 'k:tree/palm': 'ヤシの木', 'k:tree/pine': '松', 'k:tree/sakura': '桜', 'k:tree/willow': '柳',
  'k:tunnel': '鉄道トンネル',
  'n:bamboo': '竹', 'n:bush': '植え込み', 'n:cactus': 'サボテン', 'n:flowerbed': '花壇', 'n:hedge': '生け垣', 'n:lilypads': 'スイレン',
  'n:mushrooms': 'キノコ', 'n:palm': 'ヤシの木', 'n:potted': '鉢植え', 'n:reeds': 'アシ', 'n:rock': '岩',
  'n:tree-blossom': '花の木', 'n:tree-maple': '紅葉したカエデ', 'n:tree-pine': '松の木', 'n:tree-round': '広葉樹', 'n:tree-snowpine': '雪化粧の松',
  'p:atm': 'ATM', 'p:barrel': '木樽', 'p:beachumbrella': 'ビーチパラソル', 'p:bench': 'ベンチ', 'p:benchcat': '猫のいるベンチ',
  'p:bike': '自転車', 'p:bikerack': '駐輪場', 'p:birdhouse': '巣箱', 'p:boat': '小舟', 'p:buoy': 'ブイ', 'p:busstop': 'バス停',
  'p:cafetable': 'カフェテーブル', 'p:campfire': '焚き火', 'p:cone': 'カラーコーン', 'p:crate': '木箱', 'p:deckchair': 'デッキチェア',
  'p:doghouse': '犬小屋', 'p:foodtruck': 'キッチンカー', 'p:forsale': '売地看板', 'p:fountain': '噴水', 'p:fruitstand': '青果露店',
  'p:goal': 'サッカーゴール', 'p:haybale': '干し草', 'p:hydrant': '消火栓', 'p:icecream': 'アイス屋台', 'p:lifeguard': '監視塔',
  'p:noticeboard': '掲示板', 'p:petbowl': 'ペットボウル', 'p:phonebooth': '電話ボックス', 'p:postbox': '郵便ポスト', 'p:recycling': 'リサイクル箱',
  'p:sandwich': '立て看板', 'p:scarecrow': 'かかし', 'p:scooter': 'スクーター', 'p:signpost': '道しるべ', 'p:slide': 'すべり台',
  'p:streetlight': '街灯', 'p:swing': 'ブランコ', 'p:tent': 'テント', 'p:ticket': '券売機', 'p:vending': '自動販売機',
  'z:ambulance': '救急車', 'z:ambulance-bay': '救急車入口', 'z:arcade': 'ゲームセンター', 'z:bandstand': '野外ステージ', 'z:basketball-court': 'バスケコート',
  'z:berry-bush': 'ベリーの茂み', 'z:bleachers': '観覧席', 'z:boathouse': '艇庫', 'z:brick-pile': '建築資材', 'z:bungalow': '平屋住宅',
  'z:cable-lift': 'ロープウェイ', 'z:cafe-terrace': 'カフェテラス', 'z:camel': 'ラクダ', 'z:camp-circle': '焚き火サークル', 'z:canoe': 'カヌー',
  'z:car': '駐車中の車', 'z:cave': '洞窟', 'z:chapel': 'チャペル', 'z:chicken-coop': '鶏小屋', 'z:city-bus': '路線バス',
  'z:clarifier': '浄水池', 'z:climbing-frame': 'ジャングルジム', 'z:clock-tower': '時計台', 'z:clothesline': '物干し', 'z:construction-site': '工事現場',
  'z:containers': 'コンテナ', 'z:control-tower': '管制塔', 'z:corn': 'トウモロコシ畑', 'z:corner-shop': '角の商店', 'z:cow': '乳牛',
  'z:crane': 'タワークレーン', 'z:crate-stack': '木箱の山', 'z:crossing-gate': '踏切遮断機', 'z:deer': 'シカ', 'z:desert-well': '砂漠の井戸',
  'z:digger': 'ショベルカー', 'z:dock': '湖畔の桟橋', 'z:dunes': '砂丘群', 'z:factory': '工場', 'z:fallen-log': '苔むした倒木',
  'z:farm-fence': '農場の柵', 'z:farm-stand': '直売所', 'z:fenced-lot': '囲いのある空き地', 'z:fire-engine': '消防車', 'z:fishing-boat': '漁船',
  'z:fishing-spot': '釣りスポット', 'z:flag-plaza': '旗広場', 'z:flagpole': '旗竿', 'z:flower-arch': 'バラのアーチ', 'z:footbridge': '木造歩道橋',
  'z:forklift': 'フォークリフト', 'z:garbage-truck': '回収車', 'z:garden': '家庭菜園', 'z:gazebo': 'あずまや', 'z:grand-fountain': '大噴水',
  'z:greenhouse': '温室', 'z:harbor-crane': '港湾クレーン', 'z:headstones': '古い墓石', 'z:helicopter': '救助ヘリ', 'z:helipad': 'ヘリポート',
  'z:heron': 'サギ', 'z:hospital-sign': '病院看板', 'z:islet': '小島', 'z:kiosk': '新聞売店', 'z:locomotive': '機関車',
  'z:mailbox': '郵便受け', 'z:mall-corner': 'ショッピングモール', 'z:market-hall': '市場ホール', 'z:market-tent': '市場テント', 'z:mesa': '赤い台地',
  'z:museum': '博物館', 'z:neon-sign': 'ネオン看板', 'z:net-rack': '漁網干し', 'z:oasis-pool': 'オアシスの泉', 'z:observatory': '天文台',
  'z:office-tower': 'オフィスビル', 'z:old-oak': '大きな古木', 'z:peak': '雪山', 'z:peak-small': '岩峰', 'z:pharmacy': '薬局',
  'z:picket-fence': '白い木柵', 'z:picnic-table': 'ピクニックテーブル', 'z:pier': '長い桟橋', 'z:pine-cluster': '松林', 'z:plane': '小型飛行機',
  'z:police-box': '交番', 'z:pond-bridge': '庭園の橋', 'z:prickly-pear': 'ウチワサボテン', 'z:pumpkins': 'カボチャ畑', 'z:pylon': '送電鉄塔',
  'z:ranger-tower': '森林監視塔', 'z:rapids': '急流', 'z:recovery-garden': '癒やしの庭', 'z:recycling-yard': 'リサイクル場', 'z:rock-arch': '天然の石アーチ',
  'z:rock-pool': '潮だまり', 'z:row-houses': '連棟住宅', 'z:rowboat': '手漕ぎボート', 'z:sandbox': '砂場', 'z:sandcastle': '砂の城',
  'z:school-bus': 'スクールバス', 'z:school-gate': '校門', 'z:seafood-shack': '海鮮食堂', 'z:seesaw': 'シーソー', 'z:silo': '穀物サイロ',
  'z:site-office': '現場事務所', 'z:snowman': '雪だるま', 'z:solar-array': 'ソーラーパネル', 'z:sold-sign': '売却済み看板', 'z:sports-field': 'サッカー場',
  'z:statue': '町の猫像', 'z:stepping-stones': '飛び石', 'z:stone-bridge': '石橋', 'z:storage-tank': '貯蔵タンク', 'z:street-arch': '商店街アーチ',
  'z:street-clock': '時計塔', 'z:sunflowers': 'ヒマワリ', 'z:surf-rack': 'サーフボード置き場', 'z:survey-stakes': '測量杭', 'z:swan-boat': 'スワンボート',
  'z:thicket': '深い森', 'z:tiki-bar': 'ビーチバー', 'z:topiary': 'トピアリー', 'z:tractor': 'トラクター', 'z:trail-sign': '道標',
  'z:train-car': '客車', 'z:treehouse': 'ツリーハウス', 'z:villa': '海辺の別荘', 'z:waterfall': '滝', 'z:watermill': '水車小屋',
  'z:willow': 'しだれ柳', 'z:windpump': '風車ポンプ', 'z:windsock': '吹き流し', 'z:workshop': '工房',
};
const CAT = {}; // key -> entry
TABLE.trim().split('\n').forEach(row => {
  const eq = row.indexOf('='), key = row.slice(0, eq), [name, zh, cat, beh] = row.slice(eq + 1).split('|'), b = beh.split(' ');
  const en = name.replace('*', '');
  CAT[key] = { key, building: name[0] === '*', en, zh, ja: JA_NAMES[key] || en, cat, beh: b[0], from: b[1] != null ? +b[1] * 60 : null, to: b[2] != null ? +b[2] * 60 : null };
});

const STR = {
  en: {
    sep: ', ',
    home: 'Home', food: 'Food and drink', shop: 'Shop', school: 'Education', health: 'Health', civic: 'Public service', transit: 'Transport', fun: 'Leisure', work: 'Industry', utility: 'Utility',
    nature: 'Nature', street: 'Street furniture', vehicle: 'Vehicle', landmark: 'Landmark', faith: 'Shrine and temple', lot: 'Building lot', farm: 'Farm', animal: 'Animal', thing: 'Object',
    openTill: 'Open until {t}', openAlways: 'Open day and night', closedTill: 'Closed, opens at {t}',
    allAsleep: 'Everyone home is asleep', someHome: '{n} of {m} at home', nobodyHome: 'Nobody home', vacant: 'Vacant, no residents', vacantLit: 'Vacant, lights on a timer until {t}',
    hereNow: 'Here now', livesHere: 'Lives here', beside: 'Beside it', noneHere: 'Nobody here right now', noneNear: 'Nobody beside it', last: 'Last visit: {name}, {t}',
    isHome: 'at home', isAsleep: 'asleep', isOut: 'out',
    lit: 'Lit until {t}', unlit: 'Off, lights up at {t}', free: 'Free', usedBy: 'In use by {who}', passBy: '{who} passing by', idle: 'Idle',
    treeDay: 'In daylight', treeNight: 'Dark for the night', treeWho: 'Shading {who}', bloomDay: 'Flowers open', bloomNight: 'Closed up for the night', plantDay: 'Growing in the sun', plantNight: 'Resting in the dark', still: 'Undisturbed',
    awake: 'Awake and about', napping: 'Asleep', watching: 'Watching {who}', parked: 'Parked', moored: 'Moored', sailing: 'Out on the water', anchored: 'At anchor for the night', standby: 'On standby', inService: 'In service', running: 'In service until {t}', offDuty: 'Off duty until {t}',
    staffed: 'Staffed until {t}', unstaffed: 'Unstaffed until {t}', working: 'Working until {t}', stopped: 'Stopped until {t}', gateOpen: 'Open until {t}', gateShut: 'Locked until {t}',
    clock: 'Shows {t}', latest: 'Latest notice', noNews: 'Nothing pinned up yet', sale: 'Still for sale', sold: 'Sold',
    flowing: 'Running until {t}', dry: 'Switched off until {t}', water: 'Flowing', burning: 'Burning until {t}', embers: 'Cold, lit again at {t}',
    solar: 'Generating at {n}%', solarOff: 'No sun, generating nothing', turning: 'Turning in the wind', kite: 'Flying', kiteDown: 'Reeled in for the night', dryOut: 'Laundry out to dry', dryIn: 'Laundry taken in',
    starsOn: 'Dome open, watching the stars', starsOff: 'Dome closed until {t}',
    wetSeat: 'Wet from the rain', shelter: 'Keeping {who} dry', wetTree: 'Dripping in the rain', wetPlant: 'Drinking in the rain', petals: 'Petals drifting down', wetLaundry: 'Laundry taken in, it is raining', harbored: 'Staying in, rain on the bay', windy: 'Spinning in the sea breeze', cloudy: 'Cloudy, generating at {n}%', dryHere: 'Dry in here while it rains',
  },
  zh: {
    sep: '、',
    home: '住宅', food: '餐饮', shop: '商店', school: '教育', health: '医疗', civic: '公共服务', transit: '交通', fun: '休闲', work: '工业', utility: '公用设施',
    nature: '自然', street: '街道设施', vehicle: '交通工具', landmark: '地标', faith: '神社与寺庙', lot: '建设用地', farm: '农场', animal: '动物', thing: '物品',
    openTill: '营业中，到{t}', openAlways: '全天开放', closedTill: '已关门，{t}开门',
    allAsleep: '在家的都睡着了', someHome: '{m}人中有{n}人在家', nobodyHome: '没人在家', vacant: '空置，没有住户', vacantLit: '空置，定时灯亮到{t}',
    hereNow: '现在在这里', livesHere: '住户', beside: '旁边', noneHere: '现在没人', noneNear: '旁边没人', last: '上次来访：{name}，{t}',
    isHome: '在家', isAsleep: '睡着了', isOut: '外出',
    lit: '亮着，到{t}', unlit: '熄灭，{t}亮起', free: '空闲', usedBy: '{who}正在使用', passBy: '{who}正经过', idle: '闲置',
    treeDay: '沐浴在日光里', treeNight: '隐在夜色中', treeWho: '正为{who}遮阴', bloomDay: '花开着', bloomNight: '夜里合拢了', plantDay: '在阳光下生长', plantNight: '在夜里休息', still: '无人打扰',
    awake: '醒着，到处溜达', napping: '睡着了', watching: '正看着{who}', parked: '停着', moored: '停泊中', sailing: '正在水上', anchored: '夜里停泊着', standby: '待命中', inService: '运行正常', running: '运营中，到{t}', offDuty: '停运，{t}恢复',
    staffed: '有人值守，到{t}', unstaffed: '无人值守，{t}上岗', working: '作业中，到{t}', stopped: '已停工，{t}开工', gateOpen: '开着，到{t}', gateShut: '锁着，{t}打开',
    clock: '显示{t}', latest: '最新告示', noNews: '还没有告示', sale: '仍在出售', sold: '已售出',
    flowing: '喷水中，到{t}', dry: '已关闭，{t}开启', water: '水流不息', burning: '燃烧中，到{t}', embers: '已熄灭，{t}再点燃',
    solar: '发电功率{n}%', solarOff: '没有阳光，未发电', turning: '随风转动', kite: '正在飞', kiteDown: '夜里收起来了', dryOut: '晾着衣物', dryIn: '衣物已收',
    starsOn: '圆顶打开，正在观星', starsOff: '圆顶关闭，{t}打开',
    wetSeat: '被雨淋湿了', shelter: '正为{who}挡雨', wetTree: '在雨中滴着水', wetPlant: '正喝着雨水', petals: '花瓣正飘落', wetLaundry: '下雨了，衣物已收', harbored: '海湾有雨，停着不出', windy: '在海风中飞转', cloudy: '多云，发电功率{n}%', dryHere: '外面下雨，里面干爽',
  },
  ja: {
    sep: '・',
    home: '住宅', food: '飲食', shop: 'お店', school: '学校', health: '医療', civic: '公共施設', transit: '交通', fun: 'レジャー', work: '仕事場', utility: '設備',
    nature: '自然', street: '街の設備', vehicle: '乗り物', landmark: '名所', faith: '社寺', lot: '空き地', farm: '農業', animal: '動物', thing: 'オブジェクト',
    openTill: '営業中（{t}まで）', openAlways: '24時間開放', closedTill: '閉店中（{t}開店）',
    allAsleep: '在宅中の住民は就寝中', someHome: '{m}人中{n}人が在宅', nobodyHome: '留守', vacant: '空き家（住民なし）', vacantLit: '空き家・タイマー照明（{t}まで）',
    hereNow: 'いまここにいる人', livesHere: '住んでいる人', beside: 'そばにいる人', noneHere: '今は誰もいません', noneNear: '近くに誰もいません', last: '最後の訪問：{name}（{t}）',
    isHome: '在宅', isAsleep: '就寝中', isOut: '外出中',
    lit: '点灯中（{t}まで）', unlit: '消灯中（{t}点灯）', free: '空いています', usedBy: '{who}が利用中', passBy: '{who}が通行中', idle: '待機中',
    treeDay: '陽ざしの中', treeNight: '夜の静けさ', treeWho: '{who}に木陰を提供中', bloomDay: '開花中', bloomNight: '夜は閉じています', plantDay: '日向で成長中', plantNight: '夜の間はお休み', still: '静かです',
    awake: '活動中', napping: 'お昼寝中', watching: '{who}を見つめています', parked: '駐車中', moored: '係留中', sailing: '航行中', anchored: '夜間の停泊中', standby: '待機中', inService: '稼働中', running: '運行中（{t}まで）', offDuty: '運休中（{t}から再開）',
    staffed: '常駐中（{t}まで）', unstaffed: '不在（{t}から）', working: '稼働中（{t}まで）', stopped: '停止中（{t}から再開）', gateOpen: '開門中（{t}まで）', gateShut: '閉門中（{t}開門）',
    clock: '現在 {t}', latest: '最新のお知らせ', noNews: '掲示はまだありません', sale: '売り出し中', sold: '売却済み',
    flowing: '稼働中（{t}まで）', dry: '停止中（{t}再開）', water: '流れています', burning: '点火中（{t}まで）', embers: '消火中（{t}に再点火）',
    solar: '発電中 {n}%', solarOff: '日照なし・発電停止', turning: '風で回転中', kite: '空を舞っています', kiteDown: '夜は収納中', dryOut: '洗濯物を干しています', dryIn: '洗濯物を取り込み済み',
    starsOn: 'ドーム開放・天体観測中', starsOff: '閉鎖中（{t}に開放）',
    wetSeat: '雨で濡れています', shelter: '{who}を雨宿り中', wetTree: '雨雫が落ちています', wetPlant: '雨を吸っています', petals: '桜吹雪が舞っています', wetLaundry: '雨のため取り込み済み', harbored: '雨天のため停泊中', windy: '海風で回転中', cloudy: '曇天・発電中 {n}%', dryHere: '外は雨でも中は快適',
  },
};
const fmt = (lang, k, v) => { const s = (STR[lang] || STR.en)[k] || STR.en[k] || k; return v ? s.replace(/\{(\w+)\}/g, (m, q) => (q in v ? v[q] : m)) : s; };

// Objects of a designed town (maps/designs/) come from its own art kit: o.kit is the piece, o.v its variant ("bakery/s/low").
const keyOf = o => {
  if (o.key) return o.key; // the app knows better, from where the object stands
  if (o.kit) { const v = /hotel/.test(o.v) ? 'hotel' : String(o.v || '').split('/')[0], k = 'k:' + o.kit + '/' + v; return CAT[k] ? k : 'k:' + o.kit; }
  if (o.t === 'b') return 'b:' + o.b.id;
  if (o.t === 'z') return 'z:' + o.id;
  if (o.t === 'c') return o.f === 'veh' ? 'c:veh/' + ((o.a && o.a.kind) || 'car') : 'c:' + o.f;
  return o.t + ':' + o.k;
};
const entry = o => CAT[keyOf(o)] || null;
const isBuilding = o => { const e = entry(o); return e ? e.building : o.t === 'b'; };

// ---------- live status ----------
const NIGHT_ON = 18 * 60, NIGHT_OFF = 6.5 * 60;
const isDark = m => m >= NIGHT_ON || m < NIGHT_OFF;
const within = (m, from, to) => (from <= to ? m >= from && m < to : m >= from || m < to);
const sunPct = m => { const h = m / 60; return h <= 6 || h >= 18.5 ? 0 : Math.round(Math.sin((h - 6) / 12.5 * Math.PI) * 100); };

function describe(o, ctx) {
  const lang = ctx.lang || 'en', e = entry(o) || { key: keyOf(o), building: o.t === 'b', en: (o.b && o.b.name) || 'Object', zh: '物品', ja: 'オブジェクト', cat: 'thing', beh: 'plain' };
  const L = (k, v) => fmt(lang, k, v), min = ctx.minute, tm = m => (ctx.time ? ctx.time(((m % 1440) + 1440) % 1440) : String(m));
  const call = (f, d) => { const v = ctx[f] ? ctx[f](o) : null; return v == null ? d : v; };
  const out = { key: e.key, building: e.building, name: call('title', null) || e[lang] || e.en, type: e[lang] || e.en, category: L(e.cat), place: call('place', ''), tone: 'idle', status: '', peopleLabel: '', people: [], note: '' };
  const near = e.building ? [] : call('near', []), still = near.filter(p => p.still), who = a => a.slice(0, 2).map(p => p.name).join(L('sep')) + (a.length > 2 ? ' +' + (a.length - 2) : '');
  const set = (tone, k, v) => { out.tone = tone; out.status = L(k, v); };
  const hours = (onK, offK) => within(min, e.from, e.to) ? set('on', onK, { t: tm(e.to) }) : set('off', offK, { t: tm(e.from) });
  const dark = isDark(min), sky = ctx.weather || '', wet = sky === 'rain';

  switch (e.beh) {
    case 'home': {
      const ten = call('tenants', []), inn = ten.filter(p => p.home);
      const off = ten.length ? null : call('timer', null);
      if (!ten.length) off != null ? set('idle', 'vacantLit', { t: tm(off) }) : set('off', 'vacant');
      else if (!inn.length) set('off', 'nobodyHome');
      else if (inn.every(p => p.asleep)) set('idle', 'allAsleep');
      else set('on', 'someHome', { n: inn.length, m: ten.length });
      out.peopleLabel = ten.length ? L('livesHere') : '';
      out.people = ten.map(p => ({ name: p.name, act: L(p.asleep ? 'isAsleep' : p.home ? 'isHome' : 'isOut') }));
      return out;
    }
    case 'open': hours('openTill', 'closedTill'); break;
    case 'always': set('on', 'openAlways'); break;
    case 'beacon': case 'lamp': dark ? set('on', 'lit', { t: tm(NIGHT_OFF) }) : set('off', 'unlit', { t: tm(NIGHT_ON) }); break;
    case 'stars': within(min, 20 * 60, 4 * 60) ? set('on', 'starsOn') : set('off', 'starsOff', { t: tm(20 * 60) }); break;
    case 'seat': case 'play': case 'use': still.length ? set('busy', 'usedBy', { who: who(still) }) : near.length ? set('on', 'passBy', { who: who(near) }) : set('idle', wet && e.beh !== 'use' ? 'wetSeat' : 'free'); break;
    case 'stall': hours('openTill', 'closedTill'); break;
    case 'stop': case 'run': hours('running', 'offDuty'); break;
    case 'duty': hours('staffed', 'unstaffed'); break;
    case 'works': hours('working', 'stopped'); break;
    case 'gate': hours('gateOpen', 'gateShut'); break;
    case 'tree': wet ? (still.length ? set('busy', 'shelter', { who: who(still) }) : set('on', 'wetTree')) : sky === 'sakura' && /sakura|blossom/.test(e.key) ? set('on', 'petals') : still.length && !dark ? set('busy', 'treeWho', { who: who(still) }) : set(dark ? 'off' : 'on', dark ? 'treeNight' : 'treeDay'); break;
    case 'flower': dark ? set('off', 'bloomNight') : set('on', 'bloomDay'); break;
    case 'plant': wet ? set('on', 'wetPlant') : dark ? set('off', 'plantNight') : set('on', 'plantDay'); break;
    case 'daylife': case 'nightlife': { const up = (e.beh === 'nightlife') === dark; up ? (near.length ? set('busy', 'watching', { who: who(near) }) : set('on', 'awake')) : set('off', 'napping'); break; }
    case 'den': dark ? set('off', 'napping') : set('on', 'awake'); break;
    case 'parked': set('idle', 'parked'); break;
    case 'moored': set('idle', 'moored'); break;
    case 'sail': wet && !dark ? set('idle', 'harbored') : dark ? set('off', 'anchored') : set('on', 'sailing'); break;
    case 'standby': set('on', 'standby'); break;
    case 'service': set('on', 'inService'); break;
    case 'wind': set('on', sky === 'breeze' ? 'windy' : 'turning'); break;
    case 'flow': set('on', 'water'); break;
    case 'clock': set('on', 'clock', { t: tm(min) }); break;
    case 'fountain': within(min, 360, 1380) ? set('on', 'flowing', { t: tm(1380) }) : set('off', 'dry', { t: tm(360) }); break;
    case 'fire': within(min, 1080, 60) ? set('on', 'burning', { t: tm(60) }) : set('off', 'embers', { t: tm(1080) }); break;
    case 'solar': { const grey = wet || sky === 'overcast', n = Math.round(sunPct(min) * (wet ? 0.2 : grey ? 0.45 : 1)); n ? set('on', grey ? 'cloudy' : 'solar', { n }) : set('off', 'solarOff'); break; }
    case 'kite': dark ? set('off', 'kiteDown') : set('on', 'kite'); break;
    case 'laundry': wet ? set('off', 'wetLaundry') : dark ? set('off', 'dryIn') : set('on', 'dryOut'); break;
    case 'sale': set('on', 'sale'); break;
    case 'sold': set('off', 'sold'); break;
    case 'news': { const n = ctx.news ? ctx.news() : ''; set(n ? 'on' : 'idle', n ? 'latest' : 'noNews'); out.note = n || ''; break; }
    default: set('idle', near.length ? 'passBy' : 'still', { who: who(near) });
  }
  if (e.building) {
    out.people = call('here', []);
    out.peopleLabel = out.people.length ? L('hereNow') : '';
    if (wet && out.people.length && out.tone === 'on') out.note = L('dryHere');
    if (!out.people.length) { const l = call('last', null); out.note = L('noneHere') + (l ? '\n' + L('last', { name: l.name, t: l.time }) : ''); }
  } else {
    out.people = near;
    out.peopleLabel = near.length ? L('beside') : '';
    if (!near.length && !out.note) out.note = L('noneNear');
  }
  return out;
}

// ---------- geometry ----------
const iso = (x, y) => [(x - y) * 32, (x + y) * 16];
// Where the map has height, an object stands o.z pixels above sea level, and a bridge (z0, z1) may slope along its axis.
function footprint(o) {
  const up = (x, y) => (o.z0 == null ? o.z || 0 : o.z0 + (o.z1 - o.z0) * (/\/y/.test(o.v) ? y - o.y : x - o.x));
  return [[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]].map(([x, y]) => { const p = iso(x, y); return [p[0], p[1] - up(x, y)]; });
}
const distTo = (o, x, y) => Math.hypot(Math.max(o.x - x, 0, x - (o.x + o.w - 1)), Math.max(o.y - y, 0, y - (o.y + o.h - 1))); // tiles from a footprint
function inPrism(o, wx, wy) { // inside the silhouette of the object's box: its footprint pulled up to its height
  const [a, b, c, d] = footprint(o), tall = Math.max(6, a[1] - o.bb[1] - 18);
  if (wx < d[0] || wx > b[0]) return false;
  const lerpY = (p, q) => p[1] + (q[1] - p[1]) * ((wx - p[0]) / ((q[0] - p[0]) || 1e-9));
  const low = wx <= c[0] ? lerpY(d, c) : lerpY(c, b), top = (wx <= a[0] ? lerpY(d, a) : lerpY(a, b)) - tall;
  return wy >= top && wy <= low;
}

// Picking: every object whose box holds the point is drawn, front to back, into a tiny canvas around the cursor.
// Whatever paints the cursor's own pixel is what the viewer sees there, so it holds for any zoom, pan or drawing style.
const SIZE = 7, MID = 3;
let probe = null, probeOk = null;
function probeCtx() {
  if (probeOk === false) return null;
  if (!probe) {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
      probe = cv.getContext('2d', { willReadFrequently: true });
      probe.setTransform(1, 0, 0, 1, 0, 0); probe.fillStyle = '#fff'; probe.fillRect(0, 0, SIZE, SIZE);
      const d = probe.getImageData(0, 0, SIZE, SIZE).data; probeOk = d.length === SIZE * SIZE * 4 && d[3] === 255;
    } catch (err) { probeOk = false; }
  }
  return probeOk ? probe : null;
}
function paints(W, g, o, wx, wy, k) { // 2: paints the cursor's pixel, 1: paints right beside it, 0: neither
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, SIZE, SIZE);
  g.setTransform(k, 0, 0, k, MID + 0.5 - wx * k, MID + 0.5 - wy * k);
  g.save(); W.drawObj(g, o); g.restore();
  const d = g.getImageData(0, 0, SIZE, SIZE).data; // shadows are faint (alpha about 56), so they never count
  if (d[(MID * SIZE + MID) * 4 + 3] > 110) return 2;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 150) return 1;
  return 0;
}
function pick(W, wx, wy, zoom) {
  const k = Math.max(0.2, Math.min(2, zoom || 1)), pad = 4 / k, list = [];
  const tile = W.pick ? W.pick(wx, wy) : null, front = tile ? tile[0] + tile[1] : -1; // the ground seen here: a hill hides what stands behind it
  for (const ch of W.CHUNKS) {
    if (!ch.objs.length || wx < ch.bb[0] - pad || wx > ch.bb[2] + pad || wy < ch.bb[1] - pad || wy > ch.bb[3] + pad) continue;
    for (const o of ch.objs) if (o.t !== 'r' && !o.skip && !(o.nd < front) && wx >= o.bb[0] - pad && wx <= o.bb[2] + pad && wy >= o.bb[1] - pad && wy <= o.bb[3] + pad) list.push(o);
  }
  list.sort((a, b) => b.s - a.s);
  const g = probeCtx();
  if (!g) return list.find(o => inPrism(o, wx, wy)) || null;
  let close = null;
  for (const o of list) { const r = paints(W, g, o, wx, wy, k); if (r === 2) return o; if (r === 1 && !close) close = o; }
  return close;
}
return { CAT, STR, keyOf, entry, isBuilding, describe, pick, footprint, distTo, isDark, inPrism, within };
})();
