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

export const occasions=['New Year',"Valentine's Day","Teachers' Day","Parents' Day",'Boyfriend']
const monthly=[
 'One month in, and I still smile at your name.',
 'Two months of late nights and long goodbyes.',
 'Three months of saving my best stories for you.',
 'Four months in. I love where we’re going.',
 'Five months of finding home in your hugs.',
 'Half a year, and I still get butterflies.',
 'Seven months of jokes only we understand.',
 'Eight months of taking the long way home.',
 'Nine months of wishing for five more minutes.',
 'Ten months of looking up at the same moon.',
 'Eleven months of little things I love about you.',
 'A year with you. Let’s do it all again.'
]
const scenes=['Picnic for two','Moonlit lake','Seaside sweethearts','Our road trip']
const seasonal=[
 [0,'Happy\nNew Year','#ffe3a1','Midnight fireworks',''],
 [1,"Happy\nValentine’s Day",'#861334','Peony love letter',''],
 [2,"Happy\nTeachers’ Day",'#473223','Books and apple',''],
 [3,"Happy\nParents’ Day",'#244433','A family of swans',''],
 ...monthly.map((message,i)=>[4,i===11?'One year\nwith you':(i+1)+(i?' months':' month')+'\nwith you',
 ['#642814','#fff2c7','#703217','#193859'][i%4],scenes[i%4]+' · '+(i+1)+' month'+(i?'s':''),message])
].map(([index,title,color,name,message],i)=>({id:30+i,category:occasions[index],title,color,name,message,font:1,size:100}))
gallery.unshift(...seasonal.slice(0,5))
gallery.push(...seasonal.slice(5))

export function withOccasions(site){
 if(!site || site.occasionPack===1)return site
 const ids=new Set(site.cards.map(c=>c.id))
 const added=seasonal.filter(c=>!ids.has(c.id))
 return {...site,occasionPack:1,categories:[...new Set([...site.categories,...added.map(c=>c.category)])],
  cards:[...added.filter(c=>c.id<=34),...site.cards,...added.filter(c=>c.id>34)]}
}
