use actix_cors::Cors;
use actix_web::{get, web, App, HttpResponse, HttpServer, Responder};
use serde::{Deserialize, Serialize};
use serde_json::Value;
 
#[derive(Deserialize)]
struct HistoryQuery {
    timeframe: Option<String>,
}
 
#[derive(Serialize)]
struct Candle {
    time: String,
    open: f64,
    high: f64,
    low: f64,
    close: f64,
    volume: f64,
}
 
fn ts_to_date(ts: i64) -> String {
    use chrono::{TimeZone, Utc};
    Utc.timestamp_opt(ts, 0)
        .single()
        .unwrap_or_default()
        .format("%Y-%m-%d")
        .to_string()
}
 
fn parse_tv_response(text: &str) -> Option<Vec<Candle>> {
    let v: Value = serde_json::from_str(text).ok()?;
    if v.get("s").and_then(|s| s.as_str()) == Some("no_data") {
        return Some(vec![]);
    }
    let times = v.get("t")?.as_array()?;
    let opens = v.get("o")?.as_array()?;
    let highs = v.get("h")?.as_array()?;
    let lows = v.get("l")?.as_array()?;
    let closes = v.get("c")?.as_array()?;
    let volumes = v.get("v")?.as_array();
 
    let candles = times
        .iter()
        .enumerate()
        .filter_map(|(i, t)| {
            Some(Candle {
                time: ts_to_date(t.as_i64()?),
                open: opens.get(i)?.as_f64()?,
                high: highs.get(i)?.as_f64()?,
                low: lows.get(i)?.as_f64()?,
                close: closes.get(i)?.as_f64()?,
                volume: volumes
                    .and_then(|v| v.get(i))
                    .and_then(|v| v.as_f64())
                    .unwrap_or(0.0),
            })
        })
        .collect();
    Some(candles)
}
 
fn build_client() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .build()
        .unwrap_or_default()
}
 
fn resolution(tf: Option<&str>) -> &'static str {
    match tf {
        Some("1W") => "1W",
        Some("1M") => "1M",
        Some("3M") => "3M",
        Some("1Y") => "1Y",
        Some("ALL") => "ALL",
        _ => "1D",
    }
}
 
fn from_to(tf: &str) -> (i64, i64) {
    use chrono::Utc;
    let now = Utc::now().timestamp();
    let from = match tf {
        "1D"  => now - 86_400,
        "1W"  => now - 7 * 86_400,
        "1M"  => now - 30 * 86_400,
        "3M"  => now - 90 * 86_400,
        "1Y"  => now - 365 * 86_400,
        "ALL" => 0,
        _     => now - 30 * 86_400,
    };
    (from, now)
}
 
#[get("/api/stocks")]
async fn get_stocks() -> impl Responder {
    let url = "https://sharehubnepal.com/data/api/v1/security/mini-screener";
    let client = build_client();
    match client.get(url).send().await {
        Ok(r) => match r.text().await {
            Ok(text) => HttpResponse::Ok().content_type("application/json").body(text),
            Err(e)   => HttpResponse::InternalServerError().body(format!("Error: {e}")),
        },
        Err(e) => HttpResponse::InternalServerError().body(format!("Fetch error: {e}")),
    }
}
 
#[get("/api/stocks/{symbol}/history")]
async fn get_stock_history(
    path: web::Path<String>,
    query: web::Query<HistoryQuery>,
) -> impl Responder {
    let symbol = path.into_inner();
    let tf = query.timeframe.as_deref().unwrap_or("1D");
    let res = resolution(Some(tf));
    let fs = chrono::Utc::now().timestamp_millis();
 
    let url = format!(
        "https://live.nepsealpha.com/lv_data?symbol={}&resolution={}&fs={}&tck=pass",
        symbol, res, fs
    );
    println!("→ stock: {url}");
 
    let client = build_client();
    match client
        .get(&url)
        .header("Accept", "application/json, text/plain, */*")
        .header("Origin", "https://nepsealpha.com")
        .header("Referer", "https://nepsealpha.com/")
        .send()
        .await
    {
        Ok(response) => match response.text().await {
            Ok(text) => {
                println!("← preview: {}", &text[..text.len().min(300)]);
                let candles = parse_tv_response(&text).unwrap_or_default();
                let json = serde_json::to_string(&candles).unwrap_or_default();
                HttpResponse::Ok().content_type("application/json").body(json)
            }
            Err(e) => HttpResponse::InternalServerError().body(format!("Body error: {e}")),
        },
        Err(e) => HttpResponse::InternalServerError().body(format!("Fetch error: {e}")),
    }
}
 
/// NEPSE Index — uses nepsealpha's trading/1/history endpoint with from/to timestamps.
/// The lv_data endpoint returns no_data for the index; this one works.
#[get("/api/nepse/history")]
async fn get_nepse_history(query: web::Query<HistoryQuery>) -> impl Responder {
    let tf = query.timeframe.as_deref().unwrap_or("1M");
    let res = resolution(Some(tf));
    let (from, to) = from_to(tf);
 
    let url = format!(
        "https://www.nepsealpha.com/trading/1/history?symbol=NEPSE&resolution={}&from={}&to={}&currencyCode=NRS",
        res, from, to
    );
    println!("→ NEPSE index: {url}");
 
    let client = build_client();
    match client
        .get(&url)
        .header("Accept", "application/json, text/plain, */*")
        .header("Origin", "https://nepsealpha.com")
        .header("Referer", "https://nepsealpha.com/trading/chart")
        .send()
        .await
    {
        Ok(response) => {
            println!("← status: {}", response.status());
            match response.text().await {
                Ok(text) => {
                    println!("← NEPSE preview: {}", &text[..text.len().min(400)]);
                    let candles = parse_tv_response(&text).unwrap_or_default();
                    println!("← parsed {} candles", candles.len());
                    let json = serde_json::to_string(&candles).unwrap_or_default();
                    HttpResponse::Ok().content_type("application/json").body(json)
                }
                Err(e) => HttpResponse::InternalServerError().body(format!("Body error: {e}")),
            }
        }
        Err(e) => HttpResponse::InternalServerError().body(format!("Fetch error: {e}")),
    }
}
 
#[actix_web::main]
async fn main() -> std::io::Result<()> {
    println!("🚀 Rust server running on http://localhost:8080");
    HttpServer::new(|| {
        let cors = Cors::permissive();
        App::new()
            .wrap(cors)
            .service(get_stocks)
            .service(get_stock_history)
            .service(get_nepse_history)
    })
    .bind("127.0.0.1:8080")?
    .run()
    .await
}