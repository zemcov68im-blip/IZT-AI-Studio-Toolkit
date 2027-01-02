"""IZT 5.5 local connector. Run this file once in the editor's Python console.
Reads only selected object labels/positions on request. Writes new blocks only.
No scene file import, script evaluation, object replacement, network or autosave.
"""
import os, time, sys, json, math, uuid
from pathlib import Path
ROOT=Path(os.environ.get('LOCALAPPDATA',Path.home()))/'IZT-Studio'/'Link55'
HOSTS=('Blender','3ds Max','Unreal Engine 5','AutoCAD')

def path(host,kind):
    return ROOT/(str(HOSTS.index(host))+'-'+kind+'.json')

def write(host,kind,data):
    ROOT.mkdir(parents=True,exist_ok=True)
    file=path(host,kind)
    temp=file.with_suffix('.'+uuid.uuid4().hex)
    temp.write_text(json.dumps(data),encoding='utf8')
    temp.replace(file)

def read(host,kind):
    file=path(host,kind)
    try:
        if file.stat().st_size>64000:return {}
        value=json.loads(file.read_text(encoding='utf8'))
        return value if isinstance(value,dict) else {}
    except (OSError,ValueError):return {}

def blocks(job):
    rows=job.get('objects',[])
    count=job.get('count',0)
    if type(count)!=int or not 0<=count<=12 or not isinstance(rows,list) or len(rows)>24:raise ValueError()
    items=[]
    for row in rows:
        if not isinstance(row,list) or len(row)!=5 or any(type(v) not in (int,float) or not (-24 if i<2 else .05)<=v<=24 for i,v in enumerate(row)):raise ValueError()
        x,y,w,d,h=row
        items.append((x,y,h/2,w,d,h))
    for i in range(count):
        x=(i-(count-1)/2)*1.4
        items.extend([(x,0,.65,.55,.42,1.3),(x,0,1.58,.42,.42,.46)])
    if not items:raise ValueError()
    return items

def record(name,position,factor=1):
    return [str(name)[:80]]+[round(float(v)/factor,4) for v in position]

def current(host):
    if host=='Blender':
        import bpy
        return str(bpy.context.scene.as_pointer())+bpy.data.filepath
    if host=='3ds Max':
        from pymxs import runtime as rt
        return str(rt.maxFilePath)+str(rt.maxFileName)
    if host=='Unreal Engine 5':
        import unreal as ue
        return ue.get_editor_subsystem(ue.UnrealEditorSubsystem).get_editor_world().get_path_name()
    return str(cad_doc().FullName)

def cad_doc():
    import win32com.client as com
    return com.GetActiveObject('AutoCAD.Application').ActiveDocument

def operate(host,job):
    writing=job['action']=='place'
    if not writing and job['action']!='inspect':raise ValueError()
    rows=blocks(job) if writing else []
    prefix='IZT_'+uuid.uuid4().hex[:6]+'_'
    if host=='Blender':
        import bpy
        scale=1/bpy.context.scene.unit_settings.scale_length
        if not writing:return [record(o.name,o.matrix_world.translation,scale) for o in bpy.context.selected_objects[:32]]
        col=bpy.data.collections.new(prefix+'Layout')
        bpy.context.scene.collection.children.link(col)
        import bmesh
        for i,(x,y,z,w,d,h) in enumerate(rows):
            name=prefix+str(i)
            mesh=bpy.data.meshes.new(name)
            bm=bmesh.new()
            bmesh.ops.create_cube(bm,size=1)
            bm.to_mesh(mesh)
            bm.free()
            obj=bpy.data.objects.new(name,mesh)
            obj.location=(x*scale,y*scale,z*scale)
            obj.scale=(w*scale,d*scale,h*scale)
            col.objects.link(obj)
    elif host=='3ds Max':
        import pymxs
        rt=pymxs.runtime
        scale=float(rt.units.decodeValue('1m'))
        if not writing:return [record(o.name,[o.pos.x,o.pos.y,o.pos.z],scale) for o in list(rt.selection)[:32]]
        with pymxs.undo(True,'IZT Layout'):
            for i,(x,y,z,w,d,h) in enumerate(rows):
                rt.Box(name=prefix+str(i),width=w*scale,length=d*scale,height=h*scale,pos=rt.Point3(x*scale,y*scale,(z-h/2)*scale))
        rt.redrawViews()
    elif host=='Unreal Engine 5':
        import unreal as ue
        editor=ue.get_editor_subsystem(ue.EditorActorSubsystem)
        if not writing:
            return [record(a.get_actor_label(),[p.x,p.y,p.z],100) for a in list(editor.get_selected_level_actors())[:32] for p in [a.get_actor_location()]]
        cube=ue.load_asset('/Engine/BasicShapes/Cube.Cube')
        if not cube:raise ValueError()
        with ue.ScopedEditorTransaction('IZT Layout'):
            for i,(x,y,z,w,d,h) in enumerate(rows):
                actor=editor.spawn_actor_from_object(cube,ue.Vector(x*100,y*100,z*100))
                actor.set_actor_label(prefix+str(i))
                actor.set_actor_scale3d(ue.Vector(w,d,h))
    else:
        import pythoncom
        import win32com.client as com
        doc=cad_doc()
        scale={1:39.37007874,2:3.280839895,4:1000,5:100,6:1,7:.001}.get(doc.GetVariable('INSUNITS'))
        if not scale:raise ValueError('INSUNITS')
        if not writing:
            out=[]
            for obj in doc.PickfirstSelectionSet:
                lo,hi=obj.GetBoundingBox()
                out.append(record(obj.ObjectName,[sum(pair)/2 for pair in zip(lo,hi)],scale))
                if len(out)==32:break
            return out
        doc.StartUndoMark()
        try:
            layer=doc.Layers.Add(prefix+'Layout')
            for x,y,z,w,d,h in rows:
                center=com.VARIANT(pythoncom.VT_ARRAY|pythoncom.VT_R8,[x*scale,y*scale,z*scale])
                obj=doc.ModelSpace.AddBox(center,w*scale,d*scale,h*scale)
                obj.Layer=layer.Name
        finally:doc.EndUndoMark()
    return len(rows)

class Listener:
    def __init__(self,host):
        self.host=host
        self.session=uuid.uuid4().hex
        self.last=''
        self.next=0
        self.ticket=''
        self.scene=None
        write(host,'live',dict(session=self.session,stamp=time.time()))
    def tick(self,*_):
        if time.time()<self.next:return .35
        self.next=time.time()+.35
        host=self.host
        if read(host,'live').get('session')!=self.session:return None
        write(host,'live',dict(session=self.session,stamp=time.time()))
        job=read(host,'request')
        if job.get('session')!=self.session or not job.get('id') or job['id']==self.last:return .35
        self.last=job['id']
        try:
            if abs(job['stamp']-time.time())>6:raise ValueError()
            scene=current(host)
            if job['action']=='inspect':
                self.scene=scene
                self.ticket=uuid.uuid4().hex
            elif not self.ticket or scene!=self.scene or self.ticket!=job.get('ticket'):
                raise ValueError()
            else:self.ticket=''
            result=operate(host,job)
            write(host,'reply',dict(id=self.last,result=result,ticket=self.ticket))
        except Exception as exc:
            write(host,'reply',dict(id=self.last,error='INSUNITS' if str(exc)=='INSUNITS' else 'scene'))
        return .35

def install():
    try:import bpy
    except ImportError:bpy=None
    if bpy:
        bpy.app.timers.register(Listener('Blender').tick)
        return
    try:import unreal as ue
    except ImportError:ue=None
    if ue:
        old=getattr(ue,'_izt_tick',None)
        if old is not None:ue.unregister_slate_post_tick_callback(old)
        ue._izt_tick=ue.register_slate_post_tick_callback(Listener('Unreal Engine 5').tick)
        return
    import pymxs
    try:from PySide6.QtCore import QTimer
    except ImportError:from PySide2.QtCore import QTimer
    if hasattr(pymxs,'_izt_timer'):pymxs._izt_timer.stop()
    timer=QTimer()
    pymxs._izt_timer=timer
    pymxs._izt_listener=Listener('3ds Max')
    timer.timeout.connect(pymxs._izt_listener.tick)
    timer.start(400)

if __name__=='__main__' or __name__ not in ('IZT_Link','__mp_main__') and any(m in sys.modules for m in ['bpy','unreal','pymxs']):
    install()
