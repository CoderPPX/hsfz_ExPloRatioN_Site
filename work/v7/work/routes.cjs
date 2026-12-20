const test=require('./test.cjs')
test(async(pg,shot)=>{
const result=await pg.evaluate(()=>{
  const {p,mv,lifts,place}=dev
  let where,errors=[],checks=0
  function y(fl){return fl===1?.069:4.05*(fl-1)}
  const teach=f=>f===1?.069:y(f)+.14
  function set(x,z,fl){p.set(x,y(fl),z)}
  function check(x,z,h){
    ++checks
    if(Math.abs(p.x-x)>.1||Math.abs(p.z-z)>.1||Math.abs(p.y-h)>.13){
      if(errors.length<40)errors.push({where,want:[x,h,z],got:p.toArray().map(x=>+x.toFixed(2))})
      p.set(x,h,z)
    }
  }
  function walk(x,z,h){
    let dx=x-p.x,dz=z-p.z,n=Math.ceil(Math.hypot(dx,dz)/.072)
    for(let j=0;j<n;j++)mv.step(dx/n,dz/n)
    check(x,z,h)
  }
  for(const s of [-1,1])for(let fl=2;fl<=6;fl++){
    const h=teach(fl);where=['hall',s,fl]
    set(s*34.64,-23.36,fl);walk(s*34.64,38.57,y(fl));walk(-s*34.64,38.57,y(fl));walk(-s*34.64,-23.36,h)
    for(let i=0;i<5;i++)for(let t of [-1,1]){
      where=['class',s,fl,i+1,t]
      const line=dev.approach(s,i,t)
      set(...line[0],fl)
      for(let pt of line.slice(1))walk(...pt,h)
      if(!place(p)[0].includes(''+(100*fl+i+1)))errors.push({where,location:place(p)})
      for(let pt of line.reverse().slice(1))walk(...pt,h)
    }
  }
  for(const s of [-1,1])for(let fl=1;fl<=6;fl++){
    const h=teach(fl);where=['north',s,fl];set(s*34.5,-23.36,fl)
    walk(s*34.5,-24.69,h);walk(s*29.15,-24.69,h);walk(s*34.5,-24.69,h)
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    // First flight runs east on the east wing and west on the west wing.
    const level=t>0?y:teach
    const a=t>0?32.8:-23.4, b=t>0?35.26:-25.86
    const hall=s*34.5, inner=s*(t>0?37.13:35.92), turn=s*(t>0?42.53:41.87)
    const half=s*(t>0?39.725:39.025)
    const px=d=>s*(40.95-d*Math.cos(34*Math.PI/180)), pz=d=>-23.4+d*Math.sin(34*Math.PI/180)
    if(t<0){
      where=['north diagonal up',s]
      set(hall,-20.15,1)
      walk(px(5.8),pz(5.8),level(1));walk(px(4.4),pz(4.4),level(1))
      walk(px(2.2),pz(2.2),(3*level(1)+level(2))/4)
      walk(px(0),a,(level(1)+level(2))/2);walk(turn,a,(level(1)+level(2))/2)
      walk(turn,b,(level(1)+level(2))/2);walk(half,b,(level(1)+3*level(2))/4)
      walk(inner,b,level(2));walk(inner,a,level(2));walk(hall,a,level(2))
    }else set(hall,a,1)
    for(let k=t>0?1:2;k<6;k++){
      where=['stairs out and back',s,t,k]
      const low=level(k),high=level(k+1),h=(low+high)/2
      walk(inner,a,low);walk(half,a,(low+h)/2);walk(turn,a,h)
      walk(turn,b,h);walk(half,b,(high+h)/2);walk(inner,b,high)
      walk(inner,a,high);walk(hall,a,high)
    }
    for(let k=6;k>(t>0?1:2);k--){
      where=['stairs down',s,t,k]
      const high=level(k),low=level(k-1),h=(low+high)/2
      walk(inner,a,high);walk(inner,b,high);walk(half,b,(high+h)/2)
      walk(turn,b,h);walk(turn,a,h);walk(half,a,(low+h)/2)
      walk(inner,a,low);walk(hall,a,low)
    }
    if(t<0){
      where=['north diagonal down',s]
      walk(inner,a,level(2));walk(inner,b,level(2));walk(half,b,(level(1)+3*level(2))/4)
      walk(turn,b,(level(1)+level(2))/2);walk(turn,a,(level(1)+level(2))/2)
      walk(px(0),a,(level(1)+level(2))/2);walk(px(2.2),pz(2.2),(3*level(1)+level(2))/4)
      walk(px(4.4),pz(4.4),level(1));walk(px(5.8),pz(5.8),level(1));walk(hall,-20.15,level(1))
    }
  }
  where=['bridge'];set(0,21,1);walk(0,0,1.47);walk(0,-47,.069)
  where=['library'];set(-70,15,1);walk(-83,15,.069)
  for(let s of [-1,1]){
    where=['garden to south lobby',s];set(0,19,1);walk(0,35.86,.069);walk(34.6*s,35.86,.069);walk(34.6*s,29.36,.069)
    where=['north'];set(0,-18,1);walk(0,-32,.069);walk(34.64*s,-32,.069);walk(34.64*s,-23.36,.069)
    where=['elevator',s];set(34.6*s,32.8,1)
    for(let j=0;j<50;j++)lifts.update(.04)
    walk(28.35*s,32.8,.069);lifts.update(.04)
    for(let fl of [2,3,4,5,6,1]){
      lifts.go(fl);for(let j=0;j<120;j++)lifts.update(.05)
      check(28.35*s,32.8,y(fl))
      walk(34.6*s,32.8,y(fl));lifts.update(.05);walk(28.35*s,32.8,y(fl));lifts.update(.05)
    }
    walk(34.6*s,32.8,.069);lifts.update(.05)
  }
  for(let s of [-1,1]){
    for(let f=2;f<=6;f++){
      where=['office',s,f];set(s*34.64,38.84,f);walk(s*40.3,38.84,y(f));walk(s*34.64,38.84,y(f))
    }
    set(0,-42,1);walk(0,-48.6,.069)
    for(let f=1;f<5;f++){
      where=['science lab',s,f]
      walk(s*23.2,-48.6,y(f));walk(0,-48.6,y(f))
      where=['science stairs up',s,f]
      walk(0,-56.88,y(f));walk(s*7.86,-56.88,(y(f)+y(f+1))/2);walk(s*7.86,-48.6,y(f+1));walk(0,-48.6,y(f+1))
    }
    for(let f=5;f>1;f--){
      where=['science stairs down',s,f]
      walk(s*7.86,-48.6,y(f));walk(s*7.86,-56.88,(y(f)+y(f-1))/2);walk(0,-56.88,y(f-1));walk(0,-48.6,y(f-1))
    }
    walk(0,-42,.069)
  }
  where=['canteen'];set(117,-60,1);walk(117,-86,.069);walk(117,-60,.069)
  
  where=['library 1f and 4f']
  dev.travel(6);walk(-78.4,24.4,.069);walk(-78.4,15,.069);walk(-78.4,8.15,.069);walk(-78.4,15,.069)
  walk(-110.45,15,.069);walk(-110.45,4.45,.069);walk(-110.45,15,.069);walk(-78.4,15,.069)
  dev.portal();check(-78.4,15,12.15)
  walk(-106.2,15,12.15);walk(-93.7,15,12.15);walk(-93.7,5.75,12.15);walk(-93.7,24.25,12.15);walk(-93.7,15,12.15);walk(-78.4,15,12.15)
  dev.portal();check(-78.4,15,.069)
  for(let s of [-1,1]){
   where=['court threshold',s]
   let X=d=>-84+.942755*d-.333487*s*6.86,Z=d=>-42+.333487*d+.942755*s*6.86
   set(X(23),Z(23),1);walk(X(19.75),Z(19.75),.465);walk(X(13.95),Z(13.95),.069)
   walk(X(19.75),Z(19.75),.465);walk(X(23),Z(23),.069)
   for(let f=2;f<=5;f++){
    where=['gallery',s,f]
    set(s*7.86,-48.6,f);walk(s*7.86,-43.56,y(f));walk(-s*7.86,-43.56,y(f));walk(-s*7.86,-48.6,y(f))
    if(f<5){walk(-s*7.86,-43.56,y(f));walk(-s*12.36,-43.56,y(f));walk(-s*12.36,-48.6,y(f));walk(-s*12.36,-43.56,y(f))}
   }
  }
  where=['forecourt'];set(0,69,1);walk(4.07,69,.069);walk(4.07,55,.069);walk(0,55,.069);walk(0,36,.069)
  for(let s of [-1,1]){
    where=['Jinde north hall',s];set(0,55,1); walk(0,38.6,.069);walk(s*34.6,38.6,.069);walk(s*34.6,32.8,.069)
    for(let t of [9.326,19.39,29.454]){
      set(s*t,35.86,1);walk(s*t,38.6,.069);walk(s*t,35.86,.069)
    }
  }
  for(let x of [108.42,108.57,108.67]){
    where=['dorm',x];set(104,-17.5,1);walk(x,-17.5,.069);walk(x,-37.99,.069);walk(x,-17.5,.069);walk(104,-17.5,.069)
  }
  for(let id of [2,3,4,5,13,14,15,16,17,18,19]){
    dev.travel(id);where=['map',id];const old=p.clone();mv.step(.0001,0);check(old.x,old.z,old.y)
    if(place(p)[1]!==id)errors.push([where,place(p)])
  }
  // Walk at all sightlines including the cabin. Walk a tiny
  // distance so any initial overlap with a wall or seat is resolved before checking.
  for(let n=0;n<dev.views.length;n++){
    const [label,ref,x,h,z]=dev.views[n]
    where=['view',n,label];dev.visit(n);mv.step(.001,0);check(x,z,h)
  }
  where=['plaza'];dev.travel(6);walk(-56,15,.069);walk(-56,-34,.069);walk(-62.788,-34.496,.069)
  for(let t of [-6.86,0,6.86]){
    where=['gym exterior',t]
    set(-62.788-.333487*t,-34.496+.942755*t,1)
    dev.portal();check(-92.004,-19.374,12.15)
    where=['auditorium aisle',t]
    walk(-84+.333487*18,-42-.942755*18,12.15)
    walk(-92.004,-19.374,12.15)
    dev.portal();check(-62.788,-34.496,.069)
  }
  dev.travel(12);check(-92.004,-19.374,12.15)
  dev.weather(0)
  for(let fl of [4,5]){
    where=['classroom aisle',fl]
    const h=teach(fl), path=dev.approach(1,3,-1)
    set(...path[0],fl)
    for(let pt of path.slice(1))walk(...pt,h)
    for(let [a,b] of [[-3.675,-1.977],[3.086,-1.977],[3.086,-3.652],[3.086,-1.977],[3.086,.45],[3.655,.45]])walk(...dev.roomPoint(1,3,a,b),h)
  }
  // Start in each car, then test the actual left/right turn in a single walk.
  for(const s of [-1,1])for(let fl=2;fl<=6;fl++){
    const h=teach(fl),low=y(fl)
    where=['lift to teaching floor',s,fl]
    set(s*28.35,32.8,fl)
    for(let k=0;k<24;k++)lifts.update(.05)
    walk(s*32.45,32.8,low);lifts.update(.05)
    walk(s*37.23,32.8,low);walk(s*32.45,32.8,low)
    walk(s*32.45,30.59,low);walk(s*32.45,30.43,h)
    walk(s*30.57,28.67,h);walk(s*32.45,28.67,h)
    walk(s*35.39,28.67,h);walk(s*34.42,28.67,h)
    for(let i of [3,4]){
      where=['drinking station to south doors',s,fl,i+1]
      const pts=dev.approach(s,i,1)
      for(const pt of pts)walk(...pt,h)
      for(const pt of pts.reverse().slice(1))walk(...pt,h)
    }
    where=['return to office',s,fl]
    walk(s*34.42,30.31,h);walk(s*34.42,30.61,low)
    walk(s*34.42,38.84,low);walk(s*40.13,38.84,low)
  }
  // Indoor geometry: a vertical ray through the opening should reach the arcade,
  // and both short bridges must return a solid top face at each landing.
  const {T,model,bays}=dev
  model.updateMatrixWorld(true)
  const down=new T.Vector3(0,-1,0),ray=new T.Raycaster()
  const expect=(yes,reason)=>{checks++;if(!yes&&errors.length<40)errors.push({where,reason})}
  for(let s of [-1,1]){
    for(let fl=2;fl<=6;fl++){
      const h=teach(fl)
      for(let i=0;i<5;i++){
        where=['south podium and rear board',s,i,fl]
        const front=dev.approach(s,i,1).at(-1),back=dev.approach(s,i,-1).at(-1)
        expect(front[1]>back[1]+5,'door order')
        const u=s*bays[i].q,probe=dev.roomPoint(s,i,u*3.82,-1.84)
        const obstacle=dev.w.obstacles.find(b=>Math.hypot(b.x-probe[0],b.z-probe[1])<.02 && Math.abs(b.lo-h-.01)<.03 && Math.abs(b.hi-h-.95)<.03)
        expect(!!obstacle,'lectern')
        const [x,z]=dev.roomPoint(s,i,u*4.8,-1.84)
        expect(z>dev.roomPoint(s,i,0,-1.84)[1],'board is in south')
      }
      where=['landing guardrails',s,fl]
      set(32.2*s,29.42,fl)
      for(let i=0;i<160;i++)mv.step(.07*s,0)
      expect(Math.abs(p.x)<35.88&&Math.abs(p.x)>35.31,p.toArray())
      set(29.13*s,28.67,fl)
      for(let i=0;i<100;i++)mv.step(-s*.07,.05)
      expect(p.z<30.55&&Math.abs(p.x)>24.28,p.toArray())
    }
    const main=model.children.find(m=>m.name===(s>0?'致知楼':'修业楼')+' · 教室与架空层')
    const floors=main.children.filter(m=>m.material.name==='floor')
    function depths(x,z){
      ray.set(new T.Vector3(x,23.55,z),down)
      return ray.intersectObjects(floors,false).filter(h=>h.face.normal.y>.97).map(h=>h.point.y)
    }
    for(let i=0;i<5;i++){
      const {start,q,base,end:span}=bays[i]
      where=['well',s,i+1]
      for(let [u,v] of [[4,.6],[6,-.34],[6.58,1.24]]){
        const deep=depths(s*(38-base-q*v),start+3+(q>0?u:span-u))
        expect(!deep.length,deep)
      }
      for(let end of [-1,1]){
        const pts=dev.approach(s,i,end)
        for(let a=1;a<=3;a++){
          const [x,z]=pts[a],deep=depths(x,z)
          for(let fl=2;fl<=6;fl++)expect(deep.some(t=>Math.abs(t-teach(fl))<.026),{s,i,end,a,fl,x,z,deep})
        }
      }
      for(let fl=2;fl<=6;fl++){
        where=['number map',s,fl,i+1]
        dev.goRoom(s,i,fl)
        const old=p.clone()
        mv.step(.0001,0);check(old.x,old.z,teach(fl))
        expect(place(p)[0].includes(String(100*fl+i+1)),place(p))
        where=['cabinet rail',s,fl,i+1]
        set(s*34.38,start+3+(q>0?5.44:span-5.44),fl)
        for(let d=0;d<65;d++)mv.step(s*q*.052,0)
        expect((38-Math.abs(p.x)-base)*q>2.67,p.toArray())
      }
    }
    for(const t of [9.326,19.39,29.454]){
      where=['Jinde south wall',s,t]
      set(s*t,38.6,1)
      for(let d=0;d<190;d++)mv.step(0,.08)
      expect(p.z<41.15,p.toArray())
    }
  }
  return {checks,errors}
})
for(const [key,name] of [['n','社团日 · 棋艺社'],['k','食堂 · 隔板与座号']]){
  for (let visible of [true,false]){
    await pg.keyboard.press(key)
    if(await pg.evaluate(n=>dev.model.getObjectByName(n)?.visible,name)!==visible) result.errors.push({key,name,visible})
    result.checks++
  }
}
console.log(JSON.stringify(result,null,1));if(result.errors.length)process.exitCode=1
await shot('north',()=>{dev.pos(-34.5,8.1,-24.65);dev.face(Math.PI/2,.06);dev.mode(true)})
await shot('stair',()=>{dev.pos(-38.12,.069,-23.36);dev.face(0,-.27);dev.mode(true)})
await shot('latest',()=>{dev.travel(0)})
await shot('garden2',()=>{dev.pos(-2.35,.069,-19.7);dev.face(Math.PI-.08,-.1);dev.mode(false);dev.weather(true)})
})

