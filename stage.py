"""Build a new scene from numeric layout parameters in a fresh Blender instance."""
import bpy
import sys
import json
import math
from mathutils import Vector

with open(sys.argv[sys.argv.index('--')+1],encoding='utf-8') as fp:
    job=json.load(fp)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='IZT Layout'
sc.unit_settings.system='METRIC'
sc.frame_start=1
sc.frame_end=job['frames']
sc.render.fps=job['fps']
sc.render.resolution_x,sc.render.resolution_y=job['resolution']
sc.render.resolution_percentage=100
sc.world=bpy.data.worlds.new('Studio')
sc.world.color=(0.12,0.12,0.14)

def finish(name,scale,color):
    obj=bpy.context.object
    obj.name=name
    obj.scale=scale
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*color,1.0)
    obj.data.materials.append(mat)

bpy.ops.mesh.primitive_plane_add(size=96)
finish('Stage',(1,1,1),(.12,.15,.19))
for i,(x,y,w,d,h) in enumerate(job.get('objects',[])):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,h/2))
    finish('Block %02d'%(i+1),(w,d,h),(.61,.39,.2))
for i in range(job['count']):
    x=(i-(job['count']-1)/2)*1.4
    col=[(.2,.8,.42),(.9,.35,.08),(.24,.38,.9)][i%3]
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.32,depth=1.3,location=(x,0,.65))
    finish('Actor %02d'%(i+1),(1,1,1),col)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.27,location=(x,0,1.58))
    finish('Head %02d'%(i+1),(1,1,1),col)
for pos,power in [((-3,-4,5),700),((2,3,4),950)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    light=bpy.context.object
    light.data.energy=power
    light.data.size=4
    light.rotation_euler=(Vector((0,0,1))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=sc.camera=bpy.context.object
cam.name='IZT Camera'
cam.data.lens=job['lens']
r=[5.8,3.8,1.85,1.15,10][job['size']]*job['lens']/40
r*=max(1,job['count']/2) if job['size'] in (0,4) else 1
r=job.get('depth',r)
m=job['move']
focus=1.5 if job['size'] in (2,3) and 'depth' not in job else 1
for frame in sorted(set([1,sc.frame_end])):
    t=(frame-1)/max(1,sc.frame_end-1)
    angle=(t-.5)*math.pi*.55 if m==4 else 0
    angle+=math.radians(job.get('angle',0))
    d=r*(1-.26*t if m==1 else 1+.3*t if m==2 else 1)
    shift=(t-.5)*r*.35 if m==5 else 0
    cam.location=(math.sin(angle)*d+shift,-math.cos(angle)*d,1.55)
    aim=Vector(((t-.5)*r*.32 if m==3 else shift*.55,0,focus))
    cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.keyframe_insert(data_path='location',frame=frame)
    cam.keyframe_insert(data_path='rotation_euler',frame=frame)
sc.frame_set(1)
if job['ext']=='blend':
    bpy.ops.wm.save_as_mainfile(filepath=job['out'])
else:
    bpy.ops.export_scene.fbx(filepath=job['out'],bake_anim=True,bake_anim_use_all_actions=False,
                             bake_anim_use_nla_strips=False,apply_unit_scale=True,add_leaf_bones=False)

