/** 竖直圆柱上的螺旋：每个图文相框都有圆周角度与独立高度。 */
export function honorCylinderPose(distance, width, height) {
 const radius = Math.max(190, width * .38);
 const theta = distance * Math.PI * .4;
 return {x:radius*Math.sin(theta),y:distance*height*.46,z:radius*(Math.cos(theta)-1),theta,depth:Math.cos(theta),radius};
}

/** Tangent panels share the orbit's exact cylinder, including its local curvature. */
export function honorCylinderBand(index, count, arcWidth, radius) {
 const step=arcWidth/(radius*count),angle=((index+.5)/count-.5)*arcWidth/radius;
 return {angle,x:radius*Math.sin(angle),z:radius*(Math.cos(angle)-1),width:2*radius*Math.tan(step/2)};
}
