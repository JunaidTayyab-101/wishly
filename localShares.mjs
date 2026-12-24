import {DatabaseSync} from 'node:sqlite'

let db
function connection(){
 if(!db){
  db=new DatabaseSync('data/cards.sqlite')
  db.exec('CREATE TABLE IF NOT EXISTS shares (id TEXT PRIMARY KEY, card TEXT NOT NULL, expires INTEGER NOT NULL)')
 }
 db.prepare('DELETE FROM shares WHERE expires<=?').run(Date.now())
 return db
}
export function localCard(id,card){
 const store=connection()
 if(card){
  store.prepare('INSERT INTO shares VALUES (?, ?, ?)').run(id,JSON.stringify(card),Date.now()+30*86400000)
  return
 }
 const row=store.prepare('SELECT card FROM shares WHERE id=?').get(id)
 if(row)return JSON.parse(row.card)
}
export function localLinks(id){
 const store=connection()
 if(id)store.prepare('DELETE FROM shares WHERE id=?').run(id)
 return store.prepare('SELECT id, expires AS expires_at FROM shares ORDER BY expires DESC').all()
}
