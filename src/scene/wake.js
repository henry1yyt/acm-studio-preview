import { sternZ } from "./yacht-hull.js";

const offsets = [0, 8, 21, 40, 64];
const wakeLength = offsets[offsets.length - 1];
const sampleSpacing = 1.6;

export function createSternWake(T) {
  const origin = new T.Vector3();
  const pose = new T.Vector4();
  const path = offsets.map(() => new T.Vector3());
  const history = [];
  let scale = 0;

  return {
    pose,
    path,
    get sampleCount() {
      return history.length;
    },
    update(boat, voyage) {
      const headingX = -Math.sin(voyage.yaw);
      const headingZ = -Math.cos(voyage.yaw);
      const distance = voyage.distance;
      origin.set(0, 0, sternZ);
      boat.localToWorld(origin);
      pose.set(origin.x, origin.z, headingX, headingZ);

      const previous = history[history.length - 1];
      const advance = previous ? distance - previous.distance : 0;
      if (!previous || scale !== boat.scale.x || advance < 0 || advance > 4) {
        // Start with an established wake, and discard any discontinuous path after a resize or mode switch.
        scale = boat.scale.x;
        history.length = 0;
        for (let i = offsets.length - 1; i >= 0; i--) {
          const behind = offsets[i];
          history.push({
            distance: distance - behind,
            x: origin.x - headingX * behind,
            z: origin.z - headingZ * behind,
          });
        }
      } else if (advance >= sampleSpacing) {
        history.push({ distance, x: origin.x, z: origin.z });
      }
      while (
        history.length > 2 &&
        history[1].distance <= distance - wakeLength
      ) {
        history.shift();
      }

      let index = history.length - 1;
      let newer = { distance, x: origin.x, z: origin.z };
      for (let i = 1; i < offsets.length; i++) {
        const target = distance - offsets[i];
        while (history[index].distance > target) newer = history[index--];
        const older = history[index];
        const blend =
          (target - older.distance) / (newer.distance - older.distance);
        path[i].set(
          older.x + (newer.x - older.x) * blend - origin.x,
          older.z + (newer.z - older.z) * blend - origin.z,
          offsets[i],
        );
      }
    },
  };
}

// Evaluated on the water itself so the swells, depth test and lighting also apply to the wake.
export const sternWakeShader = /* glsl */ `
 uniform vec4 uHullPose;
 uniform float uHullScale;
 uniform vec3 uWakePath[${offsets.length}];

 vec2 yachtWater(vec2 world, float windTexture, float foamTexture){
   vec2 rel=world-uHullPose.xy;
   vec2 heading=uHullPose.zw;
   float forward=dot(rel,heading);
   float side=abs(dot(rel,vec2(-heading.y,heading.x)));
   float alongHull=forward/uHullScale, offHull=side/uHullScale;
   float shade=0., froth=0.;

   // Tuck the darkest water against the hull, fading the small broken bow wave into the swell.
   if(alongHull > -1.4 && alongHull < 10.8 && offHull < 3.2){
     float beam=mix(.78,1.62,smoothstep(0.,4.3,alongHull))*(1.-smoothstep(5.5,10.1,alongHull));
     float proximity=1.-smoothstep(.07,1.03,offHull-beam);
     shade=proximity*smoothstep(-1.4,.4,alongHull)*(1.-smoothstep(9.3,10.65,alongHull));
     float curl=.13+(10.15-alongHull)*.39;
     float crest=1.-smoothstep(.04,.54,abs(offHull-curl+(foamTexture-.5)*.33));
     float bowEnvelope=smoothstep(5.1,7.4,alongHull)*(1.-smoothstep(9.85,10.65,alongHull));
     froth=.32*crest*bowEnvelope*smoothstep(.22,.73,windTexture*.44+foamTexture*.56);
   }

   if(forward < 1.5 && forward > -${wakeLength + 4}. && side < 25.){
     float best=1.e6, downstream=0.;
     for(int i=0;i<${offsets.length - 1};i++){
       vec3 a=uWakePath[i], b=uWakePath[i+1];
       vec2 span=b.xy-a.xy;
       float fraction=clamp(dot(rel-a.xy,span)/max(dot(span,span),.001),0.,1.);
       vec2 crossTrack=rel-mix(a.xy,b.xy,fraction);
       float delta=dot(crossTrack,crossTrack);
       if(delta < best){
         best=delta;
         downstream=mix(a.z,b.z,fraction);
       }
     }
     float crossTrack=sqrt(best);
     float life=1.-smoothstep(22.,${wakeLength}.,downstream);
     float attached=1.-smoothstep(-.85,1.5,forward);
     float channel=uHullScale*.72+downstream*.05;
     float stagger=(windTexture-.5)*1.75+(foamTexture-.5)*.72;
     float body=1.-smoothstep(channel*.20,channel,crossTrack+stagger);
     float split=uHullScale*.49+downstream*.24;
     float feathers=1.-smoothstep(.06,.72+downstream*.019,abs(crossTrack-split+stagger));
     if(body+feathers > .02 && life > .01){
       // Generate grain only on visible foam, in world space so it stays on the water.
       float bubbles=noise(world*vec2(1.86,2.37)+vec2(windTexture,foamTexture)*1.2);
       float lace=smoothstep(.46,.75,bubbles*.63+foamTexture*.37);
       float fresh=1.-smoothstep(6.,23.,downstream);
       float churn=body*(.09+lace*(.24+.24*fresh));
       float patches=smoothstep(.40,.73,windTexture*.44+foamTexture*.26+bubbles*.30);
       froth=max(froth,attached*life*(churn+feathers*patches*.39));
     }
   }
   return vec2(shade,froth);
 }
`;
