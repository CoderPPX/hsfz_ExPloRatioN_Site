// Coordinates use the gym's existing rotated footprint. The high end of the
// public stair is 7.84 m farther east than its foot. All four hall doors lead
// onto a continuous upper ring, also accessible from the other end of the stair.
export function sportsFoyer(w) {
  const hall=12.15,g=.069,rise=(hall-g)/3,rail='#849598',navy='#254b60',jade='#207967'
  const cream='#fff6df',stone='#c4b8a8',red='#9d422d',H=Math.PI/2
  const b=(x,y,z,a,h,d,c,m='plain')=>w.box(x,y,z,a,h,d,c,0,m)
  const solid=(x,y,z,a,h,d,c,m='tiles')=>w.wall(x,y,z,a,h,d,c,0,m)
  const bar=(x,y,z,X,Y,Z,r=.035,c=rail)=>w.beam(x,y,z,X,Y,Z,r,c,9,'brushed')
  const glow=(x,y,z,a,d)=>b(x,y,z,a,.049,d,'#fff5d7','light')
  const sign=(str,x,y,z,a,h,r=0,col=navy)=>w.sign(str,x,y,z,a,h,'#fff9da',col,r)
  const slab=(x1,x2,z1,z2,y,h,c=stone,m='granite')=>b((x1+x2)/2,y-h/2,(z1+z2)/2,x2-x1,h,z2-z1,c,m)
  w.group('体育馆 · 首层门厅及操场通道')
  slab(13.04,18.42,-21,21,g,.049,'#e2d5c0')
  for(const s of [-1,1]){
    solid(15.76,5.96,s*20.91,5.4,11.82,.24,cream)
    slab(18.35,19.65,s*6.86-2.02,s*6.86+2.02,.465,.42,'#ad8f7f')
    w.tilt(17.36,.204,s*6.86,2.019,.128,4.04,'#c7b5a1',0,Math.atan2(.396,1.98),'granite')
    for(const t of [-1,1]){
      const v=s*6.86+t*1.99
      // Keep the stair-side end of the rail clear for a direct turn onto the flight.
      const start=s>0&&t<0?2:0, lo=16.37+.66*start
      w.hit((lo+18.35)/2,.483,v,18.43-lo,.932,.109)
      for(let i=start;i<=3;i++){
        const x=16.37+i*.66,y=g+.132*i
        bar(x,y,v,x,y+.882,v)
      }
      for(const y of [.54,.963])bar(lo,y+.132*start,v,18.35,y+.396,v,.043)
    }
    for(let j=0;j<=3;j++)b(18.08-j*.37,.422-j*.074,6.86*s,.046,.017,3.89,'#e7d2a4')
  }
  for(let i=-7;i<=7;i++){
    b(13.182,6.738,i*2.73,.13,9.8,.072,'#ece2cd')
    if(i%2===0)glow(14,7.12,i*2.73,.11,1.53)
  }
  b(13.123,10.84,0,.22,1.99,41.82,cream,'tiles')
  // End wall to field. The door, jambs and the passage align with the slot
  // in both the basketball bleachers and the north facade.
  slab(6.36,9.8,-46.85,-20.98,g,.042,'#d3c5ae')
  // This apron continues all the way to the green strip outside lane eight.
  for(let i=0;i<9;i++)b(8.08,g+.001,-35.6-i*1.296,3.4,.003,.021,'#998c7b')
  for(let s of [-1,1]){
    const x=8.08+s*1.695
    solid(x,1.746,-27.74,.125,3.42,13.51,cream)
    b(x-.087*s,.549,-27.74,.067,.966,13.51,navy)
    b(x-.09*s,1.078,-27.74,.07,.066,13.51,'#eba950')
    bar(x-.117*s,.992,-34.74,x-.117*s,1.741,-34.74,.047)
    solid(x,1.574,-34.65,.19,3.14,.35,navy)
    b(x-.22*s,.065,-40.73,.133,.016,11.87,'#f7e8c3')
  }
  solid(8.08,3.236,-27.74,3.37,.208,13.56,cream)
  for(let i=0;i<4;i++)glow(8.08,3.1,-22.31-i*3.49,1.84,.182)
  b(8.08,3.143,-34.043,3.47,.142,1.476,rail,'brushed')
  w.group('体育馆 · 西低东高大楼梯')
  const edge=14.83,far=18.25,mid=(far+edge)/2
  const hand=(x,y,z,Y,Z)=>{
    const n=Math.max(2,Math.ceil((z-Z)/.84))
    for(let i=0;i<=n;i++){
      const h=y+(Y-y)*i/n,v=z+(Z-z)*i/n
      bar(x,h,v,x,h+1.06,v,.031)
      if(i===0)continue
      w.hit(x,h+.386,v+(z-Z)/(2*n),.102,1.44,(z-Z)/n,0,false)
    }
    for(let h of [.16,.54,.99,1.061])bar(x,y+h,z,x,Y+h,Z,h>1?.053:.023,h>1?'#bb945f':rail)
  }
  for(let i=0;i<3;i++){
    const z=4-i*8.44,y=g+i*rise
    for(let j=0;j<24;j++){
      const t=z-(j+.5)*6.64/24,h=y+rise*(j+1)/24
      b(mid,h-.166,t,3.42,.332,.281,'#aaa69c','granite')
      b(mid,h-.021,t,3.422,.042,.281,'#e1d8ca','granite')
      b(mid,h-.013,t+.133,3.409,.029,.038,'#f5c663')
      b(mid,h+.002,t+.077,3.34,.005,.024,'#655952')
      if(i===0&&j<16){
        b(mid,(h+g)/2-.091,t,3.35,h-g,.277,'#c9b39d','tiles')
        // The analytic stair surface carries the player. Per-tread blocks would 
        // catch the leading edge of their collision cylinder two steps ahead.
        if(j===15)w.hit(mid,1.134,t,3.35,2.13,.16)
      }
    }
    if(i===0)for(const x of [edge+.072,far-.072])
      w.hit(x,1.195,1.783,.105,2.33,4.434,0,false)
    w.tilt(mid,y+rise/2-.219,z-3.32,3.4,.142,Math.hypot(rise,6.64),'#c9c3b6',Math.atan2(rise,6.64))
    for(const x of [edge+.072,far-.072]){
      hand(x,y+.082,z,y+rise+.082,z-6.64)
      if(i<2)hand(x,y+rise+.082,z-6.64,y+rise+.082,z-8.44)
    }
    if(i<2)slab(edge,far,z-8.44,z-6.64,y+rise,.265,'#e6d9c0')
    for(let j=0;j<3;j++){
      const v=z-1.24-j*2.35,h=y+1.69+j*1.415
      b(18.286,h,v,.136,.316,.582,navy)
      b(18.198,h,v,.054,.141,.46,'#ffe9b0','light')
    }
    sign((i+2)+'F',18.334,y+rise+1.751,z-7.02,1.188,1.15,-H,red)
  }
  // The gallery forms a full loop. These are actual slabs with an open stair well.
  w.group('体育馆 · 四楼环廊')
  for(const [x,X,z,Z] of [[-18.48,-15.93,-34.15,34.15],[-15.93,13.136,-34.15,-26.86],[-15.93,13.136,26.86,34.15],[13.136,edge,-34.15,34.15],[edge,18.48,-34.15,-19.52],[edge,18.48,4,34.15]]){
    slab(x,X,z,Z,hall,.307,'#e7d7ba')
  }
  for(const s of [-1,1]){
    const x=s<0?-17.141:14.084
    b(x,15.633,0,2.461,.208,53.75,cream)
    for(let t=-6;t<=6;t++)glow(x,15.487,t*4.11,.216,1.82)
    b(0,15.613,s*30.495,36.8,.22,7.31,cream)
    for(let t=-3;t<=3;t++)glow(t*4.84,15.472,s*30.5,2.273,.258)
  }
  for(let j=0;j<6;j++)glow(16.74,15.457,-23.92+j*4.55,2.21,.17)
  b(16.803,15.63,-.07,3.33,.21,53.69,cream)
  hand(edge+.015,hall,4,hall,-19.49)
  for(const h of [.11,.52,1.085])bar(edge,hall+h,4,far,hall+h,4,.041)
  for(let i=0;i<=5;i++)bar(edge+.684*i,hall,4,edge+.684*i,hall+1.09,4,.028)
  w.hit(mid,hall+.547,4,3.42,1.094,.093)
}
