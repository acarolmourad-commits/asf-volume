const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const candidate=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const baseline=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null;
const oldCopy="Volume ideal: ~${v.toFixed(1)} litros</b> (faixa segura: ${vmin}–${vmax} L)<br>";
const newCopy="Volume estimado: ~${v.toFixed(1)} litros</b> (Faixa estimada: ${vmin}–${vmax} L)<br><small>Esta é uma estimativa; o volume é só um dos fatores na escolha da prancha.</small><br>";

test('only the estimate wording and the explanation change',()=>{
  assert.equal(candidate.split(newCopy).length,2);
  if(baseline){
    assert.equal(baseline.split(oldCopy).length,2);
    assert.equal(baseline.split('Calculadora de volume ideal').length,4);
    assert.equal(candidate.replace(newCopy,oldCopy).replaceAll('Estimativa de volume da prancha','Calculadora de volume ideal'),baseline);
  }
  assert.doesNotMatch(candidate,/volume ideal|faixa segura/i);
});

function run(html,weight,level,type){
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
  const code=scripts.find(script=>script.includes('function calc()'));
  assert.ok(code);
  const store=new Map([['asf_xp','12']]);
  const results={innerHTML:'',textContent:''};
  const score={textContent:''};
  const fields={peso:{value:weight},nivel:{value:level},tipo:{value:type},res:results,xp:score};
  vm.runInNewContext(code+'\ncalc();',{
    document:{getElementById:id=>fields[id]},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))}
  },{timeout:1000});
  return {output:results.innerHTML,xp:score.textContent,storage:[...store]};
}
const fixtures={"75":{"0.9":["67.5","64.1","72.9"],"0.65":["48.8","46.3","52.7"],"0.45":["33.8","32.1","36.5"],"0.38":["28.5","27.1","30.8"]},"100":{"0.9":["90.0","85.5","97.2"],"0.65":["65.0","61.8","70.2"],"0.45":["45.0","42.8","48.6"],"0.38":["38.0","36.1","41.0"]},"52.5":{"0.9":["47.3","44.9","51.0"],"0.65":["34.1","32.4","36.9"],"0.45":["23.6","22.4","25.5"],"0.38":["19.9","19.0","21.5"]}};

test('36 fictional calculations keep every output number and the original XP behavior',()=>{
  for(const weight of ['52.5','75','100']){
    for(const level of ['0.9','0.65','0.45','0.38']){
      for(const type of ['long','fun','short']){
        const expected=baseline?run(baseline,weight,level,type):null;
        const atual=run(candidate,weight,level,type);
        assert.match(atual.output,/Volume estimado: ~\d+\.\d litros.*Faixa estimada: \d+\.\d–\d+\.\d L/);
        const normalize=s=>s.replace('Volume estimado','Volume ideal').replace('Faixa estimada','faixa segura').replace('<small>Esta é uma estimativa; o volume é só um dos fatores na escolha da prancha.</small><br>','');
        if(expected)assert.deepEqual({...atual,output:normalize(atual.output)},expected);
        const [value,low,high]=fixtures[weight][level];
        assert.ok(atual.output.includes('~'+value+' litros'));
        assert.ok(atual.output.includes(low+'–'+high+' L'));
        assert.equal(atual.xp,17);
      }
    }
  }
});
test('an empty weight still renders no estimate and awards no XP',()=>{
  assert.deepEqual(run(candidate,'','0.65','fun'),{output:'',xp:12,storage:[['asf_xp','12']]});
});
