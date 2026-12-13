"""Blender 4.5 static miniatures. Pass optional slugs after -- to render a subset."""
import json, sys, math as m
from pathlib import Path
import bpy as b
from mathutils import Vector
base=Path(__file__).resolve().parents[1]
out=base/'output'/'World0-figures'
dest=base/'public'/'figures'
for folder in [out,dest]: folder.mkdir(exist_ok=True,parents=True)
studio=(base/'scripts'/'elon_still.py').read_text(encoding='utf8')
styles=json.loads((base/'scripts'/'figure-styles.json').read_text())
roster=json.loads((base/'src'/'leadership.json').read_text(encoding='utf8'))
hosts={p['photo'].split('/')[-1] for p in roster['hosts']}
requested=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
# Reuse the island figure's studio, material helpers and base silhouette.
helpers=studio[studio.index("def color("):studio.index("stroke(ivory,[(.015")]
face=studio[studio.index("h=group('Face'"):studio.index("for j,pts in enumerate(")]
lights=studio[studio.index("scene.world="):studio.index("tag=group(")]
for idx,(slug,features) in enumerate(styles.items()):
 if requested and slug not in requested:continue
 if not requested and (dest/(slug+'.png')).exists() and (out/(slug+'.blend')).exists():continue
 b.ops.wm.read_factory_settings(use_empty=True)
 b.context.preferences.filepaths.save_version=0
 scene=b.context.scene
 tone,hue,coat,cut,dress,width,*flags=features.split()
 skinhex=['','ffbf97','eea577','d99562','b76c40','743f2d'][int(tone)]
 dressed=dress!='tee'
 code=helpers.replace('ffb282',skinhex).replace('522f26',hue).replace('242431',coat)
 if dressed:
  code=code.replace("'Arm',skin","'Arm',shirt").replace("'Elbow',skin","'Elbow',shirt").replace("'Forearm',skin","'Forearm',shirt")
  code=code.replace("29395a","222736" if dress in ['suit','tie'] else "314467")
 exec(code)
 if slug=='elon-musk':
  exec(studio[studio.index("stroke(ivory,[(.015"):studio.index("portrait=set")])
 else:
  exec(face.replace("box('Hair',brown","box('Hair',hair").replace("poly('Temple',brown","poly('Temple',hair").replace("-.084,.073",str((idx%5-2)*.032)+",.084"))
  root.scale.x=.94+(int(width)-58)*.005
  root.scale.z=.985+(idx%4)*.009
  h.scale.x=.98/root.scale.x+(int(width)-69)*.003
  h.scale.z=.986+(idx%4)*.012
  if 'blue' in flags:
   iris=mat('Iris','29465c')
   for o in h.children:
    if o.name.startswith('Eye'):o.data.materials[0]=iris
  if cut in ['bald','rec','fade']:
   for o in list(h.children):
    if o.name.startswith('Hair'):
     o.scale.z=.65 if cut=='bald' else .79
     o.location.z=.16 if cut=='bald' else .26
    if o.name.startswith('Temple') and cut=='bald':o.hide_render=o.hide_viewport=True
  if cut in ['bob','long']:
   back=.86 if cut=='bob' else 1.19
   box('Hair back',hair,(0,.34,-.12),(2.12,1.05,back*2.2),.34,h)
   for s in [-1,1]:
    ball('Side locks',hair,(s*.942,-.24,-.09),(.177,.366,back),h)
    ball('Fringe',hair,(s*.48,-.57,.745),(.6,.23,.265),h).rotation_euler.y=s*.39
  elif cut=='cap':
   box('Baseball cap',navy,(0,.042,.787),(2.13,1.69,.73),.327,h)
   box('Peak',navy,(0,-.832,.527),(1.88,.665,.107),.052,h)
   box('Patch',ivory,(0,-.806,.786),(.32,.034,.154),.016,h)
  elif cut in ['curly','wave','lift']:
   n=10 if cut=='curly' else 6
   for j in range(n):
    t=2*j/(n-1)-1
    z=.713+.21*(1-t*t)+.052*m.sin(j*4+idx)
    if cut=='lift':z+=.155*(1-t*t)
    lock=ball('Curl',hair,(t*.875,-.52-.1*(1-t*t),z),(.235 if n==10 else .337,.255,.248 if n==10 else .299),h)
    lock.rotation_euler.y=t*.47-.43
    if cut=='wave':
     lock.scale.x*=1.16
     lock.scale.z*=.8+.4*(1-abs(t))
     lock.rotation_euler.y+=.97 if idx%2 else -.38
     lock.location.z+=t*.08*(1 if idx%2 else -1)
    if n==10:ball('Curl',hair,(t*.83,-.24,z+.092),(.235,.35,.233),h)
  elif cut!='bald':
   for s in [-1,1]:
    ball('Side part',hair,(s*.56,-.451,.75),(.487,.26,.204 if cut=='rec' else .262),h).rotation_euler.y=s*.346
   if cut!='rec':box('Fringe',hair,(-.13,-.542,.827),(1.45,.435,.354),.162,h,(0,-.113,0))
  if 'specs' in flags or 'round' in flags:
   for s in [-1,1]:
    pts=[]
    for j in range(17):
     a=j*m.pi/8
     power=1 if 'round' in flags else .64
     def v(q):return m.copysign(abs(q)**power,q)
     pts.append((s*.421+.35*v(m.cos(a)),-.82,-.015+.209*v(m.sin(a))))
    stroke(ink,pts,.024,h)
    rod('Arm of frame',ink,(s*.77,-.82,.04),(s*.994,-.1,.055),.023,h)
   rod('Bridge',ink,(-.075,-.825,.031),(.075,-.825,.031),.026,h)
  if 'beard' in flags or 'goatee' in flags:
   d=.68 if 'beard' in flags else .35
   stroke(hair,[(-d,-.69,-.314),(-d*.68,-.704,-.538),(0,-.646,-.66),(d*.68,-.704,-.538),(d,-.69,-.314)],.113,h)
   for s in [-1,1]:
    stroke(hair,[(s*.026,-.76,-.168),(s*.16,-.775,-.169),(s*.272,-.741,-.256)],.042,h)
    if d>.5:stroke(hair,[(s*.68,-.685,-.31),(s*.794,-.602,-.155),(s*.87,-.46,.081)],.097,h)
  accent=mat('Accent',['3dabe9','fa893c','58bfac','946ad9','e14b4c'][idx%5])
  if dress in ['suit','tie','shirt']:
   poly('Shirt front',ivory,[(-.298,1.432),(.298,1.432),(0,.795)],-.382,.13,root)
   for s in [-1,1]:
    poly('Jacket lapel',shirt,[(s*.21,1.415),(s*.418,1.24),(s*.271,1.189),(s*.326,1.114),(0,.785)],-.408,.09,root)
   if dress=='tie':
    poly('Tie',ink if slug=='lex-fridman' else accent,[(-.08,1.373),(.08,1.373),(.035,1.222),(.081,.987),(0,.903),(-.081,.987),(-.035,1.222)],-.418,.026,root,.007)
   if dress=='suit':box('Pocket square',ivory,(.322,-.366,1.045),(.173,.031,.059),.01)
  elif dress=='leather':
   shirt.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.235
   for s in [-1,1]:
    rod('Silver zip',silver,(s*.29,-.37,1.36),(s*.038,-.383,.897),.018)
    rod('Pocket',silver,(s*.19,-.37,.845),(s*.348,-.34,.937),.014)
  elif dress=='hoodie':
   for s in [-1,1]:
    ball('Hood',shirt,(s*.29,-.27,1.31),(.31,.186,.144))
    rod('Drawstring',ivory,(s*.156,-.396,1.277),(s*.16,-.396,1.026),.013)
  else:
   stroke(edge,[(-.222,-.335,1.415),(0,-.371,1.315),(.222,-.335,1.415)],.015,root)
   if 'gold' in flags:ball('Pendant',gold,(0,-.384,1.282),(.048,.026,.048))
  prop=group('Accessory',(-.603,-.495,.926),root)
  prop.rotation_euler.y=-.21
  if slug in hosts or 'mic' in flags:
   tube('Microphone',ink,(0,0,.02),.078,.576,prop)
   ball('Windscreen',navy,(0,0,.337),(.146,.146,.183),prop)
   tube('Band',accent,(0,0,.185),.104,.051,prop)
  elif slug in ['jeff-bezos','andy-jassy']:
   box('Parcel',mat('Cardboard','c68a4a'),(0,0,0),(.541,.345,.427),.028,prop)
   box('Tape',gold,(0,0,0),(.089,.353,.434),.007,prop)
  elif slug in ['jensen-huang','lisa-su','c-c-wei']:
   box('Chip',sea,(0,0,0),(.485,.096,.49),.042,prop)
   box('Die',silver,(0,-.058,0),(.314,.04,.314),.017,prop)
   for s in [-1,1]:
    for j in range(-2,3):box('Contact',gold,(s*.25,0,j*.073),(.079,.069,.032),.006,prop)
  else:
   box('Tablet',ink,(0,0,0),(.39,.089,.541),.044,prop)
   box('Glass',accent,(0,-.052,.011),(.34,.019,.447),.009,prop)
   for j in range(3):box('Line',ivory,(.034*j,-.065,.106-j*.079),(.23-.058*j,.01,.019),.004,prop)
  ball('Thumb',skin,(-.645,-.551,.874) if slug in hosts or 'mic' in flags else (-.723,-.616,.874),(.102,.089,.081))
 exec(lights)
 point(cam,(0,0,1.717))
 cam.data.ortho_scale=3.93
 scene.render.engine='CYCLES'
 scene.cycles.samples=5
 scene.cycles.max_bounces=2
 scene.cycles.use_denoising=True
 scene.render.film_transparent=True
 scene.render.resolution_x=320
 scene.render.resolution_y=480
 scene.render.resolution_percentage=100
 scene.render.filepath=str(dest/(slug+'.png'))
 root.name=slug
 b.ops.wm.save_as_mainfile(filepath=str(out/(slug+'.blend')),compress=True)
 b.ops.render.render(write_still=True)
 print('DONE',slug,flush=True)
