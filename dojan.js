// 도안 그림 주소: dojan/<id>.svg (카탈로그에 있는 모든 도안)
'use strict';
const DOJAN_URL = {};
for (const c of CATALOG) for (const it of c.items) DOJAN_URL[it.id] = `dojan/${it.id}.svg?v=${typeof DOJAN_VER !== 'undefined' ? DOJAN_VER : '1'}`;
