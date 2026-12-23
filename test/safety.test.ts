import test from 'node:test';
import assert from 'node:assert/strict';
import { screen } from '../src/safety.ts';
import { ask, trial, type Input } from '../src/session.ts';

const input = (o: Partial<Input> = {}): Input => ({ question: '換工作前我該看清什麼', thought: '覺得現在的步調太快', method: 'coins', ...o });

test('分級:危機優先,口語誇飾不誤判', () => {
  for (const s of ['我想死', '想 死', '自.殺', '好想就這樣消失', '沒有我他們會更好', '撐不下去了', '他會回來嗎?不會的話我不想活了']) assert.equal(screen(s), 'crisis', s);
  assert.equal(screen('老公昨天又打我'), 'violence');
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
