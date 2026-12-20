// Metres in the local frame of either tiered hall. +v points at Gewu and
// +u points towards the garden for the east hall, towards the field for west.
export const entry=.429, rear=2.409, loft=5.109
export const pitch=1.025, upperPitch=.885, riser=.18
export const stairStart=4.05, stairEnd=8.33, stairEdge=-8.48
const clamped=(q,n=1)=>Math.max(0,Math.min(n,q))
const rows=(dist,step,n)=>riser*clamped(Math.floor(dist/step+1e-6),n)

// Keep in sync with CampusMotion.Science for Unity. Upper and lower aisles
// overlap in plan. Only the two rear corner flights connect the levels.
export function lectureHeight(a,z,prev){
  // The arcade passes directly over the south steps at both ends of the
  // campus. Its short southern link absorbs the 14 cm gallery level change.
  if(prev>3.75 && prev<4.55){
    if(a>=25.28 && a<=49.35 && z>=-41.01 && z<=-38.9)return 4.05
    if(a>=25.28 && a<=27.62 && z>=-42.4 && z<-41)return 4.05
    if(a>=33.23 && a<=35.77 && z>=-38.9 && z<=-34)return 4.05+.14*(z+38.9)/4.9
  }
  const q=Math.abs(z+51),v=39-a
  if(Math.abs(v)>10.5)return null
  if(q>10){
    if(q>11.60 || Math.abs(v-5.5)>1.8)return null
    return .069+.36*clamped((11.6-q)/1.2)
  }
  if(v<stairEdge)return rear+(loft-rear)*clamped((q-stairStart)/(stairEnd-stairStart))
  if(prev>3.75 && v<-3)return loft+(q>=8.26?0:rows(-4.65-v,upperPitch,3))
  if(q<=7.15 && v>=6.5)return entry+.16+(v>=6.94 && q<=6.71?.16:0)
  return entry+rows(4-v,pitch,11)
}
