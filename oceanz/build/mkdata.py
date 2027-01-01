import json
t=json.load(open('out/tow.json'))
n={ # id: label, group, position, height, first look (deg, scene frame), links
'1-living':['Living room','1',[2.3,4.95],1.5,118,['1-kitchen','1-bed','1-balcony']],
'1-kitchen':['Kitchen and dining','1',[2.85,2.9],1.5,150,['1-living','1-bed']],
'1-bed':['Bedroom','1',[4.3,4.6],1.5,35,['1-living','1-bath','1-balcony']],
'1-bath':['Bathroom','1',[6.05,1.75],1.5,215,['1-bed']],
'1-balcony':['Balcony','1',[4.5,9.1],1.5,110,['1-living','1-bed']],
'3-living':['Living room','3',[3.5,2.95],1.5,-25,['3-kitchen','3-pool','3-master']],
'3-kitchen':['Kitchen and dining','3',[.55,3.45],1.5,-15,['3-living','3-master']],
'3-pool':['Private pool terrace','3',[8.9,3.9],1.5,125,['3-living']],
'3-master':['Master bedroom','3',[-12.5,-1.25],1.5,125,['3-living']],
'lobby':['Lobby','c',[6.0,4.4],1.6,38,['lobby2','lift']],
'lobby2':['Lobby lounge','c',[11.9,9.3],1.6,-110,['lobby']],
'lift':['Lift lobby','c',[32.2,2.9],1.6,90,['lobby']],
'deck':['Infinity pool deck','c',[71.3,36.8],1.6,38,[]],
'roof':['Rooftop sky pool','c',[54.6,50.3],1.6,20,[]],
'jetty':['Marina','c',[147,53],1.6,165,[]]}
toward={'3-living>3-master':[-3,.7],'3-kitchen>3-master':[-3,.7],'3-master>3-living':[-10.9,-.1],'lobby>lift':[.4,11],'lift>lobby':[32.2,.3]}
open('/home/user/shree-shyam-sarover/oceanz/data.js','w').write('const TOWERS='+json.dumps(t,separators=(',',':'))+';\nconst NODES='+json.dumps(n)+';\nconst TOWARD='+json.dumps(toward)+''';
const ORBIT={n:36,t:[56,50,91],r:405,z:58,fov:47,a0:-.9};
const PLANS={1:{w:1100,h:1600,c:[3.6,5],s:11.2},3:{w:1900,h:820,c:[3.9,3.1],s:17.8}};
/* floor -> flats, read from the published key plans */
function floorInfo(b,f){
  if(b==='B2'){if(f===1||f===2)return{u:'24 flats (01 to 24)',t:'Garden suites, studios, 1 bedroom'};if(f===22)return{u:'5 flats (01 to 05)',t:'Green level with planting'};
    if(f>=29)return{u:'18 flats (01 to 18)',t:'Studio, 1, 2 and 3 bedroom',three:1};return{u:'19 flats (01 to 19)',t:'Studio, 1 and 2 bedroom'}}
  if(f===1)return{u:'Shared amenities',t:'Pool, courts, play and spa'};if(f===2)return{u:'4 flats (01 to 04)',t:'With party hall, gym and sunrise deck'};if(f===22)return{u:'No flats shown',t:'Green level with planting'};
  if(f>=29)return{u:'13 flats (01 to 13)',t:'Studio, 1, 2 and 3 bedroom',three:1};return{u:'14 flats (01 to 14)',t:'Studio, 1 and 2 bedroom'}}
const TYPES=[['Studio','412 to 431 sq ft'],['1 bedroom, type A','718 to 746 sq ft','1-living'],['2 bedroom, type A','1,184 to 1,185 sq ft'],['3 bedroom, type B','1,928 sq ft','3-living']];
''')
