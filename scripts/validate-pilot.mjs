// 実店1軒パイロットの受け入れ検証。
// テンプレートが必須項目を全部持つこと、公開データへ実店が混入していないことを守る。
import { readFileSync } from 'node:fs';
import { PLACES } from '../src/data.js';

const pilot = JSON.parse(readFileSync(new URL('../docs/pilot-place.example.json', import.meta.url), 'utf8'));
const errors = [];
const required = ['id','name','person','quote','prefecture','city','category','hours','openHours','closedDays','temporaryClosure','note','address','lat','lng','access','parking','instagram','articleUrl','permission','photoCredit','photoScope','recommends','recommendNote','recommendPermission','day','voice','verifiedAt','slots','status'];
for (const field of required) if (!(field in pilot)) errors.push(`pilot template: ${field} がない`);
if (pilot.real !== true || pilot.status !== 'open') errors.push('pilot template: real:true / status:open の形で検証する');
if (!/掲載許可/.test(pilot.permission || '')) errors.push('pilot template: permission に掲載許可の記録欄がない');
if (!/使用範囲/.test(pilot.photoScope || '')) errors.push('pilot template: photoScope に使用範囲の記録欄がない');
if (!/掲載許可/.test(pilot.recommendPermission || '')) errors.push('pilot template: recommendPermission に許可の記録欄がない');
if (!/^\d{4}-\d{2}-\d{2}$/.test(pilot.verifiedAt || '')) errors.push('pilot template: verifiedAt は YYYY-MM-DD');
if (PLACES.some((place) => place.id === pilot.id)) errors.push('pilot template が公開データに入っている（実店追加は別途承認）');
if (PLACES.some((place) => place.real)) errors.push('公開データに実店が入っている（パイロット追加は別途承認）');
if (errors.length) { errors.forEach((e) => console.error('error:', e)); process.exit(1); }
console.log('validate-pilot: template OK（公開データは架空11店のまま）');
