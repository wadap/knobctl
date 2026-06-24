import {
	action,
	type DialAction,
	type DialDownEvent,
	type DialRotateEvent,
	type DidReceiveSettingsEvent,
	SingletonAction,
	streamDeck,
	type WillAppearEvent,
} from "@elgato/streamdeck";
import { exec } from "node:child_process";

/** Per-instance settings, edited via the Property Inspector. */
type DialSettings = {
	/** Static text shown on the LCD top line. */
	title?: string;
	/** Command run on clockwise rotation. */
	cmdRight?: string;
	/** Command run on counter-clockwise rotation. */
	cmdLeft?: string;
	/** Command run on dial press. */
	cmdPush?: string;
	/** Command run on appear to populate the LCD value line. */
	cmdStatus?: string;
	/** Whether to show command stdout on the LCD value line (default true). */
	showStdout?: boolean;
	/** Debounce window for rotation, in milliseconds (default 300). */
	debounceMs?: number;
};

/** Transient runtime state, keyed by action instance id. */
type DialState = {
	netTicks: number;
	timer?: NodeJS.Timeout;
};

const COMMAND_TIMEOUT_MS = 15_000;
const MAX_BUFFER = 1024 * 1024;
const DEFAULT_TITLE = "knobctl";
const DEFAULT_DEBOUNCE_MS = 300;

@action({ UUID: "com.wadap.knobctl.dial" })
export class CommandDial extends SingletonAction<DialSettings> {
	readonly #states = new Map<string, DialState>();

	override async onWillAppear(ev: WillAppearEvent<DialSettings>): Promise<void> {
		if (!ev.action.isDial()) {
			return;
		}
		const settings = ev.payload.settings;
		await ev.action.setFeedback({
			title: settings.title ?? DEFAULT_TITLE,
			value: "",
			indicator: { opacity: 0 },
		});
		if (settings.cmdStatus) {
			const out = await this.#run(settings.cmdStatus, { KNOBCTL_EVENT: "status" });
			await this.#render(ev.action, settings, out);
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<DialSettings>): Promise<void> {
		if (!ev.action.isDial()) {
			return;
		}
		await ev.action.setFeedback({ title: ev.payload.settings.title ?? DEFAULT_TITLE });
	}

	override async onDialRotate(ev: DialRotateEvent<DialSettings>): Promise<void> {
		if (!ev.action.isDial()) {
			return;
		}
		const settings = ev.payload.settings;
		const id = ev.action.id;
		const state = this.#states.get(id) ?? { netTicks: 0 };
		state.netTicks += ev.payload.ticks;
		this.#states.set(id, state);

		// Optimistic feedback while we wait for the debounce window to settle.
		await ev.action.setFeedback({ value: "…" });

		if (state.timer) {
			clearTimeout(state.timer);
		}
		const wait = Math.max(0, Number(settings.debounceMs ?? DEFAULT_DEBOUNCE_MS));
		const dial = ev.action;
		state.timer = setTimeout(() => {
			void this.#fireRotate(dial, settings, id);
		}, wait);
	}

	override async onDialDown(ev: DialDownEvent<DialSettings>): Promise<void> {
		if (!ev.action.isDial()) {
			return;
		}
		const settings = ev.payload.settings;
		if (!settings.cmdPush) {
			return;
		}
		const out = await this.#run(settings.cmdPush, { KNOBCTL_EVENT: "push" });
		await this.#render(ev.action, settings, out);
	}

	/** Runs the accumulated rotation as a single command once the dial settles. */
	async #fireRotate(dial: DialAction<DialSettings>, settings: DialSettings, id: string): Promise<void> {
		const state = this.#states.get(id);
		if (!state) {
			return;
		}
		const delta = state.netTicks;
		state.netTicks = 0;
		state.timer = undefined;
		if (delta === 0) {
			return;
		}
		const command = delta > 0 ? settings.cmdRight : settings.cmdLeft;
		if (!command) {
			await this.#render(dial, settings, "");
			return;
		}
		const out = await this.#run(command, {
			KNOBCTL_EVENT: "rotate",
			KNOBCTL_DELTA: String(delta),
			KNOBCTL_TICKS: String(Math.abs(delta)),
		});
		await this.#render(dial, settings, out);
	}

	/** Updates the LCD with the title and (optionally) the command output. */
	async #render(dial: DialAction<DialSettings>, settings: DialSettings, out: string): Promise<void> {
		const value = settings.showStdout === false ? "" : lastLine(out);
		await dial.setFeedback({ title: settings.title ?? DEFAULT_TITLE, value });
	}

	/** Executes a shell command, resolving with stdout (or stderr on failure). */
	#run(command: string, extraEnv: Record<string, string>): Promise<string> {
		return new Promise((resolve) => {
			exec(
				command,
				{
					timeout: COMMAND_TIMEOUT_MS,
					maxBuffer: MAX_BUFFER,
					env: { ...process.env, ...extraEnv },
				},
				(error, stdout, stderr) => {
					if (error) {
						streamDeck.logger.error(`Command failed: ${command}`, error);
					}
					resolve((stdout || stderr || "").toString());
				},
			);
		});
	}
}

/** Returns the last non-empty, trimmed line of text (best for a small LCD). */
function lastLine(text: string): string {
	const lines = text
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
	return lines.length > 0 ? lines[lines.length - 1] : "";
}
