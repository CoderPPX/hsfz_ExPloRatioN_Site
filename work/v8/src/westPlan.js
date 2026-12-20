// +Z south. Relative heights use the same 69 mm foot datum as the campus.
// The approach and the garden share a plinth. Two low risers at the library.
export const plaza=2.229,reading=2.469
const clamp=t=>Math.max(0,Math.min(1,t))
export function westHeight(x,z,last){
  if(x>-67.45||x< -124.1||z<1.85||z>83)return null
  if(z<28.8 && x<=-74.9&&x>=-113.1) return plaza+.24*clamp((28.8-z)/.8)
  if(x>=-74 && z>=28.8 && z<=37.8)return .069+2.16*clamp((-67.5-x)/6.5)
  if(x<=-74&&x>=-113.1&&z>=27.9&&z<39)return plaza
  // SE diagonal portico
  const v=(x+z+14)*Math.SQRT1_2, u=(x-z+151)*Math.SQRT1_2
  if(v>=0 && v<=8.9 && Math.abs(u)<6.2)
    return plaza-2.16*clamp((v-3.3)/5.4)
  if(x> -74||z<39||z>77.1||v>.12||x< -113.1&&z<49)return null
  if(z<55.5||x> -101.9)return plaza
  const l=Math.max(0,Math.min(5,Math.round((last-plaza)/3.8)))
  if(x>=-115.9&&x<=-111.6&&z>=57&&z<=62.45){
    const halfLanding=z<=58.95
    const a=halfLanding?1:x>=-113.75?clamp((62.45-z)/3.5):1+clamp((z-58.95)/3.5)
    const f=Math.max(0,Math.min(4,Math.round((last-plaza)/3.8-.5*a)))
    return plaza+3.8*f+a*1.9
  }
  return plaza+l*3.8
}
export function westPlace(x,z,y){
  if(x>-60||z<1||z>85)return
  if(x>=-113.15&&x<=-74.88&&z>=1.85&&z<=28.06)return [x> -89.4&&z>18?'图书馆 · 入馆大厅':'图书馆 · 阅览室',6]
  if(x>=-74&&x<=-67.5&&z>=28.8&&z<=37.8)return ['图书馆 · 大台阶',-1]
  if(x>=-113.15&&x<=-74&&z>28&&z<39)return ['图书馆 · 门前平台',-1]
  if(x< -104&&x>=-111.3&&z>40&&z<48.3)return ['聚菁园 · 咖啡屋',25]
  if(x>=-104&&x<=-84&&z>=39&&z<=62&&x+z<=-27)return ['聚菁园',25]
  if(y>1.98&&x<=-74&&x>=-124&&z>=39&&z<=79){
    const level=Math.round((y-plaza)/3.8)+1
    const room=x>=-120.8&&x<=-102.8&&z>=65.75&&level>=4
    return ['德政楼 · '+(room?(level===4?'408 会面室':(level===5?'513':'605')+' 会议室'):z<55?'北门厅':x< -101?level+'F 西翼':'大厅'),24]
  }
  if(x<-60&&z<39)return ['图书馆旁',-1]
}

