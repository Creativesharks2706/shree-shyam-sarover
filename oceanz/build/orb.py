from pano import *
def view(s,i,n,w,h,spp,out):
    a=2*math.pi*i/n-.9;t=(56,50,91);r=405;c=cam((t[0]+r*math.cos(a),t[1]+r*math.sin(a),58),t,47);passes(w,h,spp,out,.03)
if __name__=='__main__':
    n,w,spp=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]);bpy.ops.wm.open_mainfile(filepath=R+'ext.blend');s=bpy.context.scene;light(s);s.render.film_transparent=False
    for i in(map(int,sys.argv[4].split(',')) if len(sys.argv)>4 else range(n)):
        o=f'o{i:02d}'
        if not glob.glob(R+f'exr/{o}_*.exr') or len(sys.argv)>4:view(s,i,n,w,w*9//16,spp,o)
