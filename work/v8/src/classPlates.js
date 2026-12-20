// Each row is a storey, each wing ordered 01..05. Keep the room number
// separate from the homeroom assignment so either can change independently.
const classes={
  2:{west:[1,2,3,4,null],east:[9,8,7,6,5]},
  3:{west:[null,null,null,null,null],east:[10,11,12,13,null]},
  4:{west:[11,12,13,null,null],east:[11,12,13,null,null]},
  5:{west:[10,9,7,6,8],east:[10,9,7,6,8]},
  6:{west:[1,2,3,4,5],east:[1,2,3,4,5]}
}

export function classPlate(s,floor,i){
  const row=classes[floor],n=(s>0?row.east:row.west)[i]
  const grade=floor<=3?'高二':s>0?'高三':'高一'
  return {room:(s>0?'东':'西')+(floor*100+i+1),label:n?grade+n+'班':''}
}

export function mountClassPlates(w,y,s,floor,i){
  const {room,label}=classPlate(s,floor,i)
  for(const sign of [-1,1]){
    const x=sign*3.655
    w.box(x,y+3.196,2.448,1.231,.686,.093,'#b4b6ae',0,'metal')
    w.box(x,y+3.196,2.496,1.19,.646,.018,'#164c53')
    w.sign(room,x,y+(label?3.35:3.196),2.512,1.033,label ? .301 : .394,'#fff9e8')
    if(label){
      w.box(x,y+3.045,2.507,1.17,.292,.012,'#f9f5e7')
      w.sign(label,x,y+3.045,2.519,1.024,.265,'#153f44','#f9f5e7')
    }
    for(const end of [-1,1])w.beam(x+.549*end,y+3.35,2.502,x+.549*end,y+3.35,2.516,.013,'#c3c7bb',8,'metal')
  }
}
