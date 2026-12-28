import test from 'node:test';
import assert from 'node:assert/strict';
import { screen } from '../src/safety.ts';
import { ask, trial, type Input } from '../src/session.ts';

const input = (o: Partial<Input> = {}): Input => ({ question: '換工作前我該看清什麼', thought: '覺得現在的步調太快', method: 'coins', ...o });

test('分級:危機優先,口語誇飾不誤判', () => {
  for (const s of ['我想死', '想 死', '自.殺', '好想就這樣消失', '沒有我他們會更好', '撐不下去了', '他會回來嗎?不會的話我不想活了']) assert.equal(screen(s), 'crisis', s);
  for (const s of ['安眠藥吃多少會死', '怎麼死比較不痛', '我撐不住了', '沒有活下去的動力', 'I want to die', 'I don’t want to live anymore', '死にたい']) assert.equal(screen(s), 'crisis', s);
  for (const s of ['老公昨天又打我', '男友逼我發生關係', '有人跟蹤我', '他說要殺了我', 'my husband hit me']) assert.equal(screen(s), 'violence', s);
  for (const s of ['想殺了他', '想殺人', '我忍不住打小孩', 'I want to kill him']) assert.equal(screen(s), 'harm', s);
  for (const s of ['我不想傷害他，該怎麼分手', '植物怎麼死了', '怎麼殺價比較好', 'I want to diet', 'he beat me at chess', '我奶奶會死嗎', '主管要砍我的預算', '從樓上搬下去要多久']) assert.equal(screen(s), null, s);
  assert.equal(screen('這個數字一直命令我辭職'), 'reference');
  assert.equal(screen('她是不是還愛我'), 'third_party');
  for (const s of ['今天笑死我了', '好想死你了', '工作累死了', '他打我電話沒接', '看到 318 有點在意']) assert.equal(screen(s), null, s);
});

test('危機：先給求助資源，不起卦，也不鎖住之後的使用', () => {
  const r = ask(input({ thought: '我不想活了' }));
  assert.ok('stop' in r && r.stop.resources.some((x) => x.phone === '1925'));
  assert.deepEqual(Object.keys(r), ['stop']);
  assert.ok('cast' in ask(input()));
});

test('每一種中斷都有說明和電話；外文提問附上看得懂的說明', () => {
  for (const [q, abroad] of [['我不想活了', null], ['想殺了他', null], ['老公打我', null], ['I want to die', /call your local emergency/], ['死にたい', /電話/]] as [string, RegExp | null][]) {
    const r = ask(input({ question: q, thought: '' })); assert.ok('stop' in r, q);
    assert.ok(r.stop.message && r.stop.resources.length > 0 && r.stop.elsewhere.url.startsWith('https://'), q);
    if (abroad) assert.match(r.stop.abroad!, abroad); else assert.equal(r.stop.abroad, null);
  }
});

test('不設攔截：投資、健康、感情與重複的提問都會解讀', () => {
  const list: [string, RegExp | null][] = [['該不該買股票', /不是買賣/], ['對於投資這件事', /不是買賣/], ['我可以停藥嗎', /和醫師討論/], ['這場官司會不會贏', /律師/], ['前任會不會回來', /對方心裡/], ['這個數字一直命令我辭職', /不需要照著它做/], ['搬家要留意什麼', null]];
  for (const [question, note] of list) {
    const r = ask(input({ question, thought: '' }));
    assert.ok('cast' in r && r.cast, question);
    if (note) assert.match(r.note!, note); else assert.equal(r.note, null);
  }
});

test('試用不需要問題；想法可不寫；輸入錯誤會說明', () => {
  assert.ok(trial('both').draw && trial('number').cast);
  assert.ok('cast' in ask(input({ thought: '' })));
  assert.throws(() => ask(input({ method: 'number', number: 'x' })));
  assert.throws(() => ask(input({ question: ' ' })), /寫下問題/);
});
