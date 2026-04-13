use axum::{
	Router,
	http::{Method, header},
	routing::post,
};
use tokio::net::TcpListener;
use tower_http::{
	cors::{self, CorsLayer},
	trace::TraceLayer,
};

#[tokio::main]
async fn main() {
	tracing_subscriber::fmt()
		.with_env_filter("figma_selection_test=info,warn")
		.init();

	let mut app = Router::new()
		.route("/figma/selection", post(handle_selection))
		.layer(TraceLayer::new_for_http());

	if cfg!(debug_assertions) {
		app = app.layer(
			CorsLayer::new()
				.allow_origin(cors::Any)
				.allow_methods([
					Method::GET,
					Method::POST,
					Method::PUT,
					Method::PATCH,
					Method::DELETE,
					Method::OPTIONS,
				])
				.allow_headers([
					header::CONTENT_TYPE,
					"session-token".parse().unwrap(),
				]),
		);
	}

	let listener = TcpListener::bind("0.0.0.0:9456")
		.await
		.expect("failed to bind to port 9456");

	println!("Server starting on 0.0.0.0:9456");

	axum::serve(listener, app).await.unwrap();
}

async fn handle_selection(body: String) -> String {
	println!("\nReceived selection:\n{}", body);

	"Selection received".into()
}
