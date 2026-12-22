import * as T from 'three'

// Long classrooms have a large enclosing sphere. A room above or behind the
// player may still pass Three's default sphere test. Clip its actual box,
// without hiding anything from shadow updates or offline reflection captures.
export function campusCulling(model){
  const bounds=[],hidden=[],frustum=new T.Frustum(),vp=new T.Matrix4()
  model.updateMatrixWorld(true)
  for(const group of model.children){
    if(group.userData.row||group.name.startsWith('自华园 · ')){
      const box=new T.Box3().setFromObject(group).expandByScalar(.04)
      bounds.push({node:group,box})
      continue
    }
    if(group.children.some(o=>!o.isMesh)||!group.matrixWorld.equals(new T.Matrix4()))continue
    for(const node of group.children){
      if(node.userData?.cullBox){bounds.push({node,box:node.userData.cullBox});continue}
      if(node.isInstancedMesh||node.frustumCulled===false)continue
      const geo=node.geometry
      // Merged static kits. Moving doors, actors and lifts have their own
      // transforms and are intentionally left to the normal object tests.
      if(geo.attributes.position.count<600||!node.matrixWorld.equals(group.matrixWorld))continue
      if(!geo.boundingBox)geo.computeBoundingBox()
      bounds.push({node,box:geo.boundingBox.clone().expandByScalar(.25)})
    }
  }
  const identity=new T.Matrix4()
  return {
    clip(camera){
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const desc of bounds){
        const {node,box}=desc
        if(!node.visible||node.isMesh&&(!node.parent.matrix.equals(identity)||!node.matrix.equals(identity)))continue
        if(!frustum.intersectsBox(box)){hidden.push(node);node.visible=false}
      }
    },
    reset(){for(const node of hidden)node.visible=true;hidden.length=0}
  }
}