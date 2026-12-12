import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons, getUnit, initialPage, actOnPage, learningCounts, resumeLearning, resolveLearning,
  nextPractice, validLearning, newLearning } from '../js/learn.js';
import * as Store from '../js/store.js';

const disk=new Map();
const fake={
  getItem:key=>disk.get(key)??null, setItem:(key,value)=>disk.set(key,value), removeItem:key=>disk.delete(key)
};
Object.defineProperty(globalThis,'localStorage',{value:fake,configurable:true});

test('入门与实练的 70 个页面可分别定位，错误地址不落到无关课程',()=>{
  const empty=newLearning();
  const ids=[...lessons.map(l=>l.id),...Array.from({length:64},(_,i)=>'practice/'+(i+1))];
  assert.equal(new Set(ids).size,70);
  for (const id of ids) {
    assert.equal(resolveLearning('learn/'+id,empty),id);
    const unit=getUnit(id);
    assert.equal(unit.id,id);
    assert.equal(initialPage(unit).passed,false);
    assert.equal(actOnPage(unit,initialPage(unit),'no-such-action'),null);
  }
  assert.equal(resolveLearning('learn',empty),'yin-yang');
  assert.equal(resolveLearning('learn/practice',empty),'practice');
  for(const path of ['learn/wrong','learn/constructor','learn/practice/0','learn/practice/65',
    'learn/practice/01','learn/practice/53/1','learn//3','learn/trigrams?from=1']) {
    assert.equal(resolveLearning(path,empty),null,path);
  }
});

test('旧 v1 档案保留原数据，入门进度参与预览、合并、撤回和跨设备替换',()=>{
  const legacy={version:1,createdAt:100,explicitCards:true,lesson:{last:{num:63,pos:1,at:500},review:null},
    lineNotes:{'63:0':'初九原批注'},excerpts:['63:0'],progress:{'63':'reading'},cards:{63:{last:200,next:9700,step:2,reps:2,lapses:0}}};
  disk.clear();
  disk.set('yixiang.v1',JSON.stringify(legacy));
  assert.deepEqual(Store.init().learning,newLearning());
  const {learning,...original}=structuredClone(Store.get());
  assert.equal(Store.saveLearning('yin-yang',{step:1,value:'0',passed:false}),true);
  const prior=structuredClone(Store.get());
  assert.equal(Store.init().learning.pages['yin-yang'].value,'0');
  const imported={last:'practice/53',pages:{
    'yin-yang':{value:'1',step:2,passed:true,at:1},
    'practice/53':{value:'0',step:3,passed:true,at:Date.now()+10},
  }};
  const payload={learning:imported};
  const preview=Store.previewImport(payload);
  assert.deepEqual(preview.merged.learning,{lessons:1,practice:1});
  assert.deepEqual(Store.get(),prior);
  Store.importAll(payload,'merge');
  assert.equal(Store.get().learning.pages['yin-yang'].step,1);
  assert.equal(Store.get().learning.pages['yin-yang'].passed,true);
  assert.equal(resumeLearning(Store.get().learning),'practice/54');
  const once=structuredClone(Store.get());
  Store.importAll(Store.previousBackup(),'replace');
  assert.deepEqual(Store.get(),prior);
  Store.importAll(payload,'merge');
  Store.importAll(payload,'merge');
  assert.deepEqual(Store.get(),once);
  const restored=Store.exportAll();
  Store.resetAll();
  assert.deepEqual(Store.get().learning,newLearning());
  Store.importAll(restored,'replace');
  const {learning:course,...after}=Store.init();
  assert.deepEqual(after,original);
  assert.deepEqual(course,once.learning);
});

test('重做保留已完成标记，同一卦不重复累计，最后一卦完成后返回目录',()=>{
  const learn=newLearning();
  const unit=lessons[0];
  let intro=initialPage(unit);
  for (let i=0;i<2;i++) intro=actOnPage(unit,intro,'line-0');
  assert(intro.passed);
  learn.pages[unit.id]={...intro,at:1};
  learn.last=unit.id;
  assert.equal(resumeLearning(learn),'trigrams');
  const retry=actOnPage(unit,intro,'restart');
  assert.deepEqual(retry,{step:0,value:'1',passed:true});
  learn.pages[unit.id]={...retry,at:2};
  assert.equal(resumeLearning(learn),unit.id);
  for(let n=1;n<=64;n++) {
    const exercise=getUnit('practice/'+n);
    const [lower,upper,pos]=exercise.goals;
    let page=initialPage(exercise);
    for(const key of ['tri-'+lower,'tri-'+upper,'line-'+pos]) page=actOnPage(exercise,page,key);
    learn.pages[exercise.id]={...page,at:n+10};
    learn.last=exercise.id;
    assert(validLearning(learn));
    assert.equal(learningCounts(learn).practice,n);
    assert.equal(nextPractice(learn,n),n===64?'practice':'practice/'+(n+1));
  }
  assert.deepEqual(learningCounts(learn),{lessons:1,practice:64});
  assert.equal(resumeLearning(learn),'practice');
});

test('非法课程、进度或卦画不能写入当前档案，存储满时可在原步骤重试',t=>{
  Store.resetAll();
  Store.setLineNote(1,1,'保留的批注');
  const good={at:123,value:'101',step:1,passed:false};
  const before=structuredClone(Store.get()), raw=new Map(disk);
  for(const [id,change] of [
    ['oops',{}],['practice/65',{}],['trigrams',{step:-1}],['trigrams',{step:3}],
    ['trigrams',{step:2,passed:false}],['trigrams',{value:'10a'}],['change',{value:'6'}],
    ['positions',{value:'<a>'}],['texts',{value:'source'}],['practice/1',{step:3,value:'',passed:true}]
  ]){
    const page={...good,...change};
    assert.equal(Store.saveLearning(id,page),false);
    assert.throws(()=>Store.importAll({learning:{last:id,pages:{[id]:page}}},'merge'));
  }
  for(const learning of [null,[],{last:'trigrams',pages:{}},{last:null,pages:{trigrams:{...good,at:-1}}}]){
    assert.throws(()=>Store.previewImport({learning}));
  }
  assert.deepEqual(disk,raw);
  const set=fake.setItem;
  t.after(()=>{fake.setItem=set;});
  t.mock.method(console,'warn',()=>{});
  fake.setItem=()=>{throw new Error('quota');};
  assert.equal(Store.saveLearning('trigrams',good),false);
  assert.deepEqual(Store.get(),before);
  assert.deepEqual(disk,raw);
  fake.setItem=set;
  assert.equal(Store.saveLearning('trigrams',good),true);
  assert.equal(Store.init().learning.pages.trigrams.step,1);
});

test('两个窗口分别学课或写笔记，保留各自的进度',async()=>{
  Store.resetAll();
  const other=await import('../js/store.js?learning-in-another-window');
  other.init();
  assert.ok(Store.saveLearning('trigrams',{step:1,value:'101',passed:false}));
  assert.ok(other.setLineNote(53,0,'另一个窗口的笔记'));
  assert.ok(other.saveLearning('practice/53',{step:2,value:'',passed:false}));
  assert.ok(Store.saveLearning('trigrams',{step:2,value:'010',passed:true}));
  const current=other.latest();
  assert.deepEqual(current,Store.get());
  assert.equal(current.learning.pages['practice/53'].step,2);
  assert.equal(current.lineNotes['53:0'],'另一个窗口的笔记');
  assert.equal(current.learning.pages.trigrams.passed,true);
});

test('跳课后接回未完成的课，六课完成后优先接回实练',()=>{
  const record = newLearning();
  const pass = unit=>{
    record.pages[unit.id]={value:unit.goals.at(-1),step:unit.goals.length,at:10,passed:true};
    record.last=unit.id;
    assert(validLearning(record));
    return resumeLearning(record);
  };
  assert.equal(pass(lessons[5]),'yin-yang');
  assert.equal(pass(lessons[2]),'positions');
  assert.equal(pass(lessons[0]),'trigrams');
  assert.equal(pass(lessons[1]),'positions');
  assert.equal(pass(lessons[3]),'texts');
  assert.equal(pass(lessons[4]),'practice/53');
  record.pages['practice/3']={value:'',step:2,at:11,passed:false};
  record.pages['practice/4']={value:'2',step:3,at:12,passed:true};
  assert.equal(resumeLearning(record),'practice/3');
  assert.equal(pass(getUnit('practice/3')),'practice/5');
});
