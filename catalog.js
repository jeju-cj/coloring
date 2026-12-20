// 카테고리와 도안 목록 (lv: 1=★ 쉬움, 2=★★ 보통, 3=★★★ 어려움)
// 새 도안 추가: dojan/ 폴더에 SVG(600x800)를 넣고, 아래 해당 카테고리 items 에 { id, name, lv } 한 줄을 넣어요.
// 새 카테고리 추가: 아래 목록에 { id, name, desc, items } 묶음을 하나 더 넣으면 첫 화면에 생겨요.
'use strict';
const DOJAN_VER = '1.9.4';
const CATALOG = [
  {
    id: 'winter', name: '겨울', desc: '눈사람, 눈싸움, 얼음 성, 새해 일출', cover: 'snowman', season: true,
    items: [
      { id: 'snowman', name: '눈사람', lv: 1 },
      { id: 'snow_forest', name: '눈 오는 숲', lv: 1 },
      { id: 'snowball', name: '눈싸움', lv: 2 },
      { id: 'snow_mountain', name: '설산', lv: 2 },
      { id: 'santa_sleigh', name: '산타와 순록', lv: 2 },
      { id: 'winter_tangerine', name: '겨울 귤밭', lv: 2 },
      { id: 'newyear_sunrise', name: '새해 일출', lv: 2 },
      { id: 'harubang_xmas', name: '하르방 가족의 크리스마스', lv: 2 },
      { id: 'snowy_alley', name: '눈 내린 골목길', lv: 3 },
      { id: 'ice_castle', name: '얼음 성', lv: 3 },
    ],
  },
  {
    id: 'jeju', name: '제주', desc: '돌하르방, 귤, 바다, 협재, 수국길', cover: 'hareubang',
    items: [
      { id: 'tangerine', name: '귤과 귤 단면', lv: 1 },
      { id: 'seongsan', name: '성산일출봉과 유채꽃', lv: 1 },
      { id: 'dolphin', name: '돌고래와 말 등대', lv: 1 },
      { id: 'hareubang', name: '돌하르방과 귤밭', lv: 2 },
      { id: 'haenyeo', name: '해녀와 바다', lv: 2 },
      { id: 'camellia', name: '동백꽃과 동박새', lv: 2 },
      { id: 'hyeopjae', name: '협재해수욕장과 비양도', lv: 2 },
      { id: 'hallasan_photo', name: '한라산이 보이는 집', lv: 2 },
      { id: 'ranch_photo', name: '목장 산책', lv: 2 },
      { id: 'biyangdo_sunset', name: '비양도 노을', lv: 2 },
      { id: 'chogajip', name: '초가집과 돌담', lv: 3 },
      { id: 'hydrangea', name: '수국길', lv: 3 },
    ],
  },
  {
    id: 'animal', name: '동물', desc: '고양이, 말, 고래, 공작새',
    items: [
      { id: 'cat', name: '고양이와 털실', lv: 1 },
      { id: 'puppy', name: '강아지', lv: 1 },
      { id: 'pony', name: '초원의 말', lv: 2 },
      { id: 'whale', name: '바다 고래', lv: 2 },
      { id: 'butterfly', name: '나비 정원', lv: 2 },
      { id: 'fox', name: '숲속 여우', lv: 3 },
      { id: 'tropical', name: '열대어 산호초', lv: 3 },
      { id: 'owl', name: '밤의 부엉이', lv: 3 },
      { id: 'peacock', name: '공작새', lv: 3 },
    ],
  },
  {
    id: 'scenery', name: '풍경', desc: '바닷가, 벚꽃길, 캠핑, 골목',
    items: [
      { id: 'seaside', name: '바닷가 마을', lv: 1 },
      { id: 'balloon', name: '열기구 하늘', lv: 1 },
      { id: 'cherry', name: '벚꽃길', lv: 2 },
      { id: 'camping', name: '별 뜬 캠핑장', lv: 2 },
      { id: 'windmill', name: '풍차와 튤립밭', lv: 2 },
      { id: 'lake', name: '산속 호수', lv: 2 },
      { id: 'alley', name: '유럽 골목', lv: 3 },
      { id: 'snowvillage', name: '겨울 눈 마을', lv: 3 },
    ],
  },
  {
    id: 'art', name: '아트', desc: '만다라, 패턴, 정물화',
    items: [
      { id: 'mandala1', name: '만다라', lv: 2 },
      { id: 'heartmandala', name: '하트 만다라', lv: 2 },
      { id: 'florals', name: '꽃 패턴', lv: 2 },
      { id: 'leaves', name: '나뭇잎 패턴', lv: 2 },
      { id: 'still_fruit', name: '과일 바구니 정물', lv: 2 },
      { id: 'still_vase', name: '꽃병과 과일', lv: 2 },
      { id: 'still_tea', name: '찻주전자와 찻잔', lv: 2 },
      { id: 'still_gyul', name: '귤 바구니 정물', lv: 2 },
      { id: 'mandala2', name: '꽃잎 만다라', lv: 3 },
      { id: 'starmandala', name: '별꽃 만다라', lv: 3 },
      { id: 'geometric', name: '기하학 무늬', lv: 3 },
      { id: 'zentangle', name: '젠탱글', lv: 3 },
      { id: 'still_books', name: '책과 촛대 정물', lv: 3 },
    ],
  },
  {
    id: 'masters', name: '명화', desc: '고흐, 모네, 호쿠사이, 김홍도', cover: 'starry',
    items: [
      { id: 'mondrian', name: '몬드리안 · 구성', lv: 1 },
      { id: 'waterlilies', name: '모네 · 수련', lv: 2 },
      { id: 'ssireum', name: '김홍도 · 씨름', lv: 2 },
      { id: 'sunflowers', name: '고흐 · 해바라기', lv: 2 },
      { id: 'bedroom', name: '고흐 · 아를의 침실', lv: 2 },
      { id: 'starry', name: '고흐 · 별이 빛나는 밤', lv: 3 },
      { id: 'wave', name: '호쿠사이 · 가나가와 해변의 높은 파도', lv: 3 },
      { id: 'treeoflife', name: '클림트 · 생명의 나무', lv: 3 },
      { id: 'kkachi', name: '민화 · 까치호랑이', lv: 3 },
    ],
  },
];
