//! SQLite implementation of the collection revision contract, independent of Tauri.
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde_json::Value;
use std::path::Path;
use std::time::Duration;

pub struct Store(Connection);
impl Store {
    pub fn open(path: impl AsRef<Path>) -> Result<Self, String> {
        let conn=Connection::open(path).map_err(|e|e.to_string())?;
        conn.busy_timeout(Duration::from_secs(5)).map_err(|e|e.to_string())?;
        conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
            CREATE TABLE IF NOT EXISTS collection (id INTEGER PRIMARY KEY CHECK(id=1),
                revision INTEGER NOT NULL CHECK(revision>=0), envelope TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS photos (sha TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL);")
            .map_err(|e|e.to_string())?;
        Ok(Self(conn))
    }
    pub fn read(&self)->Result<Option<Value>,String>{
        let json:Option<String>=self.0.query_row("SELECT envelope FROM collection WHERE id=1",[],|r|r.get(0)).optional().map_err(|e|e.to_string())?;
        json.map(|s|serde_json::from_str(&s).map_err(|e|e.to_string())).transpose()
    }
    pub fn compare_and_swap(&mut self, expected:u64, next:&Value)->Result<bool,String>{
        let revision=expected.checked_add(1).filter(|n|*n<=9_007_199_254_740_991).ok_or("Invalid revision")?;
        if next["schema"].as_u64()!=Some(1)||next["revision"].as_u64()!=Some(revision)||!next["photoMap"].is_object()||next.get("backup").is_none(){
            return Err("Invalid envelope".into());
        }
        let backup=&next["backup"];
        if !backup.is_null()&&(backup["format"].as_str()!=Some("bakugan-tracker")||backup["version"].as_u64()!=Some(2)||!backup["datasets"].is_object()){
            return Err("Invalid backup".into());
        }
        let json=serde_json::to_string(next).map_err(|e|e.to_string())?;
        if json.len()>20*1024*1024{return Err("Collection exceeds 20 MB".into());}
        let tx=self.0.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|e|e.to_string())?;
        let current:Option<u64>=tx.query_row("SELECT revision FROM collection WHERE id=1",[],|r|r.get(0)).optional().map_err(|e|e.to_string())?;
        if current.unwrap_or(0)!=expected{return Ok(false);}
        for photo in next["photoMap"].as_object().unwrap().values(){
            let sha=photo["sha256"].as_str().ok_or("Invalid photo hash")?;
            let mime=photo["type"].as_str().ok_or("Invalid photo type")?;
            let exists:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM photos WHERE sha=?1 AND mime=?2)",params![sha,mime],|r|r.get(0)).map_err(|e|e.to_string())?;
            if !exists{return Err("Referenced photo is missing".into());}
        }
        tx.execute("INSERT INTO collection(id,revision,envelope) VALUES(1,?1,?2) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,envelope=excluded.envelope",params![revision,json]).map_err(|e|e.to_string())?;
        tx.commit().map_err(|e|e.to_string())?;Ok(true)
    }
    pub fn put_photo(&self,sha:&str,mime:&str,data:&[u8])->Result<(),String>{
        use sha2::{Digest,Sha256};
        if !matches!(mime,"image/webp"|"image/png"|"image/jpeg")||data.len()>20*1024*1024||format!("{:x}",Sha256::digest(data))!=sha{return Err("Invalid photo".into());}
        self.0.execute("INSERT OR IGNORE INTO photos(sha,mime,data) VALUES(?1,?2,?3)",params![sha,mime,data]).map_err(|e|e.to_string())?;Ok(())
    }
    pub fn photo(&self,sha:&str)->Result<Option<(String,Vec<u8>)>,String>{
        self.0.query_row("SELECT mime,data FROM photos WHERE sha=?1",[sha],|r|Ok((r.get(0)?,r.get(1)?))).optional().map_err(|e|e.to_string())
    }
}
#[cfg(test)]
mod tests{
 use super::*;use serde_json::json;
 fn envelope(n:u64)->Value{json!({"schema":1,"revision":n,"backup":null,"photoMap":{}})}
 #[test] fn atomic_revisions(){let mut db=Store::open(":memory:").unwrap();assert!(db.read().unwrap().is_none());assert!(db.compare_and_swap(0,&envelope(1)).unwrap());assert!(!db.compare_and_swap(0,&envelope(1)).unwrap());assert_eq!(db.read().unwrap(),Some(envelope(1)));assert!(db.compare_and_swap(1,&envelope(2)).unwrap());}
 #[test] fn invalid_reference_does_not_commit(){let mut db=Store::open(":memory:").unwrap();let mut e=envelope(1);e["photoMap"]=json!({"x":{"sha256":"missing","type":"image/png"}});assert!(db.compare_and_swap(0,&e).is_err());assert!(db.read().unwrap().is_none());}
}
