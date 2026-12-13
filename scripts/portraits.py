"""Static company portraits using the existing island portrait studio."""
from pathlib import Path
import sys
studio=Path(__file__).with_name('elon_still.py').read_text(encoding='utf8')
people=[
('jensen','edab7e','929597','151820','short',1,'86cf34'),
('sam','ffc19b','503936','344451','curl',0,'74dac5'),
('satya','bd7650','47383b','26385a','bald',1,'139eef'),
('mark','ffc299','9a5937','454a51','curl',0,'2166ff'),
('sundar','ad603f','2d2225','354958','part',1,'fbb514'),
('jeff','f3aa78','684635','213b68','bald',0,'ff9d12'),
('bill','ffc799','af9985','4384ab','part',1,'80bc4b'),
('dario','ffc49f','362725','553f43','curl',1,'e48a60'),
('tim','efb491','dedbd6','243351','short',1,'ceddea'),
('john','f6bc91','654942','343b49','short',0,'acbac4')]
for idx,(slug,tone,tint,suit,cut,spec,accent) in enumerate(people):
    pre=studio[:studio.index("stroke(ivory,[(.015")].replace("ffb282",tone).replace("522f26",tint).replace("242431",suit)
    head=studio[studio.index("h=group('Face'"):studio.index("for j,pts in enumerate")]
    head=head.replace("box('Hair',brown","if cut!='bald':box('Hair',hair").replace("    poly('Temple',brown","    if cut!='bald':poly('Temple',hair").replace("-.084,.073",str((idx%3-1)*.06)+",.10")
    exec(pre+head)
    highlight=mat("Accent",accent)
    if cut=='curl':
        for j in range(11):
            a=j*.314
            ball('Locks',hair,(.88*m.cos(a),-.43,.54+.34*m.sin(a)+.052*m.cos(j*3)),(.215,.29,.23+idx*.006),h)
    elif cut!='bald':
        for s in [-1,1]:
            q=ball('Hairline',hair,(s*.456,-.439,.688),(.585,.304,.279 if cut=='part' else .235),h)
            q.rotation_euler.y=s*.29
        if cut=='part':
            ball('Sweep',hair,(-.268,-.58,.725),(.664,.216,.227),h).rotation_euler.y=-.21
    if spec:
        for s in [-1,1]:
            x=.419*s
            pts=[(x+.312*m.cos(j*m.pi/16),-.836,-.038+(.196 if slug in ['tim','jensen','bill'] else .239)*m.sin(j*m.pi/16)) for j in range(33)]
            stroke(ink,pts,.025,h)
            rod('Frame',ink,(s*.73,-.83,0),(s*.95,-.27,.036),.024,h)
        rod('Bridge',ink,(-.111,-.84,.02),(.111,-.84,.02),.024,h)
    if slug=='sundar':
        stroke(brown,[(-.25,-.746,-.288),(0,-.76,-.423),(.25,-.746,-.288)],.038,h)
    if slug in ['satya','bill','jensen','john']:
        for s in [-1,1]:
            poly('Collar',ivory if slug!='jensen' else edge,[(0,1.268),(s*.15,1.411),(s*.243,1.25),(s*.131,1.206)],-.369,.045,root)
        box("Seam",edge,(0,-.37,1.017),(.017,.016,.465))
    tab=group('Keepsake',(-.535,-.477,.97),root)
    tab.rotation_euler.y=-.22
    if slug=='jeff':
        box('Parcel',highlight,(0,0,0),(.51,.358,.44),.03,tab)
        box('Tape',gold,(0,0,0),(.089,.363,.445),.01,tab)
    else:
        phone=slug in ['tim','john','sundar']
        box('Device',ink,(0,0,0),(.33 if phone else .516,.118,.57 if phone else .49),.054,tab)
        if slug in ['satya','bill']:
            for k,col in enumerate([orange,highlight,sea,gold]):
                box('Pane',col,((k%2-.5)*.16,-.068,(.5-k//2)*.16),(.146,.02,.146),.007,tab)
        elif slug=='jensen':
            box('Chip',highlight,(0,-.078,0),(.30,.04,.30),.016,tab)
            for j in range(-3,4):
                for s in [-1,1]:box('Pin',gold,(j*.052,-.067,s*.196),(.023,.015,.064),.006,tab)
        else:
            for j in range(3):box('Readout',highlight,(0,-.068,.084-j*.083),(.136+.033*j,.026,.046),.01,tab)
    ball('Thumb',skin,(-.707,-.55,.867),(.081,.065,.107))
    exec(studio[studio.index("portrait=set"):].replace("elon-marker.png",slug+".png").replace("samples=12","samples=6").replace("384","320").replace("576","480"))
