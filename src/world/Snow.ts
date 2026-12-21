import { Color, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry } from 'three'
import { LANE_WIDTH } from '../game/Skier'

// Bend about the skier's tangent so all lane centres stay under the collision model.
export function bend(s: number, d: number) {
  return 8 * (Math.sin((s + d) / 56) - Math.sin(s / 56) - (d / 56) * Math.cos(s / 56))
}
export const drop = (d: number) => -0.00145 * Math.max(0, d - 12) ** 2

export class Snow {
  private last = 0
  readonly mesh
  readonly uniforms = {
    distanceM: { value: 0 },
    title: { value: 1 },
    boost: { value: 0 },
    traces: { value: Array.from({ length: 12 }, () => new Vector3()) },
    rider: { value: new Vector3() },
    tint: { value: new Color() },
  }

  // Store recent contact samples so carved tracks stay in the snow during lane changes.
  track(z: number, rider: Vector3, title: boolean) {
    const { traces, rider: position } = this.uniforms
    if (title || z < this.last) {
      traces.value.forEach((v) => v.copy(rider))
      this.last = z
    } else {
      while (this.last + 0.36 <= z) {
        this.last += 0.36
        const oldest = traces.value.pop()!
        traces.value.unshift(oldest.copy(rider))
      }
    }
    position.value.copy(rider)
  }

  constructor(geometry: BufferGeometry) {
    const material = new MeshStandardMaterial({ roughness: 0.96 })
    this.mesh = new Mesh(geometry, material)
    this.mesh.receiveShadow = true
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms)
      const vars = `
        varying vec2 snow;
        uniform float distanceM, title, boost;
        uniform vec3 rider, tint;
        uniform vec3 traces[12];
      `
      shader.vertexShader =
        vars +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float d=-position.z, a=distanceM/56.;
        snow=position.xz;
        if(title < .5) {
          transformed.x+=8.*(sin(a+d/56.)-sin(a)-d/56.*cos(a));
          transformed.y-=.00145*pow(max(0.,d-12.),2.);
        }
      `,
        )
      shader.fragmentShader =
        vars +
        `
        float speck(vec2 p) {
          vec3 h=fract(vec3(p.xyx)*.1031);
          h+=dot(h,h.yzx+33.33);
          return fract((h.x+h.y)*h.z);
        }
        float line(float d,float w) {
          float aa=max(.001,fwidth(d)*.7);
          return 1.-smoothstep(w-aa,w+aa,abs(d));
        }
      ` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float x=snow.x, z=snow.y-distanceM;
        float farFade=1.-smoothstep(3.,65.,-snow.y);
        vec3 col=mix(vec3(.64,.825,.97),vec3(.884,.919,.983),smoothstep(-31.,7.,snow.y));
        float grain=speck(floor(snow*vec2(116.,75.)));
        col+=.038*(grain-.5);
        float streak=speck(floor(vec2(x*108.,z*.53)));
        col+=.03*(streak-.5)*farFade;
        if(title < .5) {
          float lane=${LANE_WIDTH.toFixed(2)};
          float edge=abs(x);
          col=mix(col,vec3(.53,.735,.88),smoothstep(3.7,7.,edge)*.7);
          col-=vec3(.15,.105,.039)*line(edge-lane*.5,.06)*farFade;
          col-=vec3(.25,.175,.073)*line(edge-lane*1.52,.09)*farFade;
          float dash=1.-smoothstep(1.25,1.31,mod(z,4.));
          col=mix(col,vec3(.15,.6,.76),line(edge-lane*.5,.066)*dash*farFade*.67);
          float sampleAt=clamp(snow.y/.36,0.,10.99);
          int j=int(sampleAt);
          vec3 trail=mix(traces[j],traces[j+1],fract(sampleAt));
          float stripe=abs(x-trail.x);
          float trace=line(stripe-.171,.029)*smoothstep(.12,.63,snow.y);
          col-=vec3(.26,.18,.09)*trace*(1.-smoothstep(.1,.8,trail.y));
          if(boost>.0 && snow.y>.4 && stripe<.32) {
            col=stripe<.1?vec3(.99,.6,0.):stripe<.21?vec3(.99,.16,.003):vec3(.9,.043,.01);
          }
        } else {
          vec2 delta=snow-rider.xz;
          float d=max(0.,-delta.y);
          float scale=clamp(.41+.55*rider.x,.50,1.);
          float path=delta.x-scale*(1.08*sin(d*.744)-.59*smoothstep(.6,3.8,d));
          float width=scale*(.405+.053*d);
          if (title>1.5) {
            path = x-.63-.82*sin(-snow.y*.77+.58);
            width = .46+.04*d;
          }
          float trail=line(path,width)*(title>1.5?1.:smoothstep(.05,.4,d))*(1.-smoothstep(9.,21.,d));
          vec3 stripe=path<-.33*width?vec3(1.,.57,.025):path<.33*width?vec3(1.,.185,.03):vec3(.88,.044,.01);
          col=mix(col,stripe,trail*.88);
          float ripples=sin(3.*x+8.*z+cos(x*2.5))*.5+.5;
          col-=vec3(.105,.07,.026)*ripples*farFade;
        }
        float blob=exp(-dot((snow-rider.xz)*vec2(2.6,1.65),(snow-rider.xz)*vec2(2.6,1.65)));
        col*=1.-.4*blob*exp(-rider.y);
        diffuseColor.rgb*=col*tint;
      `,
        )
    }
  }
}
