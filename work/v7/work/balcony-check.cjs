const test=require('./test.cjs'),assert=require('node:assert/strict')
test(async (pg,shot)=>{
 const result=await pg.evaluate(()=>{
   const {w,p,portal,doors,place,model,mv,roomPoint,approach,T}=dev
   let checks=0,errors=[],tag='',d
   const near=()=>d.local(p.x,p.z).map(v=>+v.toFixed(3))
   const expect=(ok,id,val)=>{checks++; if(!ok&&errors.length<45) errors.push({tag,id,val})}
   function move(x,z,check=true){
     const dx=x-p.x,dz=z-p.z,n=Math.ceil(Math.hypot(dx,dz)/.041)
     for(let j=0;j<n;j++)mv.step(dx/n,dz/n)
     if(check)expect(Math.hypot(p.x-x,p.z-z)<.064&&Math.abs(p.y-d.Y)<.02,'walk',[near(),d.local(x,z).map(v=>+v.toFixed(3))])
   }
   function toggle(){portal();for(let j=0;j<20;j++)doors.update(.05)}
   const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
   model.updateMatrixWorld(true)
   const floors=[];model.traverse(m=>{if(m.isMesh&&m.material.name==='floor')floors.push(m)})
   expect(w.balconies.length===50,'total',w.balconies.length)
   for(d of w.balconies){
     const {s,i,Y,fl,pt}=d
     tag=[s,100*fl+i+1]
     const r=-s*(i===4?-1:1),arr=approach(s,i,-1)
     p.set(arr[0][0],Y,arr[0][1])
     for(let a of arr.slice(1))move(...a)
     move(...roomPoint(s,i,3.67*r,-3.8))
     move(...pt(0,.79))
     move(...pt(0,-.31))
     expect(place(p)[0].includes('小阳台'),'name',place(p))
     expect(doors.nearby()===d,'object',doors.nearby()?.group.name)
     // Real triangles under the occupant, and no holes at the joint.
     if(fl===5)for(const u of [-.26,0,.26]){
       const [x,z]=pt(u,-.35)
       ray.set(new T.Vector3(x,Y+.25,z),down);ray.far=.3
       const hit=ray.intersectObjects(floors,false)
       expect(hit.length&&Math.abs(hit[0].point.y-Y)<.02,'floor',[x,z,hit[0]?.point.y])
     }
     for(let a of [-.78,0,.78]){
       move(...pt(0,.3));move(...pt(0,0))
       move(...pt(.98*Math.sin(a),-.98*Math.cos(a)),false)
       const [u,v]=near()
       expect(v<-.10&&Math.hypot(u,v)<.445,'guard',[u,v])
     }
     move(...pt(0,.5));move(...pt(0,1.35))
     toggle();expect(d.phase===0,'shut',d.phase)
     move(...pt(0,-.32),false);expect(near()[1]>.32,'stopped',near())
     move(...pt(0,1.35));toggle();expect(d.phase===1,'open',d.phase)
     move(...pt(0,-.34));move(...pt(0,.79));move(...roomPoint(s,i,3.67*r,-3.8))
     for(let a of arr.reverse())move(...a)
   }
   return {checks,errors}
 })
 console.log(JSON.stringify(result))
 if(result.errors.length)process.exitCode=1
 await pg.keyboard.press('p');await pg.keyboard.type('105');await pg.keyboard.press('Enter')
 await pg.waitForTimeout(330)
 assert.ok((await pg.locator('#enter').textContent()).includes('关阳台门'))
 await pg.keyboard.press('e')
 await pg.waitForFunction(()=>dev.doors.nearby().phase===0,null,{timeout:16000})
 await shot('closed')
 await pg.locator('#enter').click()
 await pg.waitForFunction(()=>dev.doors.nearby().phase===1,null,{timeout:16000})
 await pg.keyboard.down('w')
 await pg.waitForFunction(()=>dev.place(dev.p)[0].includes('小阳台'),null,{timeout:16000})
 await pg.keyboard.up('w')
 console.log(await pg.evaluate(()=>[dev.p.toArray(),dev.place(dev.p)]))
 await shot('balcony')
})
