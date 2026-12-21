import { BackSide, Color, Mesh, ShaderMaterial, Vector3, type BufferGeometry } from 'three'

export const light = [
  { high: 0x098ec4, low: 0xffedcd, fog: 0xc0dfeb, sun: 0xfff1d5, ambient: 0xe6f6ff, rock: 0xffffff },
  { high: 0x755899, low: 0xffad66, fog: 0xffbda5, sun: 0xffba77, ambient: 0xffdfef, rock: 0xfda8ac },
  { high: 0x102348, low: 0x61c2d4, fog: 0x699fc6, sun: 0xabd5ff, ambient: 0xa1bce4, rock: 0x7896c7 },
]

export function makeSky(geometry: BufferGeometry) {
  return new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: {
        high: { value: new Color() },
        low: { value: new Color() },
        sun: { value: new Vector3() },
        night: { value: 0 },
        time: { value: 0 },
      },
      side: BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 ray;
      uniform vec3 high,low,sun;
      uniform float night,time;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec3 d=normalize(ray);
        float h=max(d.y,0.);
        vec3 sky=mix(low,high,smoothstep(-.018,.223,h));
        sky=mix(sky,high*.42,smoothstep(.175,.52,h));
        vec2 p=d.xy*vec2(7.,36.)+time*.009;
        float n=noise(p)*.65+noise(p*2.35)*.25+noise(p*5.7)*.1;
        sky=mix(sky,vec3(1.,.95,.84),smoothstep(.49,.88,n)*(.62-.57*night));
        float dist=distance(d,normalize(sun));
        vec3 glow=mix(vec3(1.,.78,.31),vec3(.7,.9,1.),night);
        sky+=glow*(.38-.25*night)*exp(-max(0.,dist-.067)*17.);
        vec3 disc=mix(vec3(1.,.827,.31),vec3(1.,.205,.019),smoothstep(.0,.14,sun.y-d.y+.055));
        disc=mix(disc,vec3(.9,.97,1.),night);
        sky=mix(sky,disc,1.-smoothstep(.070,.0715,dist));
        vec2 cell=d.xy*145.;
        float star=step(.973,hash(floor(cell)))*(1.-smoothstep(.02,.17,length(fract(cell)-.5)));
        sky+=star*night;
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
}
