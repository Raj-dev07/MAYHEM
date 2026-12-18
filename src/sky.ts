import * as T from 'three'
import { clamp } from './atlas'
export const forecasts = ['Clear', 'Cloudy', 'Rain', 'Fog', 'Thunderstorm']
export function tide(t: number) {
  return 0.72 * Math.sin(t * 0.023)
}
export function wave(x: number, z: number, t: number) {
  return (
    tide(t) +
    0.14 * Math.sin(x * 0.53 + z * 0.32 + t * 1.7) +
    0.08 * Math.sin(z * 0.86 - x * 0.25 + t * 2.1)
  )
}
const noise = `
float rand(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.54);}
float noise(vec2 p){vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.5+noise(p*2.2)*.25+noise(p*4.4)*.15+noise(p*9.)*.1;}`
export class Atmosphere {
  sun = new T.DirectionalLight(0xffdda0, 3)
  fill = new T.HemisphereLight(0xfff6f0, 0xe8abac, 1.7)
  fog = new T.FogExp2(0xffb687, 0.00155)
  uniforms = {
    time: { value: 0 },
    day: { value: 1 },
    storm: { value: 0 },
    sun: { value: new T.Vector3() },
    tide: { value: 0 },
    dusk: { value: 1 },
  }
  sky: T.Mesh
  water: T.Mesh
  rain: T.LineSegments
  constructor(scene: T.Scene) {
    const header = `varying vec3 pos; uniform vec3 sun;uniform float day,time,storm,tide,dusk;` + noise
    this.sky = new T.Mesh(
      new T.SphereGeometry(6600, 32, 20),
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        side: T.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:
          header +
          `
 void main(){
 vec3 d=normalize(pos); float h=max(0.,d.y);float dist=distance(d,sun);
 vec3 horizon=mix(vec3(.66,.87,1.),vec3(1.,.64,.38),dusk);
 vec3 middle=mix(vec3(.19,.64,.92),vec3(.96,.39,.43),dusk);
 vec3 top=mix(vec3(.03,.23,.57),vec3(.16,.16,.43),dusk);
 vec3 col=mix(horizon,middle,smoothstep(0.,.24,h));
 col=mix(col,top,smoothstep(.09,.57,h));
 col=mix(vec3(.022,.048,.135)+.09*exp(-h*8.),col,day);
 col+=vec3(1.,.45,.14)*exp(-dist*4.)*.84;
 col=mix(col,vec3(1.,.998,.81),1.-smoothstep(.057,.059,dist));
 col+=smoothstep(.997,1.,rand(floor(d.xy*470.+d.z*51.)))*(1.-day);
 col+=vec3(.82,.9,1.)*(1.-smoothstep(.024,.026,length(d+sun)));
 vec2 uv=d.xz/(h+.045)*vec2(1.,2.8)+time*.004;
 float cloud=smoothstep(.47-storm*.27,.72,fb(uv))*smoothstep(0.,.135,h);
 col=mix(col,mix(vec3(.25,.28,.43),mix(vec3(1.),vec3(1.,.65,.55),dusk),day),cloud*(.54+storm*.38));
 col=mix(col,vec3(.33,.39,.5)*(.28+.72*day),storm*.82);
 gl_FragColor=vec4(col,1.);
 }`,
      }),
    )
    this.sky.renderOrder = -10
    const sea = new T.PlaneGeometry(1, 1, 94, 94).rotateX(-Math.PI / 2)
    const attr = sea.attributes.position
    for (let i = 0; i < attr.count; i++) {
      const s = (v: number) => v * (290 + v * v * 30000)
      attr.setXYZ(i, s(attr.getX(i)), 0, s(attr.getZ(i)))
    }
    sea.computeBoundingSphere()
    this.water = new T.Mesh(
      sea,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: this.uniforms,
        vertexShader: `varying vec3 pos;uniform float time,tide;
 void main(){pos=(modelMatrix*vec4(position,1.)).xyz;
 float a=pos.x*.53+pos.z*.32+time*1.7,b=pos.z*.86-pos.x*.25+time*2.1;
 pos+=vec3(.09*cos(a),tide+.14*sin(a)+.08*sin(b),.05*cos(b));
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
        fragmentShader:
          header +
          `
 void main(){vec3 v=normalize(cameraPosition-pos);float h=abs(v.y);
 float n=noise(pos.xz*vec2(.6,2.)+time*.39)+.45*noise(pos.xz*vec2(2.,5.)-time*.34);
 vec3 col=mix(vec3(.03,.52,.57),mix(vec3(.38,.71,.88),vec3(.91,.47,.43),dusk),pow(1.-h,5.)*.86);
 float spec=dot(normalize(-v.xz),normalize(sun.xz));col+=vec3(1.,.58,.21)*pow(max(spec,0.),78.)*smoothstep(.43,1.,n)*1.45;
 col+=.12*(n-.7);col=mix(col,vec3(.46,.55,.64),storm*.6);
 col*=.12+.88*day;
 if(cameraPosition.y<tide-.1)col=vec3(.04,.44,.54);
 gl_FragColor=vec4(col,1.);}`,
      }),
    )
    const drops = []
    for (let i = 0; i < 800; i++) {
      const x = Math.random() * 44 - 22,
        z = Math.random() * 44 - 22,
        y = Math.random() * 24
      drops.push(x, y, z, x + 0.08, y - 0.62, z)
    }
    this.rain = new T.LineSegments(
      new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(drops, 3)),
      new T.LineBasicMaterial({ color: 0xc8eaff, transparent: true, opacity: 0.55 }),
    )
    scene.add(this.sky, this.water, this.sun, this.sun.target, this.fill, this.rain)
    scene.fog = this.fog
    const c = this.sun.shadow.camera
    c.left = c.bottom = -52
    c.right = c.top = 52
    c.near = 1
    c.far = 340
    this.sun.shadow.bias = -0.00035
    this.sun.shadow.normalBias = 0.035
  }
  update(cam: T.Camera, t: number, hour: number, weather: number) {
    const u = this.uniforms,
      a = ((hour - 6) * Math.PI) / 12,
      alt = Math.sin(a)
    const day = (u.day.value = clamp((alt + 0.13) * 4.8)),
      dusk = (u.dusk.value = clamp(1.55 - Math.abs(alt) * 3.4))
    const storm = (u.storm.value = [0, 0.48, 0.78, 0.56, 1][weather])
    u.sun.value.set(-Math.cos(a) * 0.59, alt, Math.cos(a) * 0.807).normalize()
    u.time.value = t
    u.tide.value = tide(t)
    this.sky.position.copy(cam.position)
    this.water.position.set(Math.round(cam.position.x / 3) * 3, 0, Math.round(cam.position.z / 3) * 3)
    this.sun.position.copy(cam.position).addScaledVector(u.sun.value, 155)
    this.sun.target.position.copy(cam.position)
    this.sun.color.set(0xfff0dc).lerp(new T.Color(0xffad68), dusk)
    this.sun.intensity = day * (1 - storm) * 3.1
    this.fill.intensity = 0.48 + day * 1.7 + (weather === 4 && t % 13 < 0.13 ? 4 : 0)
    this.fill.color.set(0x92aaff).lerp(new T.Color(0xffeee5), day)
    this.fog.color
      .set(0x15203b)
      .lerp(new T.Color(0xaadaff).lerp(new T.Color(0xffaf89), dusk), day)
      .lerp(new T.Color(0x808998), storm * 0.8)
    this.fog.density = [0.00152, 0.002, 0.0035, 0.012, 0.005][weather]
    this.rain.visible = weather === 2 || weather === 4
    this.rain.position.copy(cam.position)
    this.rain.position.y -= (t * 19) % 7
    if (cam.position.y < tide(t) - 0.2) {
      this.fog.color.set(0x006977)
      this.fog.density = 0.06
    }
  }
}
