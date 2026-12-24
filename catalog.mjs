import {extraDesigns} from './templates.mjs'
export const fonts=['Great Vibes','Fraunces Variable','Pacifico','Baloo 2','DM Sans Variable']
const designs=[
 ['Birthday','Happy\nBirthday','#a1123d',2,'Cherry blossom cake'],
 ['Eid','Eid\nMubarak','#ffe29b',1,'Golden crescent'],
 ['Ramadan','Ramadan\nKareem','#522453',0,'Lavender lanterns'],
 ['Thank you','Thank\nYou','#70371d',0,'Wildflowers'],
 ['Birthday','Happy\nBirthday','#183f73',3,'Balloon party'],
 ['Wedding','Just\nMarried','#891637',0,'Rose garden'],
 ['Love','With love','#981330',1,'Ribbon hearts'],
 ['Ramadan','Ramadan\nMubarak','#164f46',1,'Mint lanterns'],
 ['Eid','Eid\nMubarak','#ffe198',0,'Moonlit sky'],
 ['Birthday','Happy\nBirthday!','#902622',3,'Party cat'],
 ['Wedding','Wedding\nWishes','#443b26',0,'Olive branches'],
 ['Thank you','Thank you!','#fff4b9',2,'Bright bouquet'],
 ...extraDesigns
].map(([category,title,color,font,name],id)=>({category,title,color,font,name,id,message:'',size:100}))
// Preserve stored IDs while featuring the new occasions near the top.
export const gallery=[0,1,2,12,13,14,15,16,3,22,4,5,17,18,19,20,21,23,24,25,26,27,28,29,6,7,8,9,10,11].map(id=>designs[id])
