"""pano.py job width spp : light-split, denoised 360 render -> exr/<job>.npz (D,L,A as half floats)"""
import sys,time;sys.path.insert(0,'/tmp/claude-0/s/626822821794/scratchpad/src')
from lib import *
import numpy as np,glob
SUN=.25;Q=math.pi/2
# job: scene, position in its own frame, world turn that maps the scene frame to the site
IN={'1-living':('1',2.3,4.95,1.5),'1-kitchen':('1',2.85,2.9,1.5),'1-bed':('1',4.3,4.6,1.5),'1-bath':('1',6.05,1.75,1.5),'1-balcony':('1',4.5,9.1,1.5),
 '3-living':('3',3.5,2.95,1.5),'3-kitchen':('3',.55,3.45,1.5),'3-pool':('3',8.9,3.9,1.5),'3-master':('3',-12.5,-1.25,1.5),'lobby':('l',6.0,4.4,1.6),'lobby2':('l',11.9,9.3,1.6),'lift':('f',32.2,2.9,1.6)}
EX={'e-1':((70,25,28+28*3.5+1.5),('B2','roof')),'e-3':((45,92,28+33*3.5+1.5),('B1','roof')),'e-l':((104,50,6.5),('B1','B2','roof','podium','deck')),'deck':((71.3,36.8,30.5),()),'roof':((54.6,50.3,28+140+5.9),()),'jetty':((147,53,3.7),())}
def passes(w,h,spp,out,thr=.03):
    s=bpy.context.scene;s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100;c=s.cycles;c.samples=spp;c.adaptive_threshold=thr;c.adaptive_min_samples=12;c.use_denoising=False
    vl=s.view_layers[0];vl.cycles.denoising_store_passes=True;s.use_nodes=True;t=s.node_tree;t.nodes.clear();rl=t.nodes.new('CompositorNodeRLayers');fo=t.nodes.new('CompositorNodeOutputFile');fo.base_path=R+'exr/'+out+'_';fo.format.file_format='OPEN_EXR_MULTILAYER';fo.format.color_depth='16';fo.layer_slots.clear()
    for nm in('day','lamp'):
        d=t.nodes.new('CompositorNodeDenoise');t.links.new(rl.outputs['Combined_'+nm],d.inputs[0]);t.links.new(rl.outputs['Denoising Normal'],d.inputs[1]);t.links.new(rl.outputs['Denoising Albedo'],d.inputs[2]);fo.layer_slots.new(nm);t.links.new(d.outputs[0],fo.inputs[nm])
    fo.layer_slots.new('alpha');t.links.new(rl.outputs['Alpha'],fo.inputs['alpha']);cp=t.nodes.new('CompositorNodeComposite');t.links.new(rl.outputs[0],cp.inputs[0])
    s.render.filepath=R+'out/_'+out;t0=time.time();bpy.ops.render.render(write_still=False);print('DONE',out,round(time.time()-t0,1),flush=True)
def eq(loc):
    c=cam(loc,(loc[0]+1,loc[1],loc[2]),90);c.rotation_euler=(Q,0,-Q);c.data.type='PANO';print('pano attr',hasattr(c.data,'panorama_type'),hasattr(c.data,'cycles'))
    if hasattr(c.data,'panorama_type'):c.data.panorama_type='EQUIRECTANGULAR'
def light(s):
    c=s.cycles;c.diffuse_bounces=3;c.max_bounces=7;c.glossy_bounces=4
def marina():
    """close-up marina view: real boulders, clean deck joints, pier lights, clear sight of the sign"""
    from mathutils import noise as NZ
    from inn import down,warm,lamp
    for o in bpy.data.objects:
        if o.name=='j':o.location.z-=.012
        if o.name=='j.002':o.location.z-=.006
    def rm():
        n=N('boulder');v=n.co('Object',1);o=n.n('ObjectInfo');im=n.img(A+'m/rock_face_01/textures/rock_face_01_diff_1k.jpg',n.co('Object',.55),proj=1);c=n.mix(1.,im,n.ramp(o.outputs['Random'],[(0,(.62,.57,.5)),(1,(1.05,.98,.88))]),'MULTIPLY')
        return n.done(n.bsdf(Base_Color=c,Roughness=.92,Normal=n.bump(n.math('ADD',n.noise(v,5,9,.65),n.math('MULTIPLY',n.noise(v,22,5,.7),.35)),.9,.06)))
    rk=M('boulder',rm)
    for i,m in enumerate([m for m in bpy.data.meshes if m.name.startswith('rk')]):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=5,radius=1);r=random.Random(i+3);o_=Vector((i*7.3,i*3.1,i));cut=[(Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1))).normalized(),r.uniform(.58,.85)) for _ in range(13)]
        for v in bm.verts:
            q=v.co.copy()
            for d,h in cut:
                e=q.dot(d)-h
                if e>0:q-=d*e*.93
            q*=1.12+.13*NZ.fractal(q*1.6+o_,.9,2.1,7)+.05*(1-abs(NZ.noise(q*4+o_))*2);q.z*=.75;v.co=q
        bm.to_mesh(m);bm.free();m.materials.clear();m.materials.append(rk);m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    c=Vector((147,53));s=bpy.data.objects['DANUBE'];P=[s.matrix_world@Vector(b) for b in s.bound_box];an=[math.atan2(p.y-c.y,-(p.x-c.x)) for p in P];lo,hi=min(an)-.02,max(an)+.02;k=0
    for o in bpy.data.collections['rocks'].objects:
        l=o.location
        if l.x>112 and 48.6<l.y<57.4:o.hide_render=True
    for o in bpy.data.objects:
        if o.type!='EMPTY' or not o.instance_collection or not any(t in o.instance_collection.name.lower() for t in('tree','palm','jacar','pachira','searsia')):continue
        l=o.matrix_world.translation
        if 90<l.x<130 and lo<math.atan2(l.y-c.y,-(l.x-c.x))<hi:o.hide_render=True;k+=1
    print('sign',[round(math.degrees(q),1) for q in(lo,hi)],'cleared',k)
    use(bpy.data.collections['jetty'])
    for x in(159.5,162,164.5):
        for y in(50,53,56):down(x,y,4.88,220)
    for y in(50.12,55.88):lamp(box('es',(127,y-.02,2.0),(154,y+.02,2.03),warm(9)))
    for x in range(130,154,4):
        for y in(50.35,55.65):
            box('bo',(x-.07,y-.07,2),(x+.07,y+.07,2.75),plain('bol',(.05,.05,.055),.4),.01);lamp(box('bl',(x-.072,y-.072,2.58),(x+.072,y+.072,2.66),warm(14)));lamp(spot((x,y,2.57),30,(1,.75,.48),150,.9,None,(x,y,0),.05))
def main(j,w,spp):
    import ext
    os.makedirs(R+'exr',exist_ok=True)
    if j in IN:
        from inn import start
        import f1,f3,lob
        s=start();k,x,y,z=IN[j];dict([('1',f1.flat1),('3',f3.flat3),('l',lob.lobby),('f',lob.liftlobby)])[k]()
        ext.sky('kloofendal_48d_partly_cloudy_puresky',SUN+(0 if k=='3' else Q),1.,sat=1.15);light(s);s.render.film_transparent=True;eq((x,y,z));passes(w,w//2,spp,j,.04)
    else:
        bpy.ops.wm.open_mainfile(filepath=R+'ext.blend');s=bpy.context.scene;p,hide=EX[j]
        for h in hide:bpy.data.collections[h].hide_render=True
        if j=='jetty':marina()
        light(s);eq(p);passes(w,w//2,spp,j)
if __name__=='__main__':main(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]))
