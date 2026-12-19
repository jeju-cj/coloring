// 카테고리와 도안 목록
// 새 도안 추가: dojan.js 에 SVG를 넣고, 아래 해당 카테고리 items 에 { id, name } 한 줄을 넣어요.
// 새 카테고리 추가: 아래 목록에 { id, name, items } 묶음을 하나 더 넣으면 첫 화면에 "○○ 그리기"가 생겨요.
'use strict';
const CATALOG = [
  {
    id: 'jeju', name: '제주', desc: '돌하르방, 귤, 바다, 동백꽃',
    items: [
      { id: 'hareubang', name: '돌하르방과 귤밭' },
      { id: 'tangerine', name: '귤과 귤 단면' },
      { id: 'seongsan', name: '성산일출봉과 유채꽃' },
      { id: 'haenyeo', name: '해녀와 바다' },
      { id: 'camellia', name: '동백꽃과 동박새' },
      { id: 'dolphin', name: '돌고래와 등대' },
    ],
  },
];
