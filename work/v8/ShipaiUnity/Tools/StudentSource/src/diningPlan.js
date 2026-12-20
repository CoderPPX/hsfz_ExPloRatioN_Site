// u points south (visitor's right), v points west, towards the playing courts.
export const diningX=130,diningZ=-70
export const foodPoint=(u,v)=>[diningX-v,diningZ+u]
export const foodHeading=angle=>angle+Math.PI/2
export const shopU=-11.5,shopV=41.35
export const doorBays=[15.08,18.98,26.86,30.67]
export const tableUnits=[
 ...[-24.2,-21,-17.8,-14.6,-11.4,-8.2].flatMap(u=>[17.08,21,25,28.75].map(v=>[u,v])),
 ...[7.85,11.38,14.91,18.44].flatMap(u=>[-1.45,6.12].map(v=>[u,v]))
]
export const annexTables=[
 ...[-29.87,-25.07].flatMap(u=>[33.81,38.157].map(v=>[u,v])),
 ...[-21.19,-18.15,-4.82].map(u=>[u,38.17]),
 ...[22.95,26.15,29.35].flatMap(u=>[-9.1,-4.96,-.82,3.32,7.46].map(v=>[u,v]))
]
export function diningArea(x,z){
  const u=z-diningZ,v=diningX-x
  if(u>=-31.1&&u<=21.1&&v>=-13.5&&v<13.5)
    return u>5.5&&v<8.5?'右侧餐室':u>5.5?'露天餐区出口':u< -4?'售餐区':'一楼过厅'
  if(u>=21&&u<31&&v>-12&&v<14)return '宿舍旁露天餐区'
  if(v>=13.5&&v<=41.5&&u>=-31.1&&u<=4.5){
    if(v>=32)return u<-23?'小餐厅':u<-6.9&&u>=-16.1?'小卖部':'露天餐区'
    if(u< -26.35)return '回收走廊'
    if(u< -6.3)return '大餐厅'
    if(u< -2&&v>19)return '洗手台'
    return '门前'
  }
  if(v>41.5&&v<49&&Math.abs(u-shopU)<5)return '小卖部门前'
  return null
}
