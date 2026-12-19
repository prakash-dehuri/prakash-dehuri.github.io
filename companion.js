import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrthographicCamera, HemisphereLight, DirectionalLight } from "three";

export async function character(orb) {
    const {scene}=await new GLTFLoader().loadAsync("/assets/companion.glb");
    const joints=new Map();
    scene.traverse(part=>{if(part.name) joints.set(part.name,part);});
    const node=name=>joints.get(name);
    const key=new DirectionalLight(0xffede5,2);
    key.position.set(3,6,5);
    scene.add(key,new HemisphereLight(0xfffaff,0xffb7ce,2));
    const camera=new OrthographicCamera(-2,2,2,-2,.1,20);
    camera.position.z=8;
    const mouth=node("mouth");
    let sit=0,time=0;
    return {
        draw(renderer,dt,still) {
            time+=dt;
            const {pose,view,action,at}=orb.dataset;
            const age=(performance.now()-Number(at||0))/1000;
            const wave=action==="wave" && age<2;
            const smile=action==="smile" && age<3;
            const state=document.getElementById("phase").value;
            const target=Number(pose==="sit");
            sit+= (target-sit)*(still?1:1-Math.exp(-8*dt));
            const breath=still?0:Math.sin(time*2.35);
            const hips=node("hips"),head=node("head");
            hips.position.y=1.65-.76*sit;
            hips.rotation.y=-.41*sit;
            node("seat").visible=node("base").visible=sit>.85;
            node("body").scale.y=1+breath*.009;
            head.rotation.z=state==="Listening"?.15:state==="Thinking"||state==="Processing"?-.16:breath*.029;
            head.rotation.x=["Error","Interrupted"].includes(state)?.18:0;
            head.rotation.y=.3*sit;
            const open=still?0:orb.level?.()||0;
            mouth.scale.y=.016+open*.09;
            node("smile").visible=smile && open<.1;
            mouth.visible=!node("smile").visible;
            for(const s of [-1,1]) {
                node("eye"+s).scale.y=smile?.32:still?1:Math.min(1,.07+Math.abs(time%3.7-3.45)*11);
                node("leg"+s).rotation.x=-sit*1.57;
                node("shin"+s).rotation.x=sit*1.57;
                const lift=s===1&&wave ? still?1:Math.min(1,age*4,(2-age)*4):0;
                node("arm"+s).rotation.z=s*(.19+.027*breath+lift*1.58);
                node("elbow"+s).rotation.z=lift*(1.17+(still?0:.44*Math.sin(age*14)));
                node("arm"+s).rotation.x=-sit*.68;
            }
            const portrait=view==="portrait";
            const aspect=orb.clientWidth/orb.clientHeight;
            const height=Math.max(portrait?2.03:4.04,(portrait?1.65:3.25)/aspect);
            camera.position.y=(portrait?2.8:1.85)-(portrait?.76:.38)*sit;
            camera.top=height/2;
            camera.bottom=-camera.top;
            camera.right=camera.top*aspect;
            camera.left=-camera.right;
            camera.updateProjectionMatrix();
            renderer.render(scene,camera);
        },
        dispose(){
            scene.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});
        }
    };
}
