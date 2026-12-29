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

import type { Logger } from "@prosopo/logger";
import type { RedisConnection } from "@prosopo/redis-client";
import { DEFAULT_MAX_TIMESTAMP_AGE } from "@prosopo/types";

/** The Redis client type returned by RedisConnection.getClient() */
type RedisClient = Awaited<ReturnType<RedisConnection["getClient"]>>;

const BIGINT_TAG = "__bigint__:";

/** JSON replacer that tags BigInt values so they can be restored by bigIntReviver. */
const bigIntReplacer = (_key: string, value: unknown): unknown =>
	"bigint" === typeof value ? `${BIGINT_TAG}${value.toString()}` : value;

/** JSON reviver that restores tagged BigInt values produced by bigIntReplacer. */
const bigIntReviver = (_key: string, value: unknown): unknown =>
	"string" === typeof value && value.startsWith(BIGINT_TAG)
		? BigInt(value.slice(BIGINT_TAG.length))
		: value;

const SESSION_PATCH_MAX_ATTEMPTS = 5;

/** SET KEYS[1] to ARGV[2] with EX ARGV[3] only if it still holds ARGV[1]. */
const COMPARE_AND_SET_SCRIPT = `
if redis.call("GET", KEYS[1]) ~= ARGV[1] then return 0 end
redis.call("SET", KEYS[1], ARGV[2], "EX", ARGV[3])
return 1
`;

const SESSION_KEY_PATTERNS = ["cache:session:*", "cache:detector:*"] as const;

/**
 * TTL (seconds) for the ephemeral detector-session → bundle mapping. It bridges
 * bundle assignment → the first provider call (load + run detector + submit);
 * the bundleId is promoted onto the session record for later (behavioural) hops.
 * An expired mapping makes decryption fail closed, which costs the caller a
 * challenge despite nothing having been measured about them.
 *
 * Derived from `DEFAULT_MAX_TIMESTAMP_AGE` rather than set independently. That
 * is how long the frictionless flow will still read a detector payload, so it is
 * exactly how long the key that reads it has to survive. Held separately the two
 * drifted: at 60s against a 10 minute payload window, the provider spent nine of
 * those ten minutes accepting payloads it had already discarded the means to
 * decrypt, and the assign → submit gap only has to be stalled once — a
 * backgrounded mobile tab is enough — to lose the binding.
 */
export const DETECTOR_BUNDLE_TTL_SECONDS = DEFAULT_MAX_TIMESTAMP_AGE / 1000;

/**
 * What `/detector/assign` handed out: the bundle, and the address it was
 * handed to. `ip` is absent on bindings written before it was recorded.
 */
export interface DetectorBundleBinding {
	bundleId: string;
	ip?: string;
}

/**
 * Bindings written before the address was recorded hold the bare bundle id.
 * Bundle ids never start with "{", so the two formats cannot be confused.
 */
export const parseDetectorBundleBinding = (
	raw: string,
): DetectorBundleBinding | null => {
	if (!raw.startsWith("{")) {
		return { bundleId: raw };
	}
	try {
		const parsed: unknown = JSON.parse(raw);
		if (
			typeof parsed !== "object" ||
			parsed === null ||
			!("bundleId" in parsed) ||
			typeof parsed.bundleId !== "string"
		) {
			return null;
		}
		const ip =
			"ip" in parsed && typeof parsed.ip === "string" ? parsed.ip : undefined;
		return { bundleId: parsed.bundleId, ...(ip !== undefined && { ip }) };
	} catch {
		return null;
	}
};

/**
 * Redis-backed session read cache for reducing MongoDB load.
 *
 * Provides:
 * - Session record caching (reduces MongoDB reads)
 * - Session-by-hash caching for frictionless deduplication
 *
 * Uses an existing RedisConnection from @prosopo/redis-client rather than
 * creating its own connection.
 */
export class RedisWriteQueue {
	private readonly connection: RedisConnection;
	private readonly logger: Logger;

	constructor(connection: RedisConnection, logger: Logger) {
		this.connection = connection;
		this.logger = logger;
	}

	private async getClient(): Promise<RedisClient | null> {
		if (!this.connection.isReady()) {
			return null;
		}
		try {
			return await this.connection.getClient();
		} catch {
			return null;
		}
	}

	// ── Session read cache ──────────────────────────────────────────────

	/**
	 * Cache a session record in Redis for fast lookups, reducing MongoDB reads.
	 */
	async cacheSession(
		sessionId: string,
		sessionData: Record<string, unknown>,
		ttlSeconds = 86400,
	): Promise<boolean> {
		const client = await this.getClient();
		if (!client) {
			return false;
		}

		try {
			const key = `cache:session:${sessionId}`;
			await client.set(key, JSON.stringify(sessionData, bigIntReplacer), {
				EX: ttlSeconds,
			});
			return true;
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to cache session in Redis",
				err: error,
				data: { sessionId },
			}));
			return false;
		}
	}

	/**
	 * Retrieve a cached session record from Redis.
	 */
	async getCachedSession(
		sessionId: string,
	): Promise<Record<string, unknown> | null> {
		const client = await this.getClient();
		if (!client) {
			return null;
		}

		try {
			const key = `cache:session:${sessionId}`;
			const data = await client.get(key);
			if (!data) {
				return null;
			}
			return JSON.parse(data, bigIntReviver) as Record<string, unknown>;
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to get cached session from Redis",
				err: error,
				data: { sessionId },
			}));
			return null;
		}
	}

	/**
	 * Patch the cached session in place — read the existing entry, shallow-
	 * merge the provided updates, and write it back. No-op on cache miss so
	 * the next read repopulates from Mongo. Mirrors the field-level Mongo
	 * patch done by `db.updateSessionRecord`; callers invoke both to keep
	 * Redis consistent with the DB after every in-request write.
	 */
	async patchCachedSession(
		sessionId: string,
		updates: Record<string, unknown>,
		ttlSeconds = 86400,
	): Promise<boolean> {
		return this.compareAndSetCachedSession(
			sessionId,
			ttlSeconds,
			(existing) => ({
				...existing,
				...updates,
				lastUpdatedTimestamp: new Date(),
			}),
		);
	}

	/**
	 * First-hop-wins SIMD attach on the cache — mirrors the atomic Mongo
	 * `$ifNull` pipeline update in `db.recordSessionSimdReadingsIfAbsent`.
	 * No-op on cache miss or when readings are already present.
	 */
	async patchCachedSimdReadingsIfAbsent(
		sessionId: string,
		readings: Record<string, unknown>,
		stage: string,
		ttlSeconds = 86400,
	): Promise<boolean> {
		return this.compareAndSetCachedSession(sessionId, ttlSeconds, (existing) =>
			existing.simdReadings
				? null
				: {
						...existing,
						simdReadings: readings,
						simdReadingsStage: stage,
						lastUpdatedTimestamp: new Date(),
					},
		);
	}

	/**
	 * Read-modify-write of a cached session that only lands if the entry is
	 * unchanged since it was read. A plain GET then SET would recreate a
	 * session invalidated in between (with a fresh TTL) and drop fields written
	 * by a concurrent patch. On a conflict the patch is recomputed from the
	 * new value; a vanished entry ends the patch.
	 */
	private async compareAndSetCachedSession(
		sessionId: string,
		ttlSeconds: number,
		patch: (
			existing: Record<string, unknown>,
		) => Record<string, unknown> | null,
	): Promise<boolean> {
		const client = await this.getClient();
		if (!client) {
			return false;
		}

		const key = `cache:session:${sessionId}`;
		try {
			for (let attempt = 0; attempt < SESSION_PATCH_MAX_ATTEMPTS; attempt++) {
				const current = await client.get(key);
				if (!current) return false;
				const next = patch(
					JSON.parse(current, bigIntReviver) as Record<string, unknown>,
				);
				if (!next) return false;
				const written = await client.eval(COMPARE_AND_SET_SCRIPT, {
					keys: [key],
					arguments: [
						current,
						JSON.stringify(next, bigIntReplacer),
						String(ttlSeconds),
					],
				});
				if (written === 1) return true;
			}
			this.logger.warn(() => ({
				msg: "Gave up patching cached session after repeated conflicts",
				data: { sessionId },
			}));
			return false;
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to patch cached session in Redis",
				err: error,
				data: { sessionId },
			}));
			return false;
		}
	}

	/**
	 * Invalidate a cached session when it's updated.
	 */
	async invalidateCachedSession(sessionId: string): Promise<void> {
		const client = await this.getClient();
		if (!client) {
			return;
		}

		try {
			await client.del(`cache:session:${sessionId}`);
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to invalidate cached session in Redis",
				err: error,
				data: { sessionId },
			}));
		}
	}

	/**
	 * Invalidate the hash → sessionId mapping used by /frictionless for
	 * dedup. Must be called alongside `invalidateCachedSession` when a
	 * session is consumed, otherwise the hash mapping keeps resolving to
	 * a dead sessionId for the remainder of its 1-hour TTL.
	 */
	async invalidateCachedSessionByHash(
		userSitekeyIpHash: string,
	): Promise<void> {
		const client = await this.getClient();
		if (!client) {
			return;
		}

		try {
			await client.del(`cache:session:hash:${userSitekeyIpHash}`);
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to invalidate cached session hash in Redis",
				err: error,
				data: { userSitekeyIpHash },
			}));
		}
	}

	// ── Frictionless session deduplication cache ────────────────────────

	/**
	 * Cache a session lookup by userSitekeyIpHash for frictionless deduplication.
	 * Extends the effective TTL of the cached session, reducing duplicate
	 * session creation under concurrent requests for the same user+site+IP.
	 */
	async cacheSessionByHash(
		userSitekeyIpHash: string,
		sessionId: string,
		ttlSeconds = 3600,
	): Promise<boolean> {
		const client = await this.getClient();
		if (!client) {
			return false;
		}

		try {
			const key = `cache:session:hash:${userSitekeyIpHash}`;
			await client.set(key, sessionId, { EX: ttlSeconds });
			return true;
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to cache session hash in Redis",
				err: error,
				data: { userSitekeyIpHash },
			}));
			return false;
		}
	}

	/**
	 * Get cached sessionId by userSitekeyIpHash for frictionless deduplication.
	 */
	async getCachedSessionByHash(
		userSitekeyIpHash: string,
	): Promise<string | null> {
		const client = await this.getClient();
		if (!client) {
			return null;
		}

		try {
			const key = `cache:session:hash:${userSitekeyIpHash}`;
			return await client.get(key);
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to get cached session hash from Redis",
				err: error,
				data: { userSitekeyIpHash },
			}));
			return null;
		}
	}

	// ── Detector bundle assignment (ephemeral mapping) ───────────────────

	/**
	 * Bind a detector session id to the precomputed bundle assigned to it and
	 * the address that asked for it. Lives as long as a detector payload is
	 * still accepted (see {@link DETECTOR_BUNDLE_TTL_SECONDS}). Returns false if
	 * Redis is unavailable so the caller can fail closed.
	 */
	async cacheDetectorBundle(
		detectorSessionId: string,
		binding: DetectorBundleBinding,
		ttlSeconds: number = DETECTOR_BUNDLE_TTL_SECONDS,
	): Promise<boolean> {
		const client = await this.getClient();
		if (!client) {
			return false;
		}
		try {
			await client.set(
				`cache:detector:${detectorSessionId}`,
				JSON.stringify(binding),
				{ EX: ttlSeconds },
			);
			return true;
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to cache detector bundle assignment in Redis",
				err: error,
				data: { detectorSessionId },
			}));
			return false;
		}
	}

	/**
	 * Read and delete the binding for a detector session id in one step, so a
	 * binding is good for one frictionless request. Null if it is absent,
	 * expired or already used (⇒ caller treats the payload as invalid).
	 */
	async consumeDetectorBundle(
		detectorSessionId: string,
	): Promise<DetectorBundleBinding | null> {
		const client = await this.getClient();
		if (!client) {
			return null;
		}
		try {
			const raw = await client.getDel(`cache:detector:${detectorSessionId}`);
			return raw === null ? null : parseDetectorBundleBinding(raw);
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to consume detector bundle assignment from Redis",
				err: error,
				data: { detectorSessionId },
			}));
			return null;
		}
	}

	/**
	 * Cache an origin → escalation sessionId mapping for the post-PoW
	 * escalation flow.
	 *
	 * Background: when the routing machine returns image/puzzle from the
	 * postPow phase, `buildEscalation` (`api/captcha/submitPoWCaptchaSolution.ts`)
	 * mints a new session with a fresh `sessionId` and returns it on the
	 * `escalation` field. A widget that handles the escalation cleanly
	 * mounts the next captcha with the new sessionId. But there are
	 * several real-world paths where the widget keeps using the original
	 * sessionId for the follow-up `/captcha/{type}` request — bundled SDK
	 * versions that predate the escalation handler, dapps that hand-roll
	 * the wrapper, network-glitch retries, or browser-tab races. The
	 * original session has been consumed and soft-deleted by the
	 * preceding `/captcha/pow`, so the follow-up gets
	 * `NO_SESSION_FOUND` and the user sees an inline error → FAQ.
	 *
	 * This mapping lets `isValidRequest` resolve the original sessionId
	 * forward to the live escalation session and proceed normally.
	 *
	 * TTL is short on purpose: escalation handoffs complete in seconds
	 * (the user solves the follow-up immediately) and a stale mapping
	 * pointing at a long-gone session would just produce a different
	 * shape of NO_SESSION_FOUND.
	 */
	async cacheSessionEscalation(
		originSessionId: string,
		escalationSessionId: string,
		ttlSeconds = 600,
	): Promise<boolean> {
		const client = await this.getClient();
		if (!client) {
			return false;
		}

		try {
			const key = `cache:session:escalation:${originSessionId}`;
			await client.set(key, escalationSessionId, { EX: ttlSeconds });
			return true;
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to cache session escalation mapping in Redis",
				err: error,
				data: { originSessionId, escalationSessionId },
			}));
			return false;
		}
	}

	/**
	 * Resolve an original sessionId to its escalation sessionId, if one was
	 * recorded. Returns null when there is no mapping (either no escalation
	 * happened, or the TTL has elapsed).
	 */
	async getCachedSessionEscalation(
		originSessionId: string,
	): Promise<string | null> {
		const client = await this.getClient();
		if (!client) {
			return null;
		}

		try {
			const key = `cache:session:escalation:${originSessionId}`;
			return await client.get(key);
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to get cached session escalation mapping from Redis",
				err: error,
				data: { originSessionId },
			}));
			return null;
		}
	}

	/**
	 * Invalidate an escalation mapping. Called when the escalation session
	 * itself is consumed so subsequent retries on the origin sessionId fall
	 * through to the standard NO_SESSION_FOUND path rather than chasing a
	 * second-hand stale pointer.
	 */
	async invalidateCachedSessionEscalation(
		originSessionId: string,
	): Promise<void> {
		const client = await this.getClient();
		if (!client) {
			return;
		}

		try {
			const key = `cache:session:escalation:${originSessionId}`;
			await client.del(key);
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to invalidate cached session escalation mapping",
				err: error,
				data: { originSessionId },
			}));
		}
	}

	/**
	 * Drop every session-related key from Redis. Intended for provider
	 * startup so a fresh process can never inherit stale read-cache or
	 * dedup-by-hash entries written by an earlier (possibly crashed) run.
	 *
	 * Uses SCAN — KEYS would block the Redis server on large keyspaces.
	 *
	 * Bypasses the `isReady()` fast-path that other methods use because
	 * this runs during startup, before the Redis client's async
	 * connect() handshake has had time to flip the flag. We await the
	 * connection promise directly with a bounded timeout so we don't
	 * hang the boot sequence when Redis is unreachable.
	 */
	async clearAllSessionRecords(timeoutMs = 5000): Promise<void> {
		this.logger.info(() => ({
			msg: "Clearing Redis session records at startup",
		}));

		let client: RedisClient;
		try {
			client = await Promise.race<RedisClient>([
				this.connection.getClient(),
				new Promise<RedisClient>((_, reject) =>
					setTimeout(
						() => reject(new Error("Redis connection timeout")),
						timeoutMs,
					),
				),
			]);
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Skipped Redis session cleanup — Redis not reachable",
				err: error,
			}));
			return;
		}

		try {
			let totalDeleted = 0;
			for (const pattern of SESSION_KEY_PATTERNS) {
				for await (const key of client.scanIterator({
					MATCH: pattern,
					COUNT: 500,
				})) {
					const keys = Array.isArray(key) ? key : [key];
					if (keys.length > 0) {
						await client.del(keys);
						totalDeleted += keys.length;
					}
				}
			}
			this.logger.info(() => ({
				msg: "Cleared Redis session records at startup",
				data: { totalDeleted },
			}));
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to clear Redis session records at startup",
				err: error,
			}));
		}
	}

	/**
	 * Check if the underlying Redis connection is ready.
	 */
	isReady(): boolean {
		return this.connection.isReady();
	}
}
