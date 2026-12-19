// Original segmented character and rig, ISC. Regenerate with node scripts/character.mjs.
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { writeFileSync } from "node:fs";

const model = new T.Scene();
function joint(parent,name,x,y,z=0) {
    const node = new T.Bone();
    node.name=name;
    node.position.set(x,y,z);
    parent.add(node);
    return node;
}
const ball=new T.SphereGeometry(1,16,12);
const coat=new T.CylinderGeometry(.62,1,2,16);
const spike=new T.ConeGeometry(1,2,12);
const mats=new Map();
function part(parent,color,x,y,z,w,h,d,shape=ball,name="") {
    if(!mats.has(color)) mats.set(color,new T.MeshStandardMaterial({color,roughness:.72}));
    const mesh=new T.Mesh(shape,mats.get(color));
    mesh.name=name;
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    parent.add(mesh);
    return mesh;
}
const skin=0xffd1b9, ink=0x19182d, red=0xef133e, pearl=0xfff6ed, gold=0xffb95a;
const hips=joint(model,"hips",0,1.65);
const body=joint(hips,"body",0,0);
part(body,ink,0,.41,0,.35,.52,.24);
part(body,pearl,0,.58,.13,.24,.34,.13);
part(body,red,0,.33,.27,.065,.22,.04,spike);
part(body,red,0,.78,.26,.095,.07,.06);
part(body,ink,0,.035,0,.49,.26,.36,coat);
part(body,red,0,-.21,0,.495,.025,.365);
part(body,gold,0,.25,0,.34,.04,.26);
part(body,skin,0,.92,0,.12,.2,.12);
const head=joint(body,"head",0,1.36);
part(head,ink,0,.04,-.13,.6,.63,.51);
part(head,skin,0,0,0,.53,.54,.48);
part(head,ink,0,.34,-.035,.57,.36,.52);
part(head,ink,0,-.238,.438,.085,.016,.019,ball,"mouth");
part(head,ink,0,-.175,.446,1,1,1,new T.TorusGeometry(.089,.013,6,18,1.92),"smile").rotation.z=-2.531;
part(model,red,0,.535,0,.56,.14,.44,coat,"seat");
part(model,ink,0,.227,0,.28,.23,.25,coat,"base");
for(let i=-2;i<=2;i++) {
    const lock=part(head,ink,i*.173,.316-.026*Math.abs(i),.43-.04*i*i,.155,.26,.086,spike);
    lock.rotation.z=3.48;
}
for(const s of [-1,1]) {
    part(head,ink,s*.49,-.14,.16,.096,.53,.19).rotation.z=s*.13;
    part(head,red,s*.55,0,0,.11,.19,.19);
    part(head,gold,s*.54,.25,.235,.033,.17,.035).rotation.z=-s*.55;
    part(head,0xff887f,s*.299,-.14,.37,.079,.024,.021);
    const eye=joint(head,"eye"+s,s*.19,-.035,.444);
    eye.rotation.y=s*.32;
    part(eye,ink,0,0,0,.103,.14,.038);
    part(eye,0xb71a48,0,-.035,.025,.074,.084,.022);
    part(eye,pearl,-.028,.054,.04,.029,.034,.01);
    part(eye,ink,s*.02,.112,0,.115,.023,.035).rotation.z=s*.14;
    const arm=joint(body,"arm"+s,s*.39,.726);
    part(arm,red,0,-.04,0,.148,.17,.159);
    part(arm,ink,0,-.23,0,.115,.269,.12);
    const wrist=joint(arm,"elbow"+s,0,-.443);
    part(wrist,ink,0,-.2,0,.102,.272,.11);
    part(wrist,gold,0,-.39,0,.104,.04,.11);
    part(wrist,skin,0,-.519,0,.09,.142,.08);
    part(wrist,skin,-s*.072,-.492,.045,.046,.081,.04);
    const leg=joint(hips,"leg"+s,s*.192,0);
    part(leg,ink,0,-.36,0,.171,.462,.167);
    const shin=joint(leg,"shin"+s,0,-.76);
    part(shin,ink,0,-.36,0,.138,.454,.145);
    part(shin,red,0,-.15,0,.136,.055,.15);
    part(shin,red,0,-.764,.063,.158,.115,.247);
    part(shin,ink,0,-.823,.065,.162,.061,.25);
}
globalThis.FileReader=class {
    async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend();}
};
const glb=await new GLTFExporter().parseAsync(model,{binary:true,trs:true});
writeFileSync("public/assets/companion.glb",new Uint8Array(glb));
