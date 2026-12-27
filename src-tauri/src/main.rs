use reqwest::{redirect::Policy, Client};
use rusqlite::Connection;
use serde_json::{json, Value};
use std::{process::Command, sync::Mutex, time::Duration};
use tauri::{ipc::Channel, Manager, State};
use tokio::sync::oneshot;

type Result<T> = std::result::Result<T, String>;
struct Store(Mutex<Connection>);
type Stop = Mutex<Option<oneshot::Sender<()>>>;

fn database(db: Connection) -> rusqlite::Result<Store> {
    db.execute_batch("PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL); INSERT OR IGNORE INTO workspace VALUES(1,'null');")?;
    Ok(Store(Mutex::new(db)))
}
fn read(store: &Store) -> Result<String> {
    store
        .0
        .lock()
        .unwrap()
        .query_row("SELECT body FROM workspace WHERE id=1", [], |row| {
            row.get(0)
        })
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn load(store: State<Store>) -> Result<String> {
    read(&store)
}
fn write(store: &Store, body: String) -> Result<usize> {
    let mut db = store.0.lock().unwrap();
    let tx = db.transaction().map_err(|e| e.to_string())?;
    tx.execute("UPDATE workspace SET body=?1 WHERE id=1", [&body])
        .map_err(|e| e.to_string())?;
    let saved: String = tx
        .query_row("SELECT body FROM workspace WHERE id=1", [], |row| {
            row.get(0)
        })
        .map_err(|e| e.to_string())?;
    if saved != body {
        return Err("Storage verification failed".into());
    }
    let data: Value = serde_json::from_str(&saved).map_err(|e| e.to_string())?;
    let mut count = 0;
    for chat in data["chats"].as_array().ok_or("Missing conversations")? {
        count += chat["messages"].as_array().ok_or("Missing messages")?.len();
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(count)
}
#[tauri::command]
fn save(store: State<Store>, body: String) -> Result<usize> {
    write(&store, body)
}

fn local(m: &Value) -> bool {
    let name = m["name"].as_str().unwrap_or("").to_lowercase();
    !name.is_empty()
        && !name.contains("cloud")
        && !name.contains("embed")
        && m["remote_host"].is_null()
        && m["remote_model"].is_null()
}
async fn installed(client: &Client) -> Result<Vec<String>> {
    let response = client
        .get("http://127.0.0.1:11434/api/tags")
        .timeout(Duration::from_secs(5))
        .send()
        .await
        .map_err(|_| "Offline")?;
    let data: Value = response.json().await.map_err(|_| "Invalid response")?;
    Ok(data["models"]
        .as_array()
        .ok_or("Missing models")?
        .iter()
        .filter(|m| local(m))
        .map(|m| m["name"].as_str().unwrap().to_owned())
        .collect())
}
fn has_app() -> bool {
    Command::new("/usr/bin/open")
        .args(["-Ra", "Ollama"])
        .output()
        .is_ok_and(|o| o.status.success())
}
#[tauri::command]
async fn models(client: State<'_, Client>) -> Result<Vec<String>> {
    installed(&client).await.map_err(|_| {
        if has_app() {
            "stopped".into()
        } else {
            "missing".into()
        }
    })
}
#[tauri::command]
fn launch(install: bool) -> Result<()> {
    let mut open = Command::new("/usr/bin/open");
    if install {
        open.arg("https://ollama.com/download/mac");
    } else {
        open.args(["-a", "Ollama"]);
    }
    if open.status().is_ok_and(|s| s.success()) {
        Ok(())
    } else {
        Err("Could not open Ollama".into())
    }
}
#[tauri::command]
fn stop(cancel: State<Stop>) {
    if let Some(sender) = cancel.lock().unwrap().take() {
        let _ = sender.send(());
    }
}
#[tauri::command]
async fn chat(
    client: State<'_, Client>,
    cancel: State<'_, Stop>,
    model: String,
    messages: Vec<Value>,
    temperature: f64,
    events: Channel<String>,
) -> Result<()> {
    let (sender, receiver) = oneshot::channel();
    *cancel.lock().unwrap() = Some(sender);
    tokio::select! {
    _=receiver=>Err("Stopped".into()),
    result=stream(&client,model,messages,temperature,events)=>result
    }
}
async fn stream(
    client: &Client,
    model: String,
    messages: Vec<Value>,
    temperature: f64,
    events: Channel<String>,
) -> Result<()> {
    if !installed(client).await?.contains(&model) {
        return Err("Unknown local model".into());
    }
    let mut body = json!({"model":model,"messages":messages,"stream":true,"options":{"temperature":temperature,"num_ctx":8192}});
    if model.starts_with("gemma4") || model.starts_with("qwen3") {
        body["think"] = json!(false);
    }
    let mut response = client
        .post("http://127.0.0.1:11434/api/chat")
        .json(&body)
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|_| "Ollama failed")?;
    let mut line = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Lost connection")? {
        for byte in chunk {
            if byte != b'\n' {
                line.push(byte);
                continue;
            }
            if line.is_empty() {
                continue;
            }
            let part: Value = serde_json::from_slice(&line).map_err(|_| "Invalid reply")?;
            line.clear();
            if part.get("error").is_some() {
                return Err("Model error".into());
            }
            if let Some(text) = part["message"]["content"]
                .as_str()
                .filter(|t| !t.is_empty())
            {
                events.send(text.to_string()).map_err(|_| "Closed")?;
            }
            if part["done"] == true {
                return Ok(());
            }
        }
    }
    Err("Incomplete reply".into())
}
#[tauri::command]
async fn pick_file() -> Result<Option<String>> {
    let Some(file) = rfd::AsyncFileDialog::new()
        .add_filter("Flight Deck archive", &["json"])
        .pick_file()
        .await
    else {
        return Ok(None);
    };
    let metadata = std::fs::metadata(file.path()).map_err(|_| "Cannot open file")?;
    if !metadata.is_file() || metadata.len() > 64 * 1024 * 1024 {
        return Err("Invalid file or larger than 64 MB".into());
    }
    std::fs::read_to_string(file.path())
        .map(Some)
        .map_err(|_| "Cannot read archive".into())
}
#[tauri::command]
async fn export_file(markdown: bool, body: String) -> Result<bool> {
    let name = if markdown {
        "Flight Deck.md"
    } else {
        "Flight Deck.json"
    };
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_file_name(name)
        .save_file()
        .await
    else {
        return Ok(false);
    };
    file.write(body.as_bytes())
        .await
        .map_err(|_| "Could not write file")?;
    Ok(true)
}
fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            app.manage(database(Connection::open(dir.join("flight-deck.sqlite"))?)?);
            app.manage(
                Client::builder()
                    .no_proxy()
                    .redirect(Policy::none())
                    .connect_timeout(Duration::from_secs(4))
                    .build()?,
            );
            app.manage(Stop::new(None));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load,
            save,
            models,
            launch,
            chat,
            stop,
            pick_file,
            export_file
        ])
        .run(tauri::generate_context!())
        .expect("Could not open Flight Deck");
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_remote() {
        for m in [
            json!({"name":"a:cloud"}),
            json!({"name":"a","remote_host":"outside"}),
            json!({"name":"a","remote_model":"b"}),
            json!({"name":"embeddinggemma"}),
        ] {
            assert!(!local(&m))
        }
        assert!(local(&json!({"name":"gemma3:1b"})));
    }
    #[test]
    fn rollback() {
        let db = database(Connection::open_in_memory().unwrap()).unwrap();
        let body = json!({"chats":[{"messages":[{},{}]}]}).to_string();
        assert_eq!(write(&db, body.clone()).unwrap(), 2);
        assert!(write(&db, "{}".into()).is_err());
        assert_eq!(read(&db).unwrap(), body);
    }
}
