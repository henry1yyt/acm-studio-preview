import test from 'node:test';
import assert from 'node:assert/strict';
import {splitSolution,highlightCode,codeLanguage} from '../src/utils/solutionContent.ts';

test('fences preserve code indentation, blank lines, CRLF and multiple languages',()=>{
 const text='思路\n```c\r\nint main() {\r\n    return 0;\r\n}\r\n```\r\n解释\n~~~python\nx = 1\n~~~\n';
 const p=splitSolution(text);
 assert.deepEqual(p.map(p=>p.kind),['text','code','text','code']);
 assert.equal(p[1].text,'int main() {\r\n    return 0;\r\n}\r\n');
 assert.equal(p[3].text,'x = 1\n');
 assert.equal(p[1].language,'c');
});
test('unfinished, mismatched or shorter closing fences never lose source',()=>{
 for(const text of ['```c\nint a;','````c\nint a;\n```\n','```c\nint a;\n~~~\n','plain\n<script>alert(1)</script>'])
  assert.deepEqual(splitSolution(text),[{kind:'text',text,language:''}]);
 assert.equal(splitSolution('```\n```')[0].text,'');
});
test('nested shorter fences are code and unknown languages use escaped text',()=>{
 assert.equal(splitSolution('````cpp\n```\n````')[0].text,'```\n');
 assert.equal(codeLanguage('unknown'),'text');
 assert.equal(codeLanguage('c'),'cpp');
 assert.equal(codeLanguage('py'),'python');
 const attack='<img src=x onerror=alert(1)>&"';
 for(const language of ['unknown','cpp','python','java','javascript']){
  const result=highlightCode(attack,language);
  assert.ok(!result.includes('<img')&&!result.includes('<script'));
  assert.ok(result.includes('&lt;'));
 }
 assert.ok(highlightCode('int main() { return 0; }','c').includes('hljs-keyword'));
});
