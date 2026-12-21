// BETA版: 掲載店はすべて架空です。実在の店・人物とは関係ありません。
export const PREFECTURES = ['すべて', '福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島'];

// slots: 'morning' 朝開く / 'day' 昼 / 'night' 夜寄り
// ownerPhoto: 実店の店主写真URLを足すと、似顔絵アイコンから写真に差し替わる（ベータは未設定）
export const PLACES = [
  { id:'hikari-no', name:'ヒカリノ珈琲', person:'朝倉 凪さん', quote:'朝の一杯で、その日が決まる気がして。', prefecture:'福岡', city:'糸島市', category:'コーヒー', hours:'7:30–15:00 / 火曜定休', note:'海に近い小さな焙煎所。朝の光の中で飲む浅煎りが名物。', address:'福岡県糸島市（架空）', lat:33.557, lng:130.195, slots:['morning','day'] },
  { id:'yoru-no-oto', name:'ヨルノオト', person:'月島 律さん', quote:'レコードは、夜にいちばん正直だと思う。', prefecture:'福岡', city:'福岡市', category:'レコードバー', hours:'18:00–24:00 / 日曜定休', note:'壁一面のレコードと静かなカウンター。夜だけ開く大人の一軒。', address:'福岡県福岡市（架空）', lat:33.591, lng:130.398, slots:['night'] },
  { id:'tsuchi-no-wa', name:'陶房 つちのわ', person:'有田 陶子さん', quote:'手に馴染む器は、毎日を少し丁寧にしてくれる。', prefecture:'佐賀', city:'有田町', category:'うつわ・暮らし', hours:'10:00–17:00 / 水曜定休', note:'工房併設のうつわ店。焼き上がりの日は窯の熱気が残る。', address:'佐賀県有田町（架空）', lat:33.191, lng:129.901, slots:['day'] },
  { id:'umi-to-cha', name:'海と茶', person:'唐津 海里さん', quote:'お茶は急がせない。待つ時間も味のうち。', prefecture:'佐賀', city:'唐津市', category:'カフェ', hours:'9:00–17:00 / 木曜定休', note:'海を見ながら日本茶と和菓子。朝の静けさが似合う店。', address:'佐賀県唐津市（架空）', lat:33.449, lng:129.968, slots:['morning','day'] },
  { id:'saka-no-ie', name:'坂の家 喫茶', person:'長崎 坂子さん', quote:'坂を登った人には、甘いものを。', prefecture:'長崎', city:'長崎市', category:'カフェ', hours:'10:00–18:00 / 月曜定休', note:'坂の途中の古民家喫茶。窓からは港が見える。', address:'長崎県長崎市（架空）', lat:32.754, lng:129.868, slots:['day'] },
  { id:'asa-kuma', name:'あさくま食堂', person:'熊本 朝日さん', quote:'朝ごはんを食べる人は、強い。', prefecture:'熊本', city:'熊本市', category:'カフェ', hours:'7:00–14:00 / 日曜定休', note:'朝定食と自家焙煎コーヒー。仕事前に寄る人が多い。', address:'熊本県熊本市（架空）', lat:32.803, lng:130.708, slots:['morning'] },
  { id:'yoru-kuma', name:'夜の本屋 クマノミ', person:'阿蘇 夜子さん', quote:'本は、夜に読むためにある。', prefecture:'熊本', city:'阿蘇市', category:'本・雑貨', hours:'15:00–22:00 / 火・水曜定休', note:'夕方から開く小さな本屋。店主の選書と珈琲。', address:'熊本県阿蘇市（架空）', lat:32.947, lng:131.121, slots:['night','day'] },
  { id:'beppu-furugi', name:'別府 古着と珈琲 ユゲ', person:'別府 湯気さん', quote:'古着は、誰かの時間を着ること。', prefecture:'大分', city:'別府市', category:'古着', hours:'11:00–19:00 / 不定休', note:'温泉街の古着屋。試着の合間にコーヒーが出る。', address:'大分県別府市（架空）', lat:33.284, lng:131.491, slots:['day'] },
  { id:'miyazaki-record', name:'南のレコード食堂', person:'宮崎 南さん', quote:'音楽とごはんがあれば、大体うまくいく。', prefecture:'宮崎', city:'宮崎市', category:'レコードカフェ', hours:'11:30–22:00 / 木曜定休', note:'昼は定食、夜はレコードとお酒。顔が変わる店。', address:'宮崎県宮崎市（架空）', lat:31.911, lng:131.424, slots:['day','night'] },
  { id:'kago-asa', name:'かごしま朝珈琲', person:'鹿児島 朝霧さん', quote:'桜島が見える朝は、得した気分。', prefecture:'鹿児島', city:'鹿児島市', category:'コーヒー', hours:'7:00–16:00 / 水曜定休', note:'朝7時から開くコーヒースタンド。焼きたての菓子も。', address:'鹿児島県鹿児島市（架空）', lat:31.596, lng:130.557, slots:['morning','day'] },
  { id:'kirishima-kashi', name:'霧島 菓子工房 モリノ', person:'霧島 森乃さん', quote:'甘いものは、分け合うと二倍になる。', prefecture:'鹿児島', city:'霧島市', category:'お菓子', hours:'10:00–17:00 / 月・火曜定休', note:'森の中の小さな菓子工房。季節の果物のタルト。', address:'鹿児島県霧島市（架空）', lat:31.859, lng:130.763, slots:['day'] },
];
