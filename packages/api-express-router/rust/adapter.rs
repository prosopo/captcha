// Copyright 2021-2026 Prosopo (UK) Ltd.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

//! `ApiExpressDefaultEndpointAdapter`: the one place a body is validated and the one place an
//! endpoint's failure becomes a response.

use crate::context::{RequestBody, RequestLog};
use crate::errors::{json_response, send_error_response};
use axum::extract::Request;
use axum::response::Response;
use prosopo_api_route::{ApiRequestError, BoxFuture, DynApiEndpoint, ValidationError};
use prosopo_common::coded::{ErrorCode, ErrorSite, JsError, ProsopoError, Thrown};
use prosopo_logger::{get_logger, LogLevel, Logger};
use serde_json::Value;
use std::sync::Arc;

/// `ApiExpressEndpointAdapter`.
pub trait EndpointAdapter: Send + Sync {
    fn handle_request(&self, endpoint: Arc<dyn DynApiEndpoint>, request: Request) -> BoxFuture<'_, Response>;
}

pub struct DefaultEndpointAdapter {
    log_level: LogLevel,
    error_status_code: u16,
}

impl DefaultEndpointAdapter {
    /// `createApiExpressDefaultEndpointAdapter(logLevel, errorStatusCode = 500)`.
    pub fn new(log_level: LogLevel, error_status_code: Option<u16>) -> DefaultEndpointAdapter {
        DefaultEndpointAdapter {
            log_level,
            error_status_code: error_status_code.unwrap_or(500),
        }
    }

    /// The error a failed endpoint is answered with: its own when it is a `ProsopoError`, else
    /// one the endpoint did not anticipate (`APIX-2`), with this adapter's status.
    fn response_error(&self, error: &(dyn std::error::Error + Send + Sync + 'static)) -> ProsopoError {
        match error.downcast_ref::<ProsopoError>() {
            Some(error) => error.clone(),
            None => ProsopoError::new(ErrorCode::Unexpected, ErrorSite::new("APIX-2"))
                .with_cause(JsError::from_std(error))
                .with_status(self.error_status_code),
        }
    }
}

/// The body's `ZodError`, as the cause of the parse failure.
fn zod_error(issues: &ValidationError) -> Thrown {
    let issues: Vec<Value> = issues.issues.iter().filter_map(|issue| serde_json::to_value(issue).ok()).collect();
    Thrown::from(JsError::builtin("ZodError", serde_json::to_string_pretty(&issues).unwrap_or_default()).with_name("ZodError").with_prop("issues", Thrown::from(Value::Array(issues))))
}

/// `new ProsopoError({ code: "INVALID_REQUEST", errorSite: "APIX-1", ... })`.
fn parse_error(issues: &ValidationError) -> ProsopoError {
    ProsopoError::new(ErrorCode::InvalidRequest, ErrorSite::new("APIX-1")).with_message("Error parsing request").with_cause(zod_error(issues))
}

impl EndpointAdapter for DefaultEndpointAdapter {
    fn handle_request(&self, endpoint: Arc<dyn DynApiEndpoint>, request: Request) -> BoxFuture<'_, Response> {
        Box::pin(async move {
            let body: Option<Value> = request.extensions().get::<RequestBody>().map(|body| body.0.clone());
            let logger: Logger = request
                .extensions()
                .get::<RequestLog>()
                .map(|log| log.logger.clone())
                .unwrap_or_else(|| get_logger(self.log_level, "api"));
            match endpoint.handle_request(body.as_ref(), Some(&logger)).await {
                Ok(response) => {
                    let body: Value = serde_json::to_value(&response).unwrap_or(Value::Null);
                    json_response(200, "OK", &body)
                }
                Err(failure) => {
                    let error: ProsopoError = match failure {
                        ApiRequestError::Parse(issues) => parse_error(&issues),
                        ApiRequestError::Process(error) => self.response_error(error.as_ref()),
                    };
                    send_error_response(error, ErrorSite::new("APIX-6"), Some(&logger))
                }
            }
        })
    }
}
