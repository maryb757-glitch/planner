export const META={"0": ["top", "blanc", 1, "ajuste"], "1": ["top", "marine", 1, "ajuste"], "2": ["tank", "blanc", 1, "ajuste"], "3": ["tank", "noir", 1, "ajuste"], "4": ["tank", "marron", 1, "ajuste"], "5": ["top", "blanc", 2, "ajuste"], "6": ["top", "noir", 2, "ajuste"], "7": ["top", "noir", 1, "ajuste"], "8": ["top", "blanc", 1, "ajuste"], "9": ["top", "ecru", 1, "ajuste"], "10": ["top", "camel", 1, "ajuste"], "11": ["top", "blanc", 3, "ajuste"], "12": ["top", "noir", 3, "ajuste"], "13": ["top", "camel", 3, "ajuste"], "14": ["top", "beige", 3, "ample"], "15": ["top", "choco", 3, "ample"], "16": ["top", "beige", 3, "ample"], "17": ["top", "beige", 3, "ample"], "18": ["vest", "noir", 2, "motif"], "19": ["top", "noir", 3, "motif ample"], "20": ["card", "noir", 2, "motif"], "21": ["card", "blanc", 2, ""], "22": ["shirt", "marine", 2, "motif ample"], "23": ["shirt", "beige", 1, "ample"], "24": ["card", "camel", 3, "motif long"], "25": ["vest", "beige", 2, ""], "26": ["shirt", "blanc", 2, "ajuste"], "27": ["shirt", "blanc", 2, "ample long"], "28": ["card", "choco", 3, ""], "29": ["card", "beige", 3, ""], "30": ["under", "noir", 1, ""], "31": ["under", "blanc", 1, ""], "32": ["top", "marine", 3, "motif ample"], "33": ["bas", "beige", 2, "travail"], "34": ["bas", "marine", 2, "travail"], "35": ["bas", "jean", 2, "large jean"], "36": ["bas", "jean", 2, "jean travail"], "37": ["bas", "blanc", 2, "jean travail"], "38": ["bas", "choco", 1, "jupe travail"], "39": ["bas", "noir", 2, "jupe large travail"], "40": ["bas", "bordeaux", 2, "jupe large travail"], "41": ["bas", "camel", 2, "jupe daim"], "42": ["bas", "beige", 1, "jupe motif"], "43": ["bas", "beige", 1, "large travail"], "44": ["bas", "camel", 1, "short"], "45": ["bas", "marine", 1, "short"], "46": ["bas", "beige", 1, "short"], "47": ["bas", "jean", 1, "short"], "48": ["bas", "beige", 2, "large travail"], "49": ["bas", "choco", 2, "large travail"], "50": ["bas", "noir", 2, "legging"], "54": ["robe", "noir", 1, ""], "55": ["shoe", "noir", 2, "travail"], "56": ["shoe", "choco", 2, "travail daim"], "57": ["shoe", "noir", 3, "travail sortie botte"], "58": ["shoe", "beige", 3, "travail sortie botte daim"], "59": ["shoe", "noir", 3, "travail botte"], "60": ["shoe", "blanc", 2, "basket"], "61": ["shoe", "beige", 2, "basket"], "62": ["shoe", "beige", 2, "travail sortie"], "63": ["shoe", "noir", 1, "ete"], "64": ["shoe", "or", 1, "ete sortie"], "65": ["shoe", "noir", 1, "ete travail"], "66": ["shoe", "or", 1, "ete sortie"], "67": ["coat", "beige", 3, "chaud"], "68": ["coat", "camel", 3, "chaud"], "69": ["coat", "choco", 3, "chaud pluie casual"], "70": ["coat", "rose", 2, "pluie casual"], "71": ["coat", "beige", 2, "pluie"], "72": ["coat", "choco", 2, "motif"], "80": ["coat", "choco", 3, "chaud"], "74": ["bag", "camel", 1, "chic"], "75": ["bag", "beige", 1, ""], "76": ["bag", "marine", 1, ""], "77": ["bag", "moutarde", 1, "casual"], "79": ["bag", "choco", 1, "casual"]},PAL=[["Camel et crème", ["blanc", "ecru", "beige", "camel", "choco", "jean"]], ["Noir et beige", ["noir", "blanc", "ecru", "beige", "camel"]], ["Marine et blanc", ["marine", "blanc", "ecru", "beige", "jean", "camel"]], ["Chocolat ton sur ton", ["choco", "beige", "ecru", "camel", "blanc"]], ["Touche bordeaux", ["bordeaux", "beige", "ecru", "camel", "blanc"]]],WEATHER={froid:{t:'6°',label:'Froid'},frais:{t:'14°',label:'Frais'},doux:{t:'20°',label:'Doux'},chaud:{t:'28°',label:'Chaud'}};
export function generate(temp,rain,mom,gone,avoid,rnd){
 rnd=rnd||Math.random;
 const hot=temp==='chaud',mild=temp==='doux',cold=temp==='froid';
 const all=Object.keys(META).map(Number).filter(i=>!gone.includes(i));
 const info=i=>({i,slot:META[i][0],c:META[i][1],w:META[i][2],f:META[i][3].split(' ')});
 const has=(p,x)=>p.f.includes(x);
 const work=mom==='T',out=mom==='S',casual=mom==='M'||mom==='W';
 for(let n=0;n<600;n++){
  const relax=n>400;
  const [pname,cols]=PAL[Math.floor(rnd()*PAL.length)];
  let motif=false;
  const pick=(slot,ok)=>{let l=all.map(info).filter(p=>p.slot===slot&&(cols.includes(p.c)||slot==='shoe'&&p.c==='or'&&out)&&!(motif&&has(p,'motif'))&&(ok?ok(p):true));
   const fresh=l.filter(p=>!avoid.includes(p.i));if(fresh.length)l=fresh;
   const p=l[Math.floor(rnd()*l.length)];if(p&&has(p,'motif'))motif=true;return p;};
  const bottom=pick('bas',p=>{if(hot)return p.w===1;if(has(p,'short'))return false;if(mild){}else if(has(p,'jupe')&&p.w===1&&cold)return false;
   if(!hot&&!mild&&p.w===1&&!has(p,'jupe'))return false;
   if(work&&!has(p,'travail'))return false;if(out&&!(has(p,'jupe')||has(p,'large')))return false;
   if(has(p,'legging')&&!casual)return false;if(rain&&has(p,'daim'))return false;return true;});
  if(!bottom)continue;
  const wide=has(bottom,'large')||has(bottom,'jupe');
  const fitOk=p=>!(wide&&has(p,'ample'))&&!(has(bottom,'legging')&&!(has(p,'ample')||has(p,'long')));
  const chosen=[];let top,layer;
  if(hot||mild){
   top=pick(rnd()<.3?'tank':'top',p=>p.w<=(hot?1:2)&&fitOk(p))||pick('shirt',p=>fitOk(p)&&(!hot||p.w===1));
   if(!top)continue;chosen.push(top);
   if(mild&&top.slot==='tank'){layer=pick('card',p=>p.w===2)||pick('shirt',p=>p.w===1);if(!layer)continue;chosen.push(layer);}
  }else{
   const style=rnd();
   if(style<.55){top=pick('top',p=>p.w>=(cold?3:2)&&fitOk(p));if(!top)continue;chosen.push(top);}
   else if(style<.8){top=pick(rnd()<.5?'tank':'under',p=>true);layer=pick('card',p=>fitOk(p)&&(!cold||p.w===3));if(!top||!layer)continue;chosen.push(top,layer);}
   else{top=pick('shirt',p=>p.w===2&&fitOk(p));if(!top)continue;layer=rnd()<.5?pick('vest'):pick('card',p=>p.w===3);if(!layer&&cold)continue;chosen.push(top);if(layer)chosen.push(layer);}
  }
  let coat;
  if(!hot&&(!mild||rain)){
   coat=pick('coat',p=>{if(rain&&!has(p,'pluie'))return false;if(cold&&!has(p,'chaud'))return false;if((work||out)&&has(p,'casual')&&!rain)return false;return true;});
   if(!coat&&rain)coat=all.map(info).filter(p=>p.slot==='coat'&&has(p,'pluie'))[0];
   if(!coat&&!mild)continue;
  }
  const shoe=pick('shoe',p=>{if(rain&&(has(p,'daim')||has(p,'ete')))return false;if(mild&&has(p,'botte'))return false;if(hot&&rain)return !has(p,'botte')&&(!work||has(p,'travail'))&&(!out||has(p,'sortie'));if(hot)return has(p,'ete')||has(p,'basket')&&casual;if(has(p,'ete'))return false;
   if(cold&&!has(p,'botte')&&!relax)return false;if(work&&!has(p,'travail'))return false;if(out&&!has(p,'sortie'))return false;if(casual&&has(p,'sortie')&&!has(p,'botte'))return false;return true;});
  if(!shoe)continue;
  const bag=pick('bag',p=>!((work||out)&&has(p,'casual')));
  if(!bag)continue;
  const ids=(coat?[coat.i]:[]).concat(chosen.map(p=>p.i),bottom.i,shoe.i,bag.i);
  const need={'Camel et crème':['camel'],'Noir et beige':['noir'],'Marine et blanc':['marine','jean'],'Chocolat ton sur ton':['choco'],'Touche bordeaux':['bordeaux']}[pname];
  if(!ids.some(i=>need.includes(META[i][1])))continue;
  return {p:ids,name:pname};
 }
 return null;
}

