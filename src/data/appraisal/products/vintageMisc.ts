// 古着のいろいろ：スターターのチームジャケット、レザージャケット、レーシング、ロリータ、
// 古着Tのボディ（タグ）メーカー、スタジャンのメーカー、スケートT。書式は index.ts の説明どおり。
const team = (prefix: string, names: string[], suffix: string): string => names.map((n) => `${prefix} ${n} ${suffix}`).join(';');

const NBA = ['Atlanta Hawks', 'Boston Celtics', 'Charlotte Hornets', 'Chicago Bulls', 'Cleveland Cavaliers', 'Dallas Mavericks', 'Denver Nuggets', 'Detroit Pistons', 'Golden State Warriors', 'Houston Rockets', 'Indiana Pacers', 'LA Clippers', 'LA Lakers', 'Miami Heat', 'Milwaukee Bucks', 'Minnesota Timberwolves', 'New Jersey Nets', 'New York Knicks', 'Orlando Magic', 'Philadelphia 76ers', 'Phoenix Suns', 'Portland Trail Blazers', 'Sacramento Kings', 'San Antonio Spurs', 'Seattle SuperSonics', 'Toronto Raptors', 'Utah Jazz', 'Vancouver Grizzlies', 'Washington Bullets'];
const NFL = ['Arizona Cardinals', 'Atlanta Falcons', 'Buffalo Bills', 'Carolina Panthers', 'Chicago Bears', 'Cincinnati Bengals', 'Cleveland Browns', 'Dallas Cowboys', 'Denver Broncos', 'Detroit Lions', 'Green Bay Packers', 'Houston Oilers', 'Indianapolis Colts', 'Jacksonville Jaguars', 'Kansas City Chiefs', 'Los Angeles Raiders', 'Los Angeles Rams', 'Miami Dolphins', 'Minnesota Vikings', 'New England Patriots', 'New Orleans Saints', 'New York Giants', 'New York Jets', 'Philadelphia Eagles', 'Pittsburgh Steelers', 'San Diego Chargers', 'San Francisco 49ers', 'Seattle Seahawks', 'Tampa Bay Buccaneers', 'Washington Redskins'];
const MLB = ['Atlanta Braves', 'Baltimore Orioles', 'Boston Red Sox', 'California Angels', 'Chicago Cubs', 'Chicago White Sox', 'Cincinnati Reds', 'Cleveland Indians', 'Colorado Rockies', 'Detroit Tigers', 'Florida Marlins', 'Houston Astros', 'Kansas City Royals', 'Los Angeles Dodgers', 'Milwaukee Brewers', 'Minnesota Twins', 'Montreal Expos', 'New York Mets', 'New York Yankees', 'Oakland Athletics', 'Philadelphia Phillies', 'Pittsburgh Pirates', 'San Diego Padres', 'San Francisco Giants', 'Seattle Mariners', 'St. Louis Cardinals', 'Texas Rangers', 'Toronto Blue Jays'];
const NHL = ['Boston Bruins', 'Buffalo Sabres', 'Calgary Flames', 'Chicago Blackhawks', 'Colorado Avalanche', 'Dallas Stars', 'Detroit Red Wings', 'Edmonton Oilers', 'Florida Panthers', 'Hartford Whalers', 'Los Angeles Kings', 'Mighty Ducks of Anaheim', 'Minnesota North Stars', 'Montreal Canadiens', 'New Jersey Devils', 'New York Islanders', 'New York Rangers', 'Ottawa Senators', 'Philadelphia Flyers', 'Pittsburgh Penguins', 'Quebec Nordiques', 'San Jose Sharks', 'St. Louis Blues', 'Tampa Bay Lightning', 'Toronto Maple Leafs', 'Vancouver Canucks', 'Washington Capitals', 'Winnipeg Jets'];

export const G_VINTAGE_MISC: string[] = [
  `Starter|ジャケット|1980s〜1990s|2|スターターのチームジャケット（NBA・中綿のプルオーバー・サテン）|${team('Starter', NBA, 'Jacket')}`,
  `Starter|ジャケット|1980s〜1990s|1.8|スターターのチームジャケット（NFL）|${team('Starter', NFL, 'Jacket')}`,
  `Starter|ジャケット|1980s〜1990s|1.7|スターターのチームジャケット（MLB）|${team('Starter', MLB, 'Jacket')}`,
  `Starter|ジャケット|1980s〜1990s|1.6|スターターのチームジャケット（NHL）|${team('Starter', NHL, 'Jacket')}`,
  'Starter|その他|1980s〜1990s|1.4|スターターの形|Pullover Jacket/プルオーバー;Half Zip Jacket;Satin Jacket/サテンジャケット;Puffer Jacket;Snapback Cap/スナップバック;Breakaway Pants;Triple Logo;Starter Black Label',
  'Chalk Line|ジャケット|1980s〜1990s|1.8|チョークラインのチームジャケット|Fanimation Jacket/ファニメーション;Pullover Anorak;Satin Jacket;NFL Fanimation;NBA Fanimation',
  'SWINGSTER|ジャケット|1970s〜1990s|1.5|スウィングスターの定番|Satin Jacket;Coach Jacket;Team Jacket',
  'DeLONG|ジャケット|1950s〜現在|1.6|デロングのスタジャン|Award Jacket/アワードジャケット;Varsity Jacket/スタジャン;Leather Sleeve Varsity;Chenille Patch',
  'BUTWIN|ジャケット|1950s〜1990s|1.6|バトウィンのスタジャン|Varsity Jacket;Award Jacket;Satin Jacket',
  'HOLLOWAY|ジャケット|1960s〜現在|1.4|ホロウェイのスタジャン|Varsity Jacket;Coach Jacket;Team Jacket',
  'FELCO|ジャケット|1950s〜1980s|1.4|フェルコのスタジャン|Varsity Jacket;Award Jacket',
  'DEHEN|ジャケット|1920〜現在|1.6|ディーエンの定番|Varsity Jacket;Letterman Sweater;Cardigan;Mackinaw',
  'SKOOKUM|ジャケット|1990s〜現在|1.6|スクーカムの定番|Varsity Jacket;Wool Jacket',
  'SCREEN STARS|Tシャツ|1970s〜1990s|1.2|スクリーンスターズ（古着Tのボディ）|Screen Stars Best;Screen Stars 50-50;Screen Stars 100% Cotton;Screen Stars Made in USA',
  'Hanes|Tシャツ|1970s〜現在|1.1|ヘインズ（古着Tのボディ）|Hanes Beefy-T/ビーフィー;Hanes 50-50;Hanes Fifty-Fifty;Hanes Heavyweight;Hanes Her Way',
  'Fruit of the Loom|Tシャツ|1970s〜現在|1.1|フルーツオブザルーム（古着Tのボディ）|Fruit of the Loom Best;Fruit of the Loom Heavy Cotton;Fruit of the Loom 50-50;Fruit of the Loom Made in USA',
  'BROCKUM|Tシャツ|1980s〜1990s|1.6|ブロッカム（ツアーTの公式ボディ）|Brockum Tour Tee;Brockum Rolling Stones;Brockum 1990s',
  'WINTERLAND|Tシャツ|1980s〜1990s|1.6|ウィンターランド（ツアーTの公式ボディ）|Winterland Tour Tee;Winterland Grateful Dead',
  'TULTEX|Tシャツ|1970s〜1990s|1.1|タルテックス（スウェット・T）|Tultex Sweatshirt;Tultex Tee',
  'ONEITA|Tシャツ|1970s〜1990s|1.1|オニータ（古着Tのボディ）|Oneita Power-T',
  'JERZEES|Tシャツ|1980s〜現在|1|ジャージーズ（古着Tのボディ）|Jerzees Sweatshirt;Jerzees 50-50',
  'SALEM SPORTSWEAR|Tシャツ|1980s〜1990s|1.4|セーラムのチームもの|Salem NFL;Salem NBA;Salem MLB;Salem Big Print',
  'LOGO 7|Tシャツ|1980s〜1990s|1.3|ロゴセブンのチームもの|Logo 7 NFL;Logo 7 NBA;Logo 7 Sweatshirt',
  'NUTMEG MILLS|Tシャツ|1980s〜1990s|1.3|ナツメグのチームもの|Nutmeg NFL;Nutmeg Sweatshirt;Nutmeg Big Print',
  'Velva Sheen|Tシャツ|1960s〜1990s|1.3|ベルバシーンの定番|Velva Sheen Disney;Velva Sheen College;Velva Sheen Rolled Sleeve',
  'Russell Athletic|その他|1960s〜1990s|1.4|ラッセルの定番（金タグ・USA製は高値）|Russell 金タグ/Gold Tag;Russell High Cotton;Russell Sweatshirt;Russell Football Jersey;Russell Athletic Pro Cotton',
  'Champion|その他|1950s〜現在|1.6|チャンピオンのタグの年代（リバースウィーブ）|Running Man Tag/ランタグ;単色タグ;Blue Bar Tag/青単;Red Tag/赤単;Tricolor Tag/トリコタグ;刺繍タグ;Reverse Weave 70s;Reverse Weave 80s;Reverse Weave 90s;Champion T1011;Champion Product;Champion Warm Up',
  // ---------------- レザージャケット
  'SCHOTT|ジャケット|1913〜現在|1.4|ショットのレザー・コート|Perfecto 618/パーフェクト;One Star 613/ワンスター;Cafe Racer 641/カフェレーサー;740N Pea Coat/ピーコート;Schott Bros 1950s Perfecto;Schott Made in USA',
  'VANSON|ジャケット|1974〜現在|1.4|バンソンの定番|Model B;C2;TJV;ENF/Enfield;Vanson Racing',
  'Lewis Leathers|ジャケット|1892〜現在|1.5|ルイスレザーの定番|Lightning 391/ライトニング;Cyclone 441/サイクロン;Dominator/ドミネーター;Super Monza;Corsair;Bronx;Aviakit',
  'LANGLITZ LEATHERS|ジャケット|1947〜現在|1.6|ラングリッツの定番|Columbia/コロンビア;Cascade/カスケード',
  'BUCO|ジャケット|1930s〜1960s|1.8|ブコの定番（当時物は高値）|J-24;J-100;Buco Riders',
  'AERO LEATHER|ジャケット|1981〜現在|1.4|エアロレザーの定番|Highwayman/ハイウェイマン;Half Belt/ハーフベルト;A-2',
  'Belstaff|ジャケット|1924〜現在|1.3|ベルスタッフの定番|Trialmaster/トライアルマスター;Roadmaster/ロードマスター',
  'HARLEY-DAVIDSON|その他|1970s〜現在|1.4|ハーレーの服|AMF期 ヴィンテージ;Cycle Champ/サイクルチャンプ;ライダースジャケット;Motorclothes;Willie G;Eagle Logo Tee;Bar & Shield;ポケットT',
  // ---------------- レーシング
  'VINTAGE RACING|ジャケット|1970s〜2000s|1.6|レーシングチーム・スポンサー（ジャケット・T）|Marlboro Racing/マルボロレーシング;Marlboro McLaren Honda;Camel Lotus Honda;Rothmans Williams Renault;Rothmans Honda;Repsol Honda/レプソル;Lucky Strike Suzuki;Lucky Strike BAR Honda;Gauloises Yamaha;Marlboro Yamaha;JPS Lotus/John Player Special;West McLaren Mercedes;Benson & Hedges Jordan;Mild Seven Benetton/マイルドセブン;Mild Seven Renault;Canon Williams;Footwork Arrows;Tyrrell;Ligier Gitanes;Minardi;Jaguar Racing;Toyota F1;Honda Racing F1;Super Aguri;Red Bull Racing;Ferrari Marlboro;555 Subaru World Rally Team;Martini Racing/マルティニ;Gulf Racing/ガルフ;Castrol Toyota;Team Kawasaki;Tech21 Yamaha;Yoshimura/ヨシムラ;Moriwaki/モリワキ;HKS;NISMO/ニスモ;MUGEN/無限;Spoon Sports;TRD;STI;Ralliart;MOMO;Sparco;OMP;Bridgestone Racing;Michelin Bibendum;Goodyear;Pirelli;STP;Champion Spark Plugs;Valvoline;Pennzoil;Quaker State;Mobil 1;Shell Racing;Texaco;NASCAR Winston Cup;Dale Earnhardt GM Goodwrench;Jeff Gordon DuPont;Indy Car;JH Design',
  // ---------------- ロリータ
  'Angelic Pretty|その他|1979〜現在|1.4|アンジェリックプリティの有名な柄（JSK・OP）|Dream Marine;Melty Cream Donut;Sugary Carnival;Wonder Cookie;Milky Planet;Day Dream Carnival;Toy Parade;Strawberry Whip;Sweet Cream House;Cotton Candy Shop;Fancy Paper Doll;Little Bear\'s Cafe;Magical Etoile;Holy Lantern;Misty Sky;Fantastic Dolly;Jelly Candy Toys;Sugar Dream Dome;Moco Moco Bunnys;ジャンパースカート/JSK;ワンピース/OP;ブラウス;ヘッドドレス;カチューシャ',
  'BABY THE STARS SHINE BRIGHT|その他|1988〜現在|1.3|ベイビーの定番|ジャンパースカート/JSK;ワンピース/OP;ブラウス;ヘッドドレス;ボンネット;うさくみゃちゃん;リボン バッグ;ドロワーズ;パニエ',
  'ALICE and the PIRATES|その他|2004〜現在|1.3|アリスアンドザパイレーツの定番|ジャケット;ベスト;ジャンパースカート;ワンピース;ブラウス;トリコーン/三角帽',
  'Innocent World|その他|1998〜現在|1.3|イノセントワールドの定番|ジャンパースカート/JSK;ワンピース/OP;ブラウス;ヘッドドレス;ボレロ',
  'Metamorphose temps de fille|その他|1993〜現在|1.3|メタモルフォーゼの定番|ジャンパースカート;ワンピース;ブラウス;ヘッドドレス;ニーハイ',
  'Victorian maiden|その他|1988〜現在|1.4|ヴィクトリアンメイデンの定番|ワンピース;ブラウス;ジャンパースカート;ヘッドドレス',
  'Moi-meme-Moitie|その他|1999〜現在|1.5|モワメームモワティエの定番|Iron Gate/アイアンゲート;ジャンパースカート;ワンピース;ブラウス;ヘッドドレス;ボンネット',
  'h.NAOTO|その他|2000〜現在|1.2|エイチナオトの定番|Frill;Steam;Blood;h.NAOTO パーカー;h.ANSWER',
  'Jane Marple|その他|1985〜現在|1.2|ジェーンマープルの定番|Dans le salon;ワンピース;ブラウス;ジャンパースカート;ストラップシューズ',
  'PINK HOUSE|その他|1973〜現在|1.2|ピンクハウスの定番|ワンピース;スカート;ブラウス;ジャンパースカート;Karl Helmut/カールヘルム',
  'Emily Temple cute|その他|1998〜現在|1.1|エミリーテンプルキュートの定番|ワンピース;ジャンパースカート;ブラウス;バッグ',
  'Mary Magdalene|その他|1996〜現在|1.3|マリーマグダレンの定番|ワンピース;ジャンパースカート;ブラウス;ヘッドドレス',
  // ---------------- スケートT（追加）
  'VINTAGE SKATE|Tシャツ|1980s〜1990s|1.7|スケートの有名なグラフィック|Powell Peralta Ripper;Powell Peralta Skull and Sword;Powell Peralta Rat Bones;Santa Cruz Jason Jessee;Santa Cruz Rob Roskopp;Vision Gator;Vision Psycho Stick;Zorlac Pushead;Thrasher Skate and Destroy;Independent Truck Co. Cross;Spitfire Bighead;Toy Machine Monster;Hook-Ups;Alien Workshop Visitor;Girl OG;Chocolate Chunk;Blind Reaper;World Industries Devil Man/デビルマン;World Industries Flame Boy;H-Street;SMA Natas Panther;Santa Monica Airlines;Dogtown Cross;Sims;G&S;Alva;Variflex;Schmitt Stix;Tracker;Gullwing;Bones Swiss;Shorty\'s;Element;Flip;Birdhouse;Plan B Team;101;Stereo;Real Skateboards;Anti Hero;Krooked;Foundation;Zero Skull',
];
