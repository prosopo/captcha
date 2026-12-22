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

//! `errorCodes.ts`: every kind of failure, frontend and backend alike. The code says what
//! failed; where is the site's job. Callers branch on it and the widget translates by it
//! (`ERRORS.<CODE>`), so renaming one is a breaking API change.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ErrorCodeDefinition {
    /// English text, sent to clients for public codes and used in logs.
    pub message: &'static str,
    /// Defaults to 500.
    pub status: Option<u16>,
    /// Defaults to false.
    pub public: Option<bool>,
}

macro_rules! error_codes {
    ($($variant:ident = $code:literal { $message:literal $(, status: $status:literal)? $(, public: $public:literal)? },)*) => {
        #[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
        pub enum ErrorCode {
            $($variant,)*
        }

        impl ErrorCode {
            /// In the TS table's order.
            pub const ALL: &'static [ErrorCode] = &[$(ErrorCode::$variant,)*];

            pub const fn as_str(self) -> &'static str {
                match self {
                    $(ErrorCode::$variant => $code,)*
                }
            }

            pub const fn definition(self) -> ErrorCodeDefinition {
                match self {
                    $(ErrorCode::$variant => ErrorCodeDefinition {
                        message: $message,
                        status: error_codes!(@optional $($status)?),
                        public: error_codes!(@optional $($public)?),
                    },)*
                }
            }
        }
    };
    (@optional) => { None };
    (@optional $value:literal) => { Some($value) };
}

error_codes! {
    BackendError = "BACKEND_ERROR" { "Server error" },
    FrontendError = "FRONTEND_ERROR" { "Unexpected error" },
    Unexpected = "UNEXPECTED" { "Unexpected error" },
    NotImplemented = "NOT_IMPLEMENTED" { "Method not implemented", status: 501 },
    ServiceNotReady = "SERVICE_NOT_READY" { "Service not ready", status: 503 },
    ConfigInvalid = "CONFIG_INVALID" { "Invalid configuration" },
    DbUnavailable = "DB_UNAVAILABLE" { "Database unavailable", status: 503 },
    DbQueryFailed = "DB_QUERY_FAILED" { "Database query failed" },
    RecordNotFound = "RECORD_NOT_FOUND" { "Record not found" },
    InvalidData = "INVALID_DATA" { "Invalid data" },
    DatasetInvalid = "DATASET_INVALID" { "Invalid dataset" },
    FileError = "FILE_ERROR" { "File error" },
    CliInvalidArgument = "CLI_INVALID_ARGUMENT" { "Invalid parameter" },
    BillingFailed = "BILLING_FAILED" { "Billing error" },
    InvalidRequest = "INVALID_REQUEST" { "Invalid request", status: 400, public: true },
    Unauthorized = "UNAUTHORIZED" { "Unauthorized", status: 401, public: true },
    Forbidden = "FORBIDDEN" { "Forbidden", status: 403, public: true },
    RateLimited = "RATE_LIMITED" { "Too many requests", status: 429, public: true },
    SiteKeyInvalid = "SITE_KEY_INVALID" { "Invalid site key", status: 400, public: true },
    SiteKeyNotRegistered = "SITE_KEY_NOT_REGISTERED" { "Site key not registered", status: 400, public: true },
    OriginNotAllowed = "ORIGIN_NOT_ALLOWED" { "Unauthorized origin URL", status: 400, public: true },
    InvalidIp = "INVALID_IP" { "Invalid IP", status: 400, public: true },
    InvalidSolution = "INVALID_SOLUTION" { "Invalid solution", status: 400, public: true },
    InvalidSalt = "INVALID_SALT" { "Invalid salt", status: 400, public: true },
    InvalidTimestamp = "INVALID_TIMESTAMP" { "Invalid timestamp", status: 400, public: true },
    TimestampTooOld = "TIMESTAMP_TOO_OLD" { "Timestamp too old", status: 400, public: true },
    NoSessionFound = "NO_SESSION_FOUND" { "No session found", status: 400, public: true },
    SolutionNotFound = "SOLUTION_NOT_FOUND" { "Solution not found", status: 400, public: true },
    IncorrectCaptchaType = "INCORRECT_CAPTCHA_TYPE" { "Incorrect CAPTCHA type", status: 400, public: true },
    CaptchaFailed = "CAPTCHA_FAILED" { "You answered one or more captchas incorrectly. Please try again", status: 400, public: true },
    ClientSessionMismatch = "CLIENT_SESSION_MISMATCH" { "Session mismatch. The captcha was not completed in this session.", status: 400, public: true },
    DecisionMachineDenied = "DECISION_MACHINE_DENIED" { "Denied by the decision machine", status: 400, public: true },
    FailedIpValidation = "FAILED_IP_VALIDATION" { "IP validation failed", status: 400, public: true },
    AccessPolicyBlock = "ACCESS_POLICY_BLOCK" { "Access blocked by policy", status: 400, public: true },
    AbuserBlocked = "ABUSER_BLOCKED" { "Requests from networks flagged for abuse are not allowed for this site", status: 400, public: true },
    CrawlerBlocked = "CRAWLER_BLOCKED" { "Requests from known crawlers are not allowed for this site", status: 400, public: true },
    DatacenterBlocked = "DATACENTER_BLOCKED" { "Requests from datacenter IP addresses are not allowed for this site", status: 400, public: true },
    DisallowedWebview = "DISALLOWED_WEBVIEW" { "Requests from in-app browsers (WebViews) are not allowed for this site", status: 400, public: true },
    MobileBlocked = "MOBILE_BLOCKED" { "Requests from mobile network connections are not allowed for this site", status: 400, public: true },
    ProxyBlocked = "PROXY_BLOCKED" { "Requests from proxy servers are not allowed for this site", status: 400, public: true },
    SatelliteBlocked = "SATELLITE_BLOCKED" { "Requests from satellite connections are not allowed for this site", status: 400, public: true },
    TorBlocked = "TOR_BLOCKED" { "Requests from Tor exit nodes are not allowed for this site", status: 400, public: true },
    VpnBlocked = "VPN_BLOCKED" { "Requests from VPN connections are not allowed for this site", status: 400, public: true },
    TooManyLocalhost = "TOO_MANY_LOCALHOST" { "Too many CAPTCHA requests from localhost for this site key", status: 400, public: true },
    SpamEmailDomain = "SPAM_EMAIL_DOMAIN" { "Email domain not allowed", status: 400, public: true },
    SpamEmailRule = "SPAM_EMAIL_RULE" { "Email address blocked by spam filter rules", status: 400, public: true },
    SpamEmailCountExceeded = "SPAM_EMAIL_COUNT_EXCEEDED" { "Too many submissions from this email address", status: 400, public: true },
    ProviderVerifyFailed = "PROVIDER_VERIFY_FAILED" { "Provider verification failed", status: 400, public: true },
    WalletNotFound = "WALLET_NOT_FOUND" { "No extension found", public: true },
    SiteKeyMissing = "SITE_KEY_MISSING" { "SITE KEY missing", public: true },
    InsecureContext = "INSECURE_CONTEXT" { "Procaptcha requires a secure (HTTPS) connection", public: true },
    InvalidUrl = "INVALID_URL" { "Invalid URL", status: 400, public: true },
    InvalidTierRequestQuota = "INVALID_TIER_REQUEST_QUOTA" { "No plan matches the requested tier", status: 400, public: true },
    EmailSendFailed = "EMAIL_SEND_FAILED" { "Failed to send email", public: true },
    UserNotFound = "USER_NOT_FOUND" { "User not found", status: 404, public: true },
    AccountNotFound = "ACCOUNT_NOT_FOUND" { "Account not found", status: 404, public: true },
    SiteNotFound = "SITE_NOT_FOUND" { "Site not found", status: 404, public: true },
    ProtectInstanceNotFound = "PROTECT_INSTANCE_NOT_FOUND" { "Protect instance not found", status: 404, public: true },
    FeatureNotEnabled = "FEATURE_NOT_ENABLED" { "Feature not enabled", status: 403, public: true },
    CaptchaTypeSwitchedOff = "CAPTCHA_TYPE_SWITCHED_OFF" { "Captcha type switched off", status: 403, public: true },
    InvalidDomain = "INVALID_DOMAIN" { "Invalid domain", status: 400, public: true },
    DomainLimitReached = "DOMAIN_LIMIT_REACHED" { "Domain limit reached", status: 400, public: true },
    CannotDeactivateLastSite = "CANNOT_DEACTIVATE_LAST_SITE" { "Cannot deactivate the last active site", status: 400, public: true },
    CannotDeleteLastUser = "CANNOT_DELETE_LAST_USER" { "Cannot delete last user", status: 400, public: true },
    CannotDeleteOwnUser = "CANNOT_DELETE_OWN_USER" { "Cannot delete your own account", status: 400, public: true },
    CannotModifyOwnerUser = "CANNOT_MODIFY_OWNER_USER" { "Cannot modify owner user", status: 400, public: true },
    CannotModifyUser = "CANNOT_MODIFY_USER" { "Cannot modify user", status: 400, public: true },
    UserAlreadyExists = "USER_ALREADY_EXISTS" { "User already exists", status: 400, public: true },
    DuplicateSiteName = "DUPLICATE_SITE_NAME" { "A site with this name already exists", status: 400, public: true },
    InvalidSiteName = "INVALID_SITE_NAME" { "Site name must contain only letters, numbers, hyphens, and underscores", status: 400, public: true },
    NoSuggestionsFound = "NO_SUGGESTIONS_FOUND" { "No suggestions found", status: 404, public: true },
    ApiKeysInvalidNumberOfSites = "API_KEYS_INVALID_NUMBER_OF_SITES" { "Invalid number of sites for API keys", status: 400, public: true },
    ApiKeysNotFound = "API_KEYS_NOT_FOUND" { "API keys not found", status: 404, public: true },
    ProtectGlobalSiteKeyInUse = "PROTECT_GLOBAL_SITE_KEY_IN_USE" { "Global site key already in use", status: 400, public: true },
    ProtectSettingsChanged = "PROTECT_SETTINGS_CHANGED" { "Protect settings changed since they were loaded", status: 412, public: true },
    PaymentMethodRequired = "PAYMENT_METHOD_REQUIRED" { "Account requires a payment method", status: 402, public: true },
    PaymentMethodTypeNotAllowed = "PAYMENT_METHOD_TYPE_NOT_ALLOWED" { "Payment method type not allowed", status: 400, public: true },
    PaymentFailed = "PAYMENT_FAILED" { "Payment failed", status: 404, public: true },
    BillingNotFound = "BILLING_NOT_FOUND" { "Billing record not found", status: 404, public: true },
}

impl ErrorCode {
    /// `isErrorCode`: only the table's own keys, never an inherited one like `toString`.
    pub fn parse(value: &str) -> Option<ErrorCode> {
        ErrorCode::ALL
            .iter()
            .copied()
            .find(|code| code.as_str() == value)
    }
}

pub fn is_error_code(value: &str) -> bool {
    ErrorCode::parse(value).is_some()
}

impl std::fmt::Display for ErrorCode {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.as_str())
    }
}
