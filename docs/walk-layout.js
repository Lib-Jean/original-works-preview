const wood = '8b5d3e';
const walnut = '64452f';
const trim = 'e5d8bf';
const ivory = 'd5c8b3';
const walls = 'dfd2ba';
const green = '526348';
const brass = '9e7a46';
const books = ['60705f','9f6a50','ccbb9e','54423b','b8a282','795752','65767d','8b8661','a36864'];

export function homeLayout() {
  const structure = [];
  const items = [];
  const mesh = (kind, at, scale, color, material=0, extras={}) => ({kind,at,scale,color,material,...extras});
  const box = (x,y,z,w,h,d,color=walls, mat=4, extra={}) => mesh('box',[x,y,z],[w,h,d],color,mat,extra);
  const round = (x,y,z,w,h,d,color,mat=2,extra={}) => mesh('round',[x,y,z],[w,h,d],color,mat,extra);
  const solid = (part, obstacle=false) => structure.push({ ...part, obstacle });
  const item = (id, name, x, y, z, parts, opts={}) => items.push({id,name,at:[x,y,z],parts,turn:0,...opts});
  function wall(x,z,w,d,color=walls,h=3.2,y=h/2) {
    solid(box(x,y,z,w,h,d,color), y-h/2 < 1.1);
  }
  function arch(axis,line,center,span) {
    const half=span/2, radius=.37, height=2.38, count=48;
    for(let i=0;i<count;i++){
      const t=(i+.5)/count*span-half;
      const f=Math.max(0,Math.abs(t)-(half-radius));
      const top=height-radius+Math.sqrt(radius*radius-f*f);
      const part=axis==='x'?box(line,(top+3.2)/2,center+t,.23,3.2-top,span/count+.009):box(center+t,(top+3.2)/2,line,span/count+.009,3.2-top,.23);
      solid(part);
      const face=axis==='x'?box(line-.135,top+.045,center+t,.037,.092,span/count+.011,trim):box(center+t,top+.045,line-.135,span/count+.011,.092,.037,trim);
      solid(face);
    }
    for(const sign of [-1,1]){
      const t=center+sign*(half+.045);
      solid(axis==='x'?box(line-.13,1.01,t,.046,2.02,.103,trim):box(t,1.01,line-.13,.103,2.02,.046,trim));
    }
  }

  wall(.0,0,8,.19); wall(6.2,0,4.4,.19,'b0a78e'); wall(8.4,3.5,.2,7.1,'b0a78e');
  wall(4,1.01,.22,2.02); wall(4,5.78,.22,2.46); arch('x',4,3.28,2.52);
  wall(-2.56,7,2.88,.23); wall(2.62,7,2.77,.23); arch('z',7,.035,2.4);
  wall(6.2,7,4.4,.21,'b0a78e'); wall(4,8.95,.21,3.98,'a8ac95');
  wall(-4,8.95,.21,3.98,'a8ac95'); wall(0,10.93,8.1,.22,'a8ac95');
  wall(-4,.6,.24,1.2); wall(-4,5.94,.24,2.15);
  solid(box(-4,.33,2.99,.23,.66,3.59)); solid(box(-4,2.96,2.99,.23,.48,3.59));
  for(const x of [-3.88,-4.03]){
    for(let i=0;i<7;i++)solid(box(x,1.57,1.22+i*.59,.13,1.91,i%2===0?.072:.035,trim));
    for(const y of [.65,1.24,1.86,2.49])solid(box(x,y,2.99,.14,.052,3.58,trim));
  }
  solid(box(-3.80,.64,2.99,.43,.085,3.71,trim));
  for(const edge of [1.21,4.77]){
    for(let i=0;i<8;i++)solid(round(-3.78+(i%2)*.04,1.72,edge+(i-3.5)*.058,.13,2.35,.081,'c9b89a',2));
  }
  for (const z of [0,7,10.84])solid(box(z===0?2.19:0,.076,z+.092,z===0?12.2:7.79,.146,.055,trim));
  for(const x of [-3.88,8.28])solid(box(x,.075,3.49,.060,.145,6.9,trim));
  solid(box(2.18,-.05,3.5,12.48,.10,7.17,'a17a51',10));
  solid(box(0,-.05,8.98,8.0,.1,3.80,'a17a51',10));
  solid(box(2.2,3.24,3.5,12.55,.12,7.17,'dfd4be',4,{cast:false}));
  solid(box(0,3.24,8.97,8.16,.12,3.97,'ded3bf',4,{cast:false}));
  for(const [x,z,w,d] of [[0,.17,7.7,.12],[6.2,.16,4.1,.12],[0,10.75,7.8,.12],[-3.81,3.5,.12,6.7],[8.21,3.5,.12,6.7]])solid(box(x,3.10,z,w,.116,d,trim));
  solid(box(-8.35,2.5,3.57,.09,8.8,12.4,'d7ddd3',0,{emission:.45,cast:false}));
  solid(box(-6,-.18,3.4,4,.19,10,'778563',4));
  for(let i=0;i<58;i++){
    const y=.36+(i%7)*.32;
    solid(mesh('ball',[-4.7-(i%5)*.31,y,1.1+(i*17%43)*.11],[.62,.55,.63],['546944','779360','96a66f','657e52'][i%4],4,{emission:.12,cast:false}));
  }

  // Fireplace surround and tiled hearth, with a separate mantel and matching decor.
  const fx=-1.65;
  for(const sign of [-1,1]){
    solid(box(fx+sign*.713,.63,.28,.42,1.20,.37,trim));
    solid(box(fx+sign*.64,.42,.44,.18,.79,.09,trim));
  }
  solid(box(fx,1.14,.28,1.76,.31,.37,trim));
  solid(box(fx,.47,.22,1.14,.94,.14,'332d28',4));
  for(let i=0;i<9;i++)for(let j=0;j<3;j++)solid(box(fx-.87+i*.216,.025,.27+j*.226,.207,.046,.217,(i+j)%2?'ac795a':'bca184',6));
  item('mantel','Oak mantel',fx,1.31,.33,[round(0,0,0,1.96,.12,.52,wood,1)],{wallMounted:true});
  item('mantel-pot','Mantel pottery',fx-.51,1.52,.42,[mesh('vase',[0,0,0],[.24,.30,.23],'a98d68',6)]);

  function shelf(id,name,x,z,turn=0,color=wood,w=1.15) {
    const parts=[box(0,1.11,-.204,w,2.22,.048,color,1)];
    for(const side of [-1,1]) parts.push(box(side*(w/2-.026),1.11,0,.053,2.22,.46,color,1));
    for(let i=0;i<5;i++)parts.push(box(0,.085+i*.512,0,w,.053,.45,color,1));
    item(id,name,x,0,z,parts,{turn,foot:[w/2,.26]});
    for(let shelf=0;shelf<4;shelf++)for(let j=0;j<9;j++){
      if((j+shelf)%11===0)continue;
      const bx=(j-4)*w*.099, h=.21+(j*13+shelf*7)%17*.009, offset=.055;
      item(id+'-book-'+shelf+'-'+j,name+' · Book '+(shelf*9+j+1),x+bx*Math.cos(turn)+offset*Math.sin(turn),.112+shelf*.512,z+offset*Math.cos(turn)-bx*Math.sin(turn),[
        box(0,h/2,0,.064,h,.225,books[(j+shelf*3)%books.length],8),
        box(0,h*.72,.118,.043,.010,.007,'d4bf96',8)
      ],{turn,parent:id});
    }
  }
  shelf('wall-books','Living room bookcase',-3.0,.42,0,walnut,.94);
  shelf('dining-books','Dining bookcase',7.37,6.52,Math.PI,wood,1.40);
  shelf('library-books','Reading room bookcase',2.82,10.55,Math.PI,wood,1.55);
  function sofa(id,name,x,z,turn,color) {
    const parts=[round(0,.25,0,2.51,.35,1.01,color),round(0,.71,-.42,2.54,.68,.23,color)];
    for(let j=-1;j<=1;j++){
      parts.push(round(j*.71,.455,.044,.69,.20,.71,color),round(j*.71,.73,-.28,.68,.51,.26,color,{tilt:-.10}));
    }
    for(const sign of [-1,1]){
      parts.push(round(sign*1.16,.55,.045,.24,.53,.95,color));
      for(const z of [-.37,.34]) parts.push(round(sign*1.06,.095,z,.10,.19,.10,walnut,1));
    }
    item(id,name,x,0,z,[mesh('sofa',[0,.525,0],[2.61,1.05,1.00],color,12,{detailModel:'sofa'}),
      ...parts.map(part=>({...part, fallbackFor:'sofa'}))],{turn,foot:[1.30,.54]});
    for(const [i,col] of ['a26c50','bbae91','956653'].entries()){
      const px=(i-1)*.80,pz=-.21;
      item(id+'-pillow-'+i,name+' · Cushion '+(i+1),x+px*Math.cos(turn)+pz*Math.sin(turn),.705,z+pz*Math.cos(turn)-px*Math.sin(turn),
        [round(0,0,0,.47,.43,.18,col,2,{tilt:-.23})],{turn,parent:id});
    }
  }
  sofa('sofa','Vintage three-seat sofa',-.59,5.63,Math.PI,green);
  function chair(id,name,x,z,turn,color='ac997b',px=.69){
    const body=[round(0,.42,0,px,.14,.61,color,2),round(0,.76,-.29,px,.56,.13,color,2,{tilt:-.13})];
    for(const sign of [-1,1]){
      body.push(round(sign*px*.46,.53,0,.068,.078,.62,wood,1));
      for(const z of [-.26,.23])body.push(round(sign*px*.43,.212,z,.059,.43,.063,wood,1));
    }
    item(id,name,x,0,z,body,{turn,foot:[px*.55,.35]});
  }
  chair('window-chair','Woven reading chair',-3.15,3.47,1.15,'b19875',.79);
  chair('side-chair','Mid-century lounge chair',2.70,4.71,-1.5,'b9af96',.83);
  const lounge = items.find(({id})=>id==='side-chair');
  lounge.parts = [mesh('chair',[0,.52,0],[.90,1.04,1.02],'b9af96',12,{detailModel:'chair'}),
    ...lounge.parts.map(part=>({...part, fallbackFor:'chair'}))];
  chair('den-chair','Reading nook chair',-1.97,8.98,.60,'817d61',.89);
  function table(id,name,x,z,w,d,h,turn=0){
    const parts=[round(0,h-.04,0,w,.078,d,wood,1)];
    for(const sx of [-1,1])for(const sz of [-1,1])parts.push(round(sx*w*.35,(h-.08)/2,sz*d*.34,.085,h-.08,.085,walnut,1));
    item(id,name,x,0,z,parts,{turn,foot:[w/2,d/2]});
  }
  table('coffee','Walnut coffee table',-.41,3.78,1.51,.84,.43);
  table('side-table','Small end table',-2.06,5.63,.49,.45,.54);
  table('dining','Oak dining table',6.16,3.59,1.49,2.16,.79);
  table('writing','Reading nook writing desk',.90,9.10,1.55,.63,.76);
  chair('desk-seat','Desk chair',.90,8.36,0,ivory,.62);
  for(const [i,x,z,t] of [[1,5.18,3.0,Math.PI/2],[2,5.17,4.18,Math.PI/2],[3,7.15,3.0,-Math.PI/2],[4,7.15,4.17,-Math.PI/2],[5,6.16,2.10,0],[6,6.16,5.06,Math.PI]]){
    chair('dining-chair-'+i,'Dining chair '+i,x,z,t,'9c805f',.53);
  }
  for(const [id,name,x,z,w,d,color] of [['rug','Living room rug',-.36,4.02,5.80,3.45,'94533c'],['dining-rug','Dining room rug',6.20,3.58,3.74,3.58,'955b46'],['reading-rug','Reading nook rug',-.9,9.28,4.15,2.88,'696d57']]){
    item(id,name,x,.010,z,[box(0,0,0,w,.021,d,color,9)]);
  }
  function lamp(id,name,x,y,z,height,shade){
    item(id,name,x,y,z,[
      mesh('cylinder',[0,.022,0],[.31,.042,.31],brass,0),
      mesh('cylinder',[0,height*.46,0],[.034,height*.93,.034],brass),
      mesh('shade',[0,height,0],[.44,.285,.44],shade,5,{emission:.19})
    ]);
  }
  lamp('lamp','Reading floor lamp',-3.56,0,5.52,1.49,'dec598');
  lamp('desk-lamp','Desk lamp',1.37,.765,9.17,.46,'e3c58c');
  lamp('side-lamp','Living room table lamp',-2.06,.55,5.63,.50,'dcc7a0');
  item('pendant','Woven dining pendant',6.18,2.53,3.54,[
    mesh('shade',[0,0,0],[.68,.34,.68],'b09362',3,{emission:.17}),
    mesh('cylinder',[0,.405,0],[.02,.56,.02],walnut,1)
  ],{wallMounted:true});
  function plant(id,name,x,z,h){
    const parts=[mesh('vase',[0,h*.14,0],[h*.34,h*.28,h*.34],'775f4a',6),
      mesh('cylinder',[0,h*.50,0],[.032,h*.79,.032],'63734c')];
    for(let i=0;i<16;i++){
      const angle=i*2.39, t=i/15, reach=(.10+.15*Math.sin(t*Math.PI))*(.85+(i%5)*.06)*h;
      const dx=Math.cos(angle), dz=Math.sin(angle);
      const y=h*(.41+t*.53+(i%3)*.013);
      const turn=Math.atan2(dx,dz), tilt=(i%4)*.15-.28;
      parts.push(mesh('cylinder',[dx*reach*.31,y-.022,dz*reach*.31],[.013,reach*.78,.013],'64734d',4,{turn,tilt:-1.28}));
      parts.push(mesh('ball',[dx*reach*.74,y,dz*reach*.74],[h*(.070+(i%3)*.011),.026,reach*.92],['677e50','526b45','8b9864'][i%3],4,{turn,tilt}));
    }
    item(id,name,x,0,z,parts,{foot:[h*.16,h*.16]});
  }
  plant('rubber','Rubber plant',1.90,.91,1.48);
  plant('fern','Window fern',-3.33,1.88,.75);
  plant('dining-plant','Dining room plant',7.67,1.02,1.42);
  plant('nook-plant','Reading room plant',-3.09,9.65,1.20);
  item('table-books','Coffee table books',-.53,.445,3.89,[
    box(0,0,0,.35,.047,.25,'c9b599',8),box(.02,.042,.019,.29,.036,.217,'806c54',8,{turn:.12})]);
  item('coffee-bowl','Coffee table bowl',-.09,.49,3.55,[mesh('vase',[0,0,0],[.24,.13,.22],'ac967b',6)]);
  item('dining-vase','Dining table vase',6.17,.95,3.55,[mesh('vase',[0,0,0],[.29,.33,.29],'64735d',6)]);
  item('runner','Dining table runner',6.17,.794,3.57,[box(0,0,0,.36,.013,1.87,'597056',3)]);

  // Small objects are separate from their furniture so they can be rearranged.
  item('mug','Stoneware mug',-.02,.511,3.83,[
    mesh('cup',[0,0,0],[.104,.089,.10],'d4c4ac',6),
    mesh('handle',[.062,0,0],[.057,.054,.032],'d4c4ac',6),
  ],{parent:'coffee'});
  item('magazine','Open coffee table magazine',-.73,.445,3.58,[
    box(-.10,0,0,.20,.014,.277,'ccbd9f',8,{turn:.08}),
    box(.103,0,0,.20,.014,.282,'d9ccb2',8,{turn:.08}),
    box(.09,.009,.054,.13,.002,.11,'ad8b6f',8,{turn:.08}),
  ],{turn:-.34,parent:'coffee'});
  item('sofa-throw','Knitted throw',.50,.76,5.84,[
    round(0,.16,0,.52,.047,.53,'cfbc9f',11),
    round(.006,-.012,-.21,.52,.34,.035,'c5ad8f',11,{tilt:-.13}),
    ...Array.from({length:12},(_,i)=>box((i-5.5)*.043,-.19,-.228,.014,.077,.021,'bca488',11)),
  ],{parent:'sofa'});
  item('desk-journal','Notebook and pencil',.89,.764,8.98,[
    box(0,.017,0,.26,.03,.19,'54705b',8,{turn:.13}),
    box(.012,.025,-.01,.23,.014,.168,'dacbb0',8,{turn:.13}),
    box(.20,.023,-.028,.014,.014,.18,'ab7950',1,{turn:.45}),
  ],{parent:'writing'});
  item('mantel-objects','Mantel candlesticks',fx+.53,1.368,.40,[
    mesh('cylinder',[-.12,.076,0],[.093,.152,.09],brass),
    mesh('cylinder',[.12,.066,0],[.082,.132,.081],brass),
    mesh('cylinder',[-.12,.22,0],[.038,.19,.038],'dbcca7',6),
    mesh('cylinder',[.12,.165,0],[.034,.136,.034],'e0cfac',6),
  ],{parent:'mantel'});
  item('entry-stand','Hall sideboard',-2.46,0,6.75,[
    round(0,.46,0,1.38,.61,.39,walnut,1), round(0,.784,0,1.46,.07,.46,wood,1),
    ...[-.56,.56].flatMap(x=>[-.135,.135].map(z=>round(x,.137,z,.069,.279,.068,walnut,1))),
    ...[-.40,0,.40].map(x=>mesh('cylinder',[x,.57,-.212],[.037,.036,.045],brass,0,{tilt:Math.PI/2})),
  ],{turn:Math.PI,foot:[.73,.237]});
  item('entry-bowl','Hall catchall bowl',-2.80,.852,6.75,[mesh('cup',[0,0,0],[.27,.086,.225],'a16d4d',6)],{parent:'entry-stand'});
  return { structure, items };
}
